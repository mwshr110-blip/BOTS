import { useState } from "react";
import { Bot, Trash2, Plus, ShieldCheck, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Bot as BotType } from "@/lib/useBotStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface BotListProps {
  bots: BotType[];
  onAdd: (token: string) => void;
  onRemove: (id: string) => void;
  onClear?: () => void;
}

export function BotList({ bots, onAdd, onRemove, onClear }: BotListProps) {
  const [newToken, setNewToken] = useState("");

  const handleAdd = async () => {
    if (!newToken.trim()) return;
    try {
      await onAdd(newToken.trim());
      setNewToken("");
    } catch (error: any) {
      // Error handling is done in the parent component
    }
  };

  return (
    <Card className="border-border/50 bg-card/50 backdrop-blur-sm h-full flex flex-col">
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-primary">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5" />
            <span>Bot Fleet</span>
            <Badge variant="outline" className="ml-2 border-primary/20 text-primary">
              {bots.length} Active
            </Badge>
          </div>
          
          {bots.length > 0 && onClear && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-destructive">
                  <Trash2 className="w-3 h-3 mr-1" /> Clear All
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent className="border-destructive/20 bg-background/95 backdrop-blur-xl">
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="w-5 h-5" />
                    Delete Entire Fleet?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    This action cannot be undone. This will permanently remove all {bots.length} bots from your local storage.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={onClear} className="bg-destructive hover:bg-destructive/90">
                    Delete All
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col gap-4">
        <div className="flex gap-2">
          <Input
            placeholder="Paste Bot Token (123456:ABC-DEF...)"
            value={newToken}
            onChange={(e) => setNewToken(e.target.value)}
            className="bg-background/50 border-primary/20 focus-visible:ring-primary font-mono text-sm"
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            data-testid="input-bot-token"
          />
          <Button onClick={handleAdd} size="icon" className="shrink-0" data-testid="button-add-bot">
            <Plus className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto pr-2 space-y-2 min-h-[300px] max-h-[500px] custom-scrollbar">
          <AnimatePresence mode="popLayout">
            {bots.map((bot, index) => (
              <motion.div
                key={bot.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ delay: index * 0.05 }}
                className="group flex items-center justify-between p-3 rounded-lg border border-border/50 bg-background/30 hover:bg-background/50 transition-colors"
                data-testid={`row-bot-${index}`}
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className={`p-2 rounded-full ${
                    bot.status === 'working' ? 'bg-primary/20 text-primary animate-pulse' : 
                    bot.status === 'success' ? 'bg-green-500/20 text-green-400' :
                    bot.status === 'error' ? 'bg-destructive/20 text-destructive' :
                    'bg-muted text-muted-foreground'
                  }`}>
                    <Bot className="w-4 h-4" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-medium text-sm truncate text-foreground/90">
                      Bot #{index + 1}
                    </span>
                    <span className="text-xs text-muted-foreground font-mono truncate max-w-[200px]">
                      {bot.token.substring(0, 15)}...
                    </span>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {bot.status !== 'idle' && (
                    <Badge variant="secondary" className="text-[10px] h-5">
                      {bot.status}
                    </Badge>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={() => onRemove(bot.id)}
                    title="Delete Bot"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          
          {bots.length === 0 && (
            <div className="flex flex-col items-center justify-center h-32 text-muted-foreground text-sm border-2 border-dashed border-border/30 rounded-lg">
              <Bot className="w-8 h-8 mb-2 opacity-20" />
              <span>No bots deployed yet</span>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
