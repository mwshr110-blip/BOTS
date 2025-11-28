import { useState } from "react";
import { Send, Zap, Hash, MessageSquare, Plus, X, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

const REACTIONS = ["👍", "👎", "❤️", "🔥", "🎉", "🤩", "😱", "💩", "🙏", "🕊️", "⚡", "💯"];

interface ReactionConfig {
  id: string;
  emoji: string;
  count: number;
}

interface ReactionControllerProps {
  botCount: number;
  channelId: string;
  onChannelIdChange: (id: string) => void;
  onLaunch: (messageId: string, reactionConfigs: ReactionConfig[]) => void;
  isProcessing: boolean;
}

export function ReactionController({
  botCount,
  channelId,
  onChannelIdChange,
  onLaunch,
  isProcessing,
}: ReactionControllerProps) {
  const [messageId, setMessageId] = useState("");
  const [reactionConfigs, setReactionConfigs] = useState<ReactionConfig[]>([]);
  const [selectedEmoji, setSelectedEmoji] = useState(REACTIONS[0]);

  // Calculate total bots used
  const totalAssigned = reactionConfigs.reduce((acc, curr) => acc + curr.count, 0);
  const availableBots = Math.max(0, botCount - totalAssigned);

  const addReaction = () => {
    if (availableBots <= 0) return;
    
    // Check if emoji already exists
    const existing = reactionConfigs.find(r => r.emoji === selectedEmoji);
    if (existing) {
      // If exists, just increment it if possible
      updateReactionCount(existing.id, existing.count + 1);
      return;
    }

    const newConfig: ReactionConfig = {
      id: crypto.randomUUID(),
      emoji: selectedEmoji,
      count: 1, // Default to 1
    };
    setReactionConfigs([...reactionConfigs, newConfig]);
  };

  const removeReaction = (id: string) => {
    setReactionConfigs(reactionConfigs.filter(r => r.id !== id));
  };

  const updateReactionCount = (id: string, newCount: number) => {
    // Calculate max allowed for this specific reaction
    const otherReactionsCount = reactionConfigs
      .filter(r => r.id !== id)
      .reduce((acc, curr) => acc + curr.count, 0);
    
    const maxForThis = botCount - otherReactionsCount;
    const validCount = Math.min(Math.max(1, newCount), maxForThis);
    
    setReactionConfigs(configs => 
      configs.map(c => c.id === id ? { ...c, count: validCount } : c)
    );
  };

  const handleLaunch = () => {
    if (!messageId || !channelId || reactionConfigs.length === 0) return;
    onLaunch(messageId, reactionConfigs);
  };

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm h-full flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-primary">
          <Zap className="w-5 h-5" />
          <span>Mission Control</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6 flex-1 flex flex-col">
        {/* Top Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Target Channel</Label>
            <div className="relative">
              <Hash className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="e.g. -100123456789"
                value={channelId}
                onChange={(e) => onChannelIdChange(e.target.value)}
                className="pl-9 bg-background/50 border-primary/20 font-mono"
                data-testid="input-channel-id"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Target Message ID</Label>
            <div className="relative">
              <MessageSquare className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Message ID"
                value={messageId}
                onChange={(e) => setMessageId(e.target.value)}
                className="pl-9 bg-background/50 border-primary/20 font-mono"
                data-testid="input-message-id"
              />
            </div>
          </div>
        </div>

        {/* Reaction Builder */}
        <div className="space-y-4 border border-border/50 rounded-lg p-4 bg-background/20">
          <div className="flex items-center justify-between">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">Reaction Mixer</Label>
            <Badge variant={availableBots === 0 ? "destructive" : "outline"} className="font-mono border-primary/50">
              {availableBots} Bots Available
            </Badge>
          </div>

          {/* Picker */}
          <div className="flex gap-2">
             <div className="flex-1 grid grid-cols-6 sm:grid-cols-12 gap-1">
              {REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => setSelectedEmoji(emoji)}
                  className={`
                    h-8 rounded-md text-lg flex items-center justify-center transition-all
                    ${selectedEmoji === emoji 
                      ? 'bg-primary text-primary-foreground shadow-[0_0_10px_rgba(34,211,238,0.5)] scale-110' 
                      : 'bg-background/50 hover:bg-background hover:scale-105'}
                  `}
                >
                  {emoji}
                </button>
              ))}
            </div>
            <Button 
              onClick={addReaction} 
              disabled={availableBots === 0}
              size="icon" 
              className="shrink-0"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>

          {/* Active Reactions List */}
          <ScrollArea className="h-[200px] pr-4">
            <div className="space-y-3">
              <AnimatePresence mode="popLayout">
                {reactionConfigs.map((config) => (
                  <motion.div
                    key={config.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="flex items-center gap-3 bg-background/40 p-2 rounded-md border border-border/30"
                  >
                    <div className="h-8 w-8 flex items-center justify-center text-xl bg-background/50 rounded shadow-sm shrink-0">
                      {config.emoji}
                    </div>
                    
                    <div className="flex-1">
                      <Slider
                        value={[config.count]}
                        onValueChange={(val) => updateReactionCount(config.id, val[0])}
                        max={availableBots + config.count} // Allow expanding into available pool
                        min={1}
                        step={1}
                        className="cursor-pointer"
                      />
                    </div>

                    <div className="w-12 text-center font-mono text-sm font-bold text-primary">
                      {config.count}
                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => removeReaction(config.id)}
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </motion.div>
                ))}
                
                {reactionConfigs.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground text-sm italic opacity-50">
                    No reactions configured. Select an emoji and click + to start.
                  </div>
                )}
              </AnimatePresence>
            </div>
          </ScrollArea>
        </div>

        {/* Launch Button */}
        <div className="mt-auto pt-4">
          <Button
            onClick={handleLaunch}
            disabled={!channelId || !messageId || reactionConfigs.length === 0 || isProcessing}
            className="w-full h-14 text-lg font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-[0_0_20px_rgba(34,211,238,0.3)] relative overflow-hidden group"
            data-testid="button-launch"
          >
            {isProcessing ? (
              <div className="flex items-center gap-2">
                <motion.div 
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                >
                  <Zap className="w-5 h-5" />
                </motion.div>
                EXECUTING...
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                LAUNCH ATTACK ({totalAssigned} BOTS)
              </div>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
