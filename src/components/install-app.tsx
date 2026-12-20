import { useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

export function InstallApp() {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia('(display-mode: standalone)').matches);
    const capture = (event: Event) => { event.preventDefault(); setPrompt(event as InstallPrompt); };
    const done = () => { setInstalled(true); setPrompt(null); setOpen(false); };
    window.addEventListener('beforeinstallprompt', capture);
    window.addEventListener('appinstalled', done);
    return () => { window.removeEventListener('beforeinstallprompt', capture); window.removeEventListener('appinstalled', done); };
  }, []);
  if (installed) return null;
  return <>
    <Button variant="ghost" size="icon" className="size-9 rounded-full" aria-label="Instalar no celular" onClick={() => setOpen(true)}><Smartphone className="size-4" /></Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent>
      <DialogHeader><DialogTitle>Leve sua estante com você.</DialogTitle><DialogDescription>Abra a Estante direto pela tela inicial do celular, com menos distrações.</DialogDescription></DialogHeader>
      {prompt && <Button onClick={async () => { await prompt.prompt(); await prompt.userChoice; setPrompt(null); }}>Adicionar à tela inicial</Button>}
      <div className="space-y-4 text-sm">
        <p><strong>No iPhone:</strong> abra o endereço publicado no Safari, toque em Compartilhar e escolha “Adicionar à Tela de Início”.</p>
        <p><strong>No Android:</strong> abra o endereço publicado no Chrome e escolha “Instalar aplicativo” ou “Adicionar à tela inicial” no menu.</p>
        <p className="text-muted-foreground">A prévia não oferece instalação. Seus livros e empréstimos precisam de conexão para carregar e salvar.</p>
      </div>
    </DialogContent></Dialog>
  </>;
}
