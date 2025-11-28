import { useState } from "react";
import { useLocation } from "wouter";
import { useBotStore } from "@/lib/useBotStore";
import { BotList } from "@/components/BotList";
import { ReactionController } from "@/components/ReactionController";
import { AutoReactController } from "@/components/AutoReactController";
import { Toaster } from "@/components/ui/toaster";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Crosshair, Eye, LogOut } from "lucide-react";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { bots, addBot, removeBot, clearBots, channelId, setChannelId, updateBotStatus, isLoading: botsLoading } = useBotStore();
  const { toast } = useToast();
  const [isProcessing, setIsProcessing] = useState(false);

  const handleAddBot = async (token: string) => {
    try {
      await addBot(token);
      toast({
        title: "نجح!",
        description: "تم إضافة البوت بنجاح",
      });
    } catch (error: any) {
      toast({
        title: "خطأ",
        description: error.message || "فشل إضافة البوت",
        variant: "destructive",
      });
      throw error;
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
      setLocation("/login");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const handleLaunch = async (messageId: string, reactionConfigs: { emoji: string; count: number }[]) => {
    setIsProcessing(true);
    
    const availableBots = bots.filter(b => b.status !== 'error');
    const totalRequested = reactionConfigs.reduce((acc, curr) => acc + curr.count, 0);

    if (availableBots.length < totalRequested) {
      toast({
        title: "عدد البوتات غير كافي",
        description: `تحتاج ${totalRequested} بوت لكن لديك ${availableBots.length} فقط`,
        variant: "destructive",
      });
      setIsProcessing(false);
      return;
    }

    toast({
      title: "بدء العملية",
      description: `جارٍ إرسال ${totalRequested} تفاعل...`,
    });

    const selectedBots = availableBots.slice(0, totalRequested);
    selectedBots.forEach(bot => updateBotStatus(bot.id, 'working'));

    try {
      const response = await fetch('/api/react', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId,
          messageId,
          botTokens: selectedBots.map(b => b.token),
          reactionConfigs,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        toast({
          title: "فشلت العملية",
          description: result.error || "حدث خطأ أثناء معالجة الطلب",
          variant: "destructive",
        });
        selectedBots.forEach(bot => updateBotStatus(bot.id, 'error'));
        setIsProcessing(false);
        return;
      }

      if (result.results && Array.isArray(result.results)) {
        result.results.forEach((res: any, index: number) => {
          if (index < selectedBots.length) {
            updateBotStatus(selectedBots[index].id, res.success ? 'success' : 'error');
          }
        });
      } else {
        selectedBots.forEach(bot => updateBotStatus(bot.id, 'success'));
      }

      if (result.failed > 0) {
        toast({
          title: "اكتملت العملية مع أخطاء",
          description: `نجح: ${result.successful} | فشل: ${result.failed}`,
        });
      } else {
        toast({
          title: "اكتملت العملية بنجاح!",
          description: `تم تنفيذ ${result.successful} تفاعل بنجاح`,
        });
      }

    } catch (error) {
      console.error('Error calling API:', error);
      toast({
        title: "خطأ في الاتصال",
        description: "فشل الاتصال بالخادم. تحقق من اتصالك بالإنترنت.",
        variant: "destructive",
      });
      selectedBots.forEach(bot => updateBotStatus(bot.id, 'error'));
    }

    setIsProcessing(false);

    setTimeout(() => {
      selectedBots.forEach(bot => updateBotStatus(bot.id, 'idle'));
    }, 3000);
  };

  return (
    <div className="min-h-screen w-full p-4 md:p-8 lg:p-12 flex flex-col gap-8 max-w-7xl mx-auto">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-2">
            <h1 className="text-4xl font-bold tracking-tighter text-primary drop-shadow-[0_0_10px_rgba(34,211,238,0.3)]">
              TELEGRAM COMMANDER
            </h1>
            <p className="text-muted-foreground max-w-2xl">
              أدِر أسطول البوتات الخاص بك وأطلق التفاعلات الجماعية من طرفية واحدة آمنة
            </p>
          </div>
          <Button
            variant="outline"
            onClick={handleLogout}
            className="flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            تسجيل الخروج
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
        <div className="lg:col-span-5 xl:col-span-4 space-y-6">
          <Tabs defaultValue="manual" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-4">
              <TabsTrigger value="manual" className="flex items-center gap-2">
                <Crosshair className="w-4 h-4" />
                يدوي
              </TabsTrigger>
              <TabsTrigger value="auto" className="flex items-center gap-2">
                <Eye className="w-4 h-4" />
                تلقائي
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="manual">
              <ReactionController 
                botCount={bots.length}
                channelId={channelId}
                onChannelIdChange={setChannelId}
                onLaunch={handleLaunch}
                isProcessing={isProcessing}
              />
            </TabsContent>
            
            <TabsContent value="auto">
              <AutoReactController
                botCount={bots.length}
                botTokens={bots.map(b => b.token)}
                channelId={channelId}
                onChannelIdChange={setChannelId}
              />
            </TabsContent>
          </Tabs>
        </div>
        
        <div className="lg:col-span-7 xl:col-span-8">
          <BotList 
            bots={bots} 
            onAdd={handleAddBot} 
            onRemove={removeBot}
            onClear={clearBots}
          />
        </div>
      </div>
    </div>
  );
}
