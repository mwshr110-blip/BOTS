import { useState, useEffect } from "react";
import { Eye, EyeOff, Zap, History, Hash } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";

const REACTIONS = ["👍", "👎", "❤️", "🔥", "🎉", "🤩", "😱", "💩", "🙏", "🕊️", "⚡", "💯"];

interface ReactionLogEntry {
  messageId: number;
  timestamp: string;
  reactions: Record<string, number>;
}

interface AutoReactControllerProps {
  botCount: number;
  botTokens: string[];
  channelId: string;
  onChannelIdChange: (id: string) => void;
}

export function AutoReactController({
  botCount,
  botTokens,
  channelId,
  onChannelIdChange,
}: AutoReactControllerProps) {
  const [isActive, setIsActive] = useState(false);
  const [selectedEmojis, setSelectedEmojis] = useState<string[]>([]);
  const [reactionLog, setReactionLog] = useState<ReactionLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  // Fetch status periodically when active
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    
    if (isActive) {
      const fetchStatus = async () => {
        try {
          const response = await fetch('/api/auto-react/status');
          const data = await response.json();
          setReactionLog(data.reactionLog || []);
        } catch (error) {
          console.error('Error fetching status:', error);
        }
      };
      
      fetchStatus();
      interval = setInterval(fetchStatus, 5000);
    }
    
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isActive]);

  const toggleEmoji = (emoji: string) => {
    if (selectedEmojis.includes(emoji)) {
      setSelectedEmojis(selectedEmojis.filter(e => e !== emoji));
    } else {
      setSelectedEmojis([...selectedEmojis, emoji]);
    }
  };

  const handleToggle = async () => {
    if (isLoading) return;
    
    if (!isActive) {
      // Start auto-react
      if (!channelId) {
        toast({
          title: "خطأ",
          description: "يرجى إدخال معرّف القناة أولاً",
          variant: "destructive",
        });
        return;
      }
      
      if (selectedEmojis.length === 0) {
        toast({
          title: "خطأ",
          description: "يرجى اختيار تفاعل واحد على الأقل",
          variant: "destructive",
        });
        return;
      }
      
      if (botCount === 0) {
        toast({
          title: "خطأ",
          description: "لا توجد بوتات متاحة",
          variant: "destructive",
        });
        return;
      }
      
      setIsLoading(true);
      try {
        const response = await fetch('/api/auto-react/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            channelId,
            botTokens,
            emojis: selectedEmojis,
          }),
        });
        
        const data = await response.json();
        
        if (data.success) {
          setIsActive(true);
          toast({
            title: "تم التفعيل",
            description: "وضعية المراقبة التلقائية نشطة الآن",
          });
        } else {
          toast({
            title: "فشل التفعيل",
            description: data.error || "حدث خطأ",
            variant: "destructive",
          });
        }
      } catch (error) {
        toast({
          title: "خطأ في الاتصال",
          description: "فشل الاتصال بالخادم",
          variant: "destructive",
        });
      }
      setIsLoading(false);
      
    } else {
      // Stop auto-react
      setIsLoading(true);
      try {
        await fetch('/api/auto-react/stop', { method: 'POST' });
        setIsActive(false);
        toast({
          title: "تم الإيقاف",
          description: "تم إيقاف المراقبة التلقائية",
        });
      } catch (error) {
        console.error('Error stopping:', error);
      }
      setIsLoading(false);
    }
  };

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-primary">
            <Eye className="w-5 h-5" />
            <span>Auto-React Mode</span>
          </div>
          
          <div className="flex items-center gap-3">
            {isActive && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="flex items-center gap-1"
              >
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-green-500"></span>
                </span>
                <span className="text-xs text-green-400 font-medium">LIVE</span>
              </motion.div>
            )}
            
            <Switch
              checked={isActive}
              onCheckedChange={handleToggle}
              disabled={isLoading}
            />
          </div>
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          عند التفعيل، سيراقب التطبيق القناة ويجعل البوتات تتفاعل تلقائياً على كل رسالة جديدة بأعداد عشوائية.
        </p>
        
        {/* Channel ID Input */}
        <div className="space-y-2">
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">معرّف القناة</Label>
          <div className="relative">
            <Hash className="absolute left-3 top-2.5 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="e.g. -100123456789"
              value={channelId}
              onChange={(e) => onChannelIdChange(e.target.value)}
              className="pl-9 bg-background/50 border-primary/20 font-mono"
              disabled={isActive}
            />
          </div>
        </div>
        
        {/* Emoji Selector */}
        <div className="space-y-2">
          <Label className="text-xs uppercase tracking-wider text-muted-foreground">
            اختر التفاعلات ({selectedEmojis.length} مختار)
          </Label>
          <div className="grid grid-cols-6 gap-2">
            {REACTIONS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => toggleEmoji(emoji)}
                disabled={isActive}
                className={`
                  h-10 rounded-md text-xl flex items-center justify-center transition-all
                  ${selectedEmojis.includes(emoji) 
                    ? 'bg-primary text-primary-foreground shadow-[0_0_10px_rgba(34,211,238,0.5)] scale-105 ring-2 ring-primary' 
                    : 'bg-background/50 hover:bg-background hover:scale-105'}
                  ${isActive ? 'opacity-50 cursor-not-allowed' : ''}
                `}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
        
        {/* Status */}
        <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-background/30 border border-border/30">
          <span className="text-sm text-muted-foreground">البوتات المتاحة</span>
          <Badge variant="outline" className="font-mono">
            {botCount}
          </Badge>
        </div>
        
        {/* Reaction Log */}
        {isActive && reactionLog.length > 0 && (
          <div className="space-y-2">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1">
              <History className="w-3 h-3" />
              سجل التفاعلات
            </Label>
            <ScrollArea className="h-[120px]">
              <div className="space-y-2">
                <AnimatePresence mode="popLayout">
                  {reactionLog.map((log, index) => (
                    <motion.div
                      key={`${log.messageId}-${index}`}
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center justify-between p-2 rounded bg-background/40 border border-border/20 text-sm"
                    >
                      <span className="font-mono text-muted-foreground">
                        #{log.messageId}
                      </span>
                      <div className="flex gap-1">
                        {Object.entries(log.reactions).map(([emoji, count]) => (
                          <span key={emoji} className="px-1.5 py-0.5 rounded bg-muted text-xs">
                            {emoji} {count}
                          </span>
                        ))}
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </ScrollArea>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
