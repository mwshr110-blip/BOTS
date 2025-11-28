import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface Bot {
  id: string;
  token: string;
  status: "idle" | "working" | "success" | "error";
  name?: string;
}

// API functions
async function fetchBots(): Promise<Bot[]> {
  const res = await fetch("/api/bots");
  if (!res.ok) throw new Error("Failed to fetch bots");
  const data = await res.json();
  return data.bots.map((bot: any) => ({ ...bot, status: "idle" as const }));
}

async function createBot(token: string, name?: string): Promise<Bot> {
  const res = await fetch("/api/bots", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, name }),
  });
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || "Failed to create bot");
  }
  const data = await res.json();
  return { ...data.bot, status: "idle" as const };
}

async function deleteBot(id: string): Promise<void> {
  const res = await fetch(`/api/bots/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete bot");
}

async function clearBots(): Promise<void> {
  const res = await fetch("/api/bots", { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to clear bots");
}

async function fetchSettings(): Promise<{ channelId: string }> {
  const res = await fetch("/api/settings");
  if (!res.ok) return { channelId: "" };
  const data = await res.json();
  return { channelId: data.settings?.channelId || "" };
}

async function updateSettings(channelId: string): Promise<void> {
  const res = await fetch("/api/settings", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ channelId }),
  });
  if (!res.ok) throw new Error("Failed to update settings");
}

export function useBotStore() {
  const queryClient = useQueryClient();
  const [localStatus, setLocalStatus] = useState<Record<string, Bot["status"]>>({});

  // Fetch bots from API
  const { data: bots = [], isLoading } = useQuery({
    queryKey: ["bots"],
    queryFn: fetchBots,
    retry: false,
  });

  // Fetch settings
  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: fetchSettings,
    retry: false,
  });

  // Merge API bots with local status
  const botsWithStatus = bots.map((bot) => ({
    ...bot,
    status: localStatus[bot.id] || bot.status || "idle",
  }));

  // Mutations
  const createBotMutation = useMutation({
    mutationFn: ({ token, name }: { token: string; name?: string }) =>
      createBot(token, name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bots"] });
    },
  });

  const deleteBotMutation = useMutation({
    mutationFn: deleteBot,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bots"] });
    },
  });

  const clearBotsMutation = useMutation({
    mutationFn: clearBots,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bots"] });
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: updateSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
  });

  const addBot = async (token: string) => {
    try {
      await createBotMutation.mutateAsync({ token });
    } catch (error) {
      throw error;
    }
  };

  const removeBot = async (id: string) => {
    try {
      await deleteBotMutation.mutateAsync(id);
    } catch (error) {
      throw error;
    }
  };

  const clearBots = async () => {
    try {
      await clearBotsMutation.mutateAsync();
    } catch (error) {
      throw error;
    }
  };

  const setChannelId = async (channelId: string) => {
    try {
      await updateSettingsMutation.mutateAsync(channelId);
    } catch (error) {
      console.error("Failed to update channel ID:", error);
    }
  };

  const updateBotStatus = (id: string, status: Bot["status"]) => {
    setLocalStatus((prev) => ({ ...prev, [id]: status }));
  };

  return {
    bots: botsWithStatus,
    channelId: settings?.channelId || "",
    setChannelId,
    addBot,
    removeBot,
    clearBots,
    updateBotStatus,
    isLoading,
  };
}
