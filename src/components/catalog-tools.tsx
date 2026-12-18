import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Copy, Download, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { allExportRows, catalogCSV } from "@/lib/catalog-export";
import { friendlyError } from "@/lib/errors";

export function CatalogTools({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const setting = useQuery({ queryKey: ["public-shelf-setting", userId], queryFn: async () => {
    const { data, error } = await supabase.from("public_shelves").select("enabled").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data?.enabled ?? false;
  } });
  const toggle = useMutation({ mutationFn: async (enabled: boolean) => {
    const { error } = await supabase.from("public_shelves").upsert({ user_id: userId, enabled });
    if (error) throw error;
  }, onSuccess: async (_, enabled) => {
    await queryClient.invalidateQueries({ queryKey: ["public-shelf-setting", userId] });
    await queryClient.invalidateQueries({ queryKey: ["public-shelf", userId] });
    toast.success(enabled ? "Sua vitrine está pública." : "Sua vitrine foi desativada.");
  }, onError: (error) => toast.error(friendlyError(error)) });
  const exportCatalog = useMutation({ mutationFn: async () => {
    const [books, entries] = await Promise.all([
      allExportRows(async (offset) => {
        const { data, error } = await supabase.from("books").select("*").eq("owner_id", userId).order("id").range(offset, offset + 199);
        if (error) throw error; return data;
      }),
      allExportRows(async (offset) => {
        const { data, error } = await supabase.from("reader_library").select("id,book_id,status,finished_at").eq("user_id", userId).order("id").range(offset, offset + 199);
        if (error) throw error; return data;
      }),
    ]);
    const url = URL.createObjectURL(new Blob([catalogCSV(books, entries)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "minha-estante.csv";
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return books.length;
  }, onSuccess: (count) => toast.success(`Planilha preparada com ${count} livro(s).`), onError: (error) => toast.error(friendlyError(error)) });
  const shelfURL = () => `https://estantecompartilhada0.lovable.app/leitor/${userId}`;
  return <div className="mt-4 flex flex-wrap gap-2">
    <Button size="sm" variant="outline" onClick={() => setOpen(true)}><Share2 className="size-4" /> Compartilhar estante</Button>
    <Button size="sm" variant="ghost" disabled={exportCatalog.isPending} onClick={() => exportCatalog.mutate()}><Download className="size-4" /> {exportCatalog.isPending ? "Preparando planilha…" : "Exportar acervo"}</Button>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Minha vitrine pública</DialogTitle><DialogDescription>Você decide quando compartilhar. Apenas seu nome e livros disponíveis para empréstimo aparecem; telefone, notas e livros de uso pessoal ficam privados.</DialogDescription></DialogHeader>
      {setting.isError ? <p role="alert">Não foi possível consultar sua vitrine. <Button variant="ghost" onClick={() => void setting.refetch()}>Tentar novamente</Button></p> : <div className="flex items-center justify-between gap-4 rounded-xl border p-4"><Label htmlFor="public-shelf-enabled">Permitir que qualquer pessoa veja minha vitrine</Label><Switch id="public-shelf-enabled" checked={setting.data ?? false} disabled={setting.isPending || toggle.isPending} onCheckedChange={(enabled) => toggle.mutate(enabled)} /></div>}
      <p className="text-xs text-muted-foreground">Quem pedir um livro precisa entrar na conta. Você continua aprovando cada pedido.</p>
      {setting.data && <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(shelfURL()); toast.success("Link copiado."); } catch { toast.error("Não foi possível copiar. Abra sua vitrine e copie o endereço."); } }}><Copy className="size-4" /> Copiar link</Button>
        <Button asChild variant="outline"><Link to="/leitor/$profileId" params={{ profileId: userId }} search={{}}>Ver minha vitrine</Link></Button>
        <Button asChild><a href={`https://wa.me/?text=${encodeURIComponent(`Veja os livros que posso emprestar na Estante Compartilhada: ${shelfURL()}`)}`} target="_blank" rel="noopener noreferrer">Compartilhar no WhatsApp</a></Button>
      </div>}
    </DialogContent></Dialog>
  </div>;
}
