import type { Express } from "express";
import { createServer, type Server } from "http";
import { z } from "zod";
import { db } from "./db";
import { bots, userSettings } from "@shared/schema";
import { eq, and } from "drizzle-orm";
import { createUser, getUserByUsername, verifyPassword } from "./auth";
import { requireAuth } from "./session";

// Validation schemas
const reactionConfigSchema = z.object({
  emoji: z.string(),
  count: z.number().min(1),
});

const reactRequestSchema = z.object({
  channelId: z.string(),
  messageId: z.string(),
  botTokens: z.array(z.string()).min(1),
  reactionConfigs: z.array(reactionConfigSchema).min(1),
});

const autoReactStartSchema = z.object({
  channelId: z.string(),
  botTokens: z.array(z.string()).min(1),
  emojis: z.array(z.string()).min(1),
});

interface TelegramReactionResult {
  botToken: string;
  emoji: string;
  success: boolean;
  error?: string;
}

// Auto-react state (in-memory)
interface AutoReactState {
  active: boolean;
  channelId: string;
  botTokens: string[];
  emojis: string[];
  lastUpdateId: number;
  processedMessages: Set<number>;
  pollInterval: NodeJS.Timeout | null;
  reactionLog: { messageId: number; timestamp: Date; reactions: Record<string, number> }[];
}

let autoReactState: AutoReactState = {
  active: false,
  channelId: "",
  botTokens: [],
  emojis: [],
  lastUpdateId: 0,
  processedMessages: new Set(),
  pollInterval: null,
  reactionLog: [],
};

async function setTelegramReaction(
  botToken: string,
  chatId: string,
  messageId: number,
  emoji: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const url = `https://api.telegram.org/bot${botToken}/setMessageReaction`;
    
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        reaction: [{ type: "emoji", emoji }],
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.ok) {
      return {
        success: false,
        error: data.description || `HTTP ${response.status}`,
      };
    }

    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// Shuffle array using Fisher-Yates algorithm
function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Generate truly random distribution of bots across emojis
function generateRandomDistribution(botCount: number, emojis: string[]): { emoji: string; count: number }[] {
  if (emojis.length === 0 || botCount === 0) return [];
  
  // Shuffle emojis to randomize order each time
  const shuffledEmojis = shuffleArray(emojis);
  
  // Method: Assign each bot randomly to an emoji
  const counts: Map<string, number> = new Map();
  shuffledEmojis.forEach(emoji => counts.set(emoji, 0));
  
  // Randomly assign each bot to an emoji
  for (let i = 0; i < botCount; i++) {
    const randomEmoji = shuffledEmojis[Math.floor(Math.random() * shuffledEmojis.length)];
    counts.set(randomEmoji, (counts.get(randomEmoji) || 0) + 1);
  }
  
  // Convert to distribution array (only include emojis with count > 0)
  const distribution: { emoji: string; count: number }[] = [];
  counts.forEach((count, emoji) => {
    if (count > 0) {
      distribution.push({ emoji, count });
    }
  });
  
  // Shuffle the final distribution order too
  return shuffleArray(distribution);
}

// Duration to spread reactions over (10 minutes in milliseconds)
const REACTION_SPREAD_DURATION = 10 * 60 * 1000; // 10 minutes

// Process reactions for a message - spread over 10 minutes
async function processAutoReactions(messageId: number) {
  if (!autoReactState.active) return;
  
  const { channelId, botTokens, emojis } = autoReactState;
  const totalBots = botTokens.length;
  
  // Generate random distribution
  const distribution = generateRandomDistribution(totalBots, emojis);
  
  console.log(`[Auto-React] Processing message ${messageId} - spreading ${totalBots} reactions over 10 minutes`);
  console.log(`[Auto-React] Distribution:`, distribution);
  
  // Log the reaction immediately (shows planned distribution)
  const reactionCounts: Record<string, number> = {};
  distribution.forEach(d => { reactionCounts[d.emoji] = d.count; });
  
  autoReactState.reactionLog.unshift({
    messageId,
    timestamp: new Date(),
    reactions: reactionCounts,
  });
  
  // Keep only last 50 logs
  if (autoReactState.reactionLog.length > 50) {
    autoReactState.reactionLog = autoReactState.reactionLog.slice(0, 50);
  }
  
  // Create list of all bot-emoji pairs with random delays spread over 10 minutes
  interface ScheduledReaction {
    token: string;
    emoji: string;
    delay: number;
  }
  
  const scheduledReactions: ScheduledReaction[] = [];
  let botIndex = 0;
  
  for (const config of distribution) {
    const botsForEmoji = botTokens.slice(botIndex, botIndex + config.count);
    botIndex += config.count;
    
    for (const token of botsForEmoji) {
      // Random delay between 0 and 10 minutes
      const delay = Math.floor(Math.random() * REACTION_SPREAD_DURATION);
      scheduledReactions.push({ token, emoji: config.emoji, delay });
    }
  }
  
  // Sort by delay to process in order
  scheduledReactions.sort((a, b) => a.delay - b.delay);
  
  // Schedule each reaction (fire and forget - don't block)
  for (const reaction of scheduledReactions) {
    setTimeout(async () => {
      // Check if auto-react is still active and for the same channel
      if (!autoReactState.active || autoReactState.channelId !== channelId) {
        return;
      }
      
      try {
        await setTelegramReaction(reaction.token, channelId, messageId, reaction.emoji);
        console.log(`[Auto-React] Sent ${reaction.emoji} on message ${messageId} (delay: ${Math.round(reaction.delay / 1000)}s)`);
      } catch (error) {
        console.error(`[Auto-React] Failed to send reaction:`, error);
      }
    }, reaction.delay);
  }
  
  console.log(`[Auto-React] Scheduled ${scheduledReactions.length} reactions over next 10 minutes`);
}

// Poll for new messages
async function pollForNewMessages() {
  if (!autoReactState.active || autoReactState.botTokens.length === 0) return;
  
  const primaryBotToken = autoReactState.botTokens[0];
  
  try {
    const url = `https://api.telegram.org/bot${primaryBotToken}/getUpdates`;
    const params = new URLSearchParams({
      offset: String(autoReactState.lastUpdateId + 1),
      timeout: "5",
      allowed_updates: JSON.stringify(["channel_post"]),
    });
    
    const response = await fetch(`${url}?${params}`);
    const data = await response.json();
    
    if (!data.ok || !data.result) return;
    
    for (const update of data.result) {
      autoReactState.lastUpdateId = Math.max(autoReactState.lastUpdateId, update.update_id);
      
      // Check if this is a channel post from our target channel
      if (update.channel_post) {
        const post = update.channel_post;
        const chatId = String(post.chat?.id);
        const messageId = post.message_id;
        
        // Check if it's from our target channel and not already processed
        if (chatId === autoReactState.channelId && !autoReactState.processedMessages.has(messageId)) {
          autoReactState.processedMessages.add(messageId);
          
          // Limit processed messages cache
          if (autoReactState.processedMessages.size > 1000) {
            const arr = Array.from(autoReactState.processedMessages);
            autoReactState.processedMessages = new Set(arr.slice(-500));
          }
          
          console.log(`[Auto-React] New message detected: ${messageId}`);
          
          // Process reactions (don't await to allow polling to continue)
          processAutoReactions(messageId).catch(err => {
            console.error("[Auto-React] Error processing reactions:", err);
          });
        }
      }
    }
  } catch (error) {
    console.error("[Auto-React] Polling error:", error);
  }
}

// Start auto-react polling
function startAutoReactPolling() {
  if (autoReactState.pollInterval) {
    clearInterval(autoReactState.pollInterval);
  }
  
  // Poll every 3 seconds
  autoReactState.pollInterval = setInterval(pollForNewMessages, 3000);
  
  // Also poll immediately
  pollForNewMessages();
}

// Stop auto-react polling
function stopAutoReactPolling() {
  if (autoReactState.pollInterval) {
    clearInterval(autoReactState.pollInterval);
    autoReactState.pollInterval = null;
  }
  autoReactState.active = false;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // Auth endpoints
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password required" });
      }
      
      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
      }
      
      const existingUser = await getUserByUsername(username);
      if (existingUser) {
        return res.status(400).json({ error: "Username already exists" });
      }
      
      const user = await createUser(username, password);
      
      req.session!.userId = user.id;
      req.session!.username = user.username;
      
      return res.json({ success: true, user: { id: user.id, username: user.username } });
    } catch (error) {
      console.error("Registration error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
  
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ error: "Username and password required" });
      }
      
      const user = await getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      const isValid = await verifyPassword(password, user.password);
      if (!isValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }
      
      req.session!.userId = user.id;
      req.session!.username = user.username;
      
      return res.json({ success: true, user: { id: user.id, username: user.username } });
    } catch (error) {
      console.error("Login error:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
  
  app.post("/api/auth/logout", (req, res) => {
    req.session?.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Failed to logout" });
      }
      res.json({ success: true });
    });
  });
  
  app.get("/api/auth/me", requireAuth, async (req, res) => {
    return res.json({
      user: {
        id: req.session!.userId,
        username: req.session!.username,
      },
    });
  });
  
  // Bot management endpoints
  app.get("/api/bots", requireAuth, async (req, res) => {
    try {
      const userId = req.session!.userId!;
      const userBots = await db
        .select()
        .from(bots)
        .where(eq(bots.userId, userId));
      
      return res.json({ success: true, bots: userBots });
    } catch (error) {
      console.error("Error fetching bots:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
  
  app.post("/api/bots", requireAuth, async (req, res) => {
    try {
      const userId = req.session!.userId!;
      const { token, name } = req.body;
      
      if (!token) {
        return res.status(400).json({ error: "Token is required" });
      }
      
      // Check if bot already exists for this user
      const existing = await db
        .select()
        .from(bots)
        .where(and(eq(bots.userId, userId), eq(bots.token, token)))
        .limit(1);
      
      if (existing.length > 0) {
        return res.status(400).json({ error: "Bot already exists" });
      }
      
      const result = await db
        .insert(bots)
        .values({
          userId,
          token,
          name: name || `Bot ${Date.now()}`,
        })
        .returning();
      
      return res.json({ success: true, bot: result[0] });
    } catch (error) {
      console.error("Error creating bot:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
  
  app.delete("/api/bots/:id", requireAuth, async (req, res) => {
    try {
      const userId = req.session!.userId!;
      const botId = req.params.id;
      
      const result = await db
        .delete(bots)
        .where(and(eq(bots.id, botId), eq(bots.userId, userId)))
        .returning();
      
      if (result.length === 0) {
        return res.status(404).json({ error: "Bot not found" });
      }
      
      return res.json({ success: true });
    } catch (error) {
      console.error("Error deleting bot:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
  
  app.delete("/api/bots", requireAuth, async (req, res) => {
    try {
      const userId = req.session!.userId!;
      
      await db
        .delete(bots)
        .where(eq(bots.userId, userId));
      
      return res.json({ success: true });
    } catch (error) {
      console.error("Error clearing bots:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // User settings endpoints
  app.get("/api/settings", requireAuth, async (req, res) => {
    try {
      const userId = req.session!.userId!;
      const result = await db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, userId))
        .limit(1);
      
      return res.json({
        success: true,
        settings: result[0] || { channelId: "" },
      });
    } catch (error) {
      console.error("Error fetching settings:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
  
  app.put("/api/settings", requireAuth, async (req, res) => {
    try {
      const userId = req.session!.userId!;
      const { channelId } = req.body;
      
      const result = await db
        .insert(userSettings)
        .values({ userId, channelId: channelId || "" })
        .onConflictDoUpdate({
          target: userSettings.userId,
          set: { channelId: channelId || "", updatedAt: new Date() },
        })
        .returning();
      
      return res.json({ success: true, settings: result[0] });
    } catch (error) {
      console.error("Error updating settings:", error);
      return res.status(500).json({ error: "Internal server error" });
    }
  });
  
  // Manual reaction endpoint
  app.post("/api/react", async (req, res) => {
    try {
      const parsed = reactRequestSchema.safeParse(req.body);
      
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: "Invalid request body",
          details: parsed.error.errors,
        });
      }

      const { channelId, messageId, botTokens, reactionConfigs } = parsed.data;
      const messageIdNum = parseInt(messageId, 10);

      if (isNaN(messageIdNum)) {
        return res.status(400).json({
          success: false,
          error: "Invalid message ID - must be a number",
        });
      }

      const totalReactions = reactionConfigs.reduce((sum, config) => sum + config.count, 0);

      if (botTokens.length < totalReactions) {
        return res.status(400).json({
          success: false,
          error: `Insufficient bots: need ${totalReactions}, have ${botTokens.length}`,
        });
      }

      const tasks: Promise<TelegramReactionResult>[] = [];
      let botIndex = 0;

      for (const config of reactionConfigs) {
        const botsForThisReaction = botTokens.slice(botIndex, botIndex + config.count);
        botIndex += config.count;

        for (const token of botsForThisReaction) {
          tasks.push(
            (async () => {
              await new Promise(resolve => setTimeout(resolve, Math.random() * 500));
              const result = await setTelegramReaction(token, channelId, messageIdNum, config.emoji);
              return {
                botToken: token.substring(0, 10) + "...",
                emoji: config.emoji,
                ...result,
              };
            })()
          );
        }
      }

      const results = await Promise.all(tasks);
      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success);

      return res.json({
        success: failed.length === 0,
        total: results.length,
        successful,
        failed: failed.length,
        results,
      });

    } catch (error) {
      console.error("Error in /api/react:", error);
      return res.status(500).json({
        success: false,
        error: "Internal server error",
      });
    }
  });

  // Start auto-react mode
  app.post("/api/auto-react/start", async (req, res) => {
    try {
      const parsed = autoReactStartSchema.safeParse(req.body);
      
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: "Invalid request body",
          details: parsed.error.errors,
        });
      }

      const { channelId, botTokens, emojis } = parsed.data;
      
      // Stop any existing polling
      stopAutoReactPolling();
      
      // Reset state
      autoReactState = {
        active: true,
        channelId,
        botTokens,
        emojis,
        lastUpdateId: 0,
        processedMessages: new Set(),
        pollInterval: null,
        reactionLog: [],
      };
      
      // Start polling
      startAutoReactPolling();
      
      console.log(`[Auto-React] Started monitoring channel ${channelId} with ${botTokens.length} bots`);
      
      return res.json({
        success: true,
        message: "Auto-react mode started",
        config: {
          channelId,
          botCount: botTokens.length,
          emojis,
        },
      });
      
    } catch (error) {
      console.error("Error starting auto-react:", error);
      return res.status(500).json({
        success: false,
        error: "Internal server error",
      });
    }
  });

  // Stop auto-react mode
  app.post("/api/auto-react/stop", async (req, res) => {
    stopAutoReactPolling();
    console.log("[Auto-React] Stopped");
    
    return res.json({
      success: true,
      message: "Auto-react mode stopped",
    });
  });

  // Get auto-react status
  app.get("/api/auto-react/status", async (req, res) => {
    return res.json({
      active: autoReactState.active,
      channelId: autoReactState.channelId,
      botCount: autoReactState.botTokens.length,
      emojis: autoReactState.emojis,
      reactionLog: autoReactState.reactionLog.slice(0, 20),
    });
  });

  return httpServer;
}
