import { useSuspenseQuery } from "@tanstack/react-query";
import { BookOpen, Check, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { groupActivityQuery } from "@/lib/queries";
import { formatDate } from "@/lib/format";

export function GroupActivity({ groupId, page, onPage }: { groupId: string; page: number; onPage: (page: number) => void }) {
  const { data } = useSuspenseQuery(groupActivityQuery(groupId, page));
  return <section className="pt-6" aria-label="Atividades do grupo"><h2 className="font-display text-2xl">Histórias em companhia</h2><p className="mt-2 text-sm text-muted-foreground">Novos livros, conclusões nas listas compartilhadas e devoluções. Visível apenas aos membros; suas notas e leituras pessoais continuam privadas.</p>
    {!data.length ? <p className="mt-6 rounded-2xl border border-dashed p-6 text-sm text-muted-foreground">Nenhuma atividade nesta página. Compartilhe um livro ou avance em uma lista de leitura do grupo.</p> : <ol className="mt-6 divide-y rounded-2xl border bg-card px-4 sm:px-6">{data.map((event) => {
      const Icon = event.kind === "completed" ? Check : event.kind === "returned" ? RotateCcw : BookOpen;
      return <li key={event.id} className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-3 py-5"><div className="flex size-9 items-center justify-center rounded-full border bg-secondary text-primary"><Icon className="size-4" /></div><div className="min-w-0"><p className="text-sm leading-6"><strong>{event.actor_name || "Alguém do grupo"}</strong> {event.kind === "completed" ? "concluiu na lista compartilhada" : event.kind === "returned" ? "recebeu de volta" : "adicionou para emprestar"} <span className="font-display text-base">“{event.title}”</span>.</p><time dateTime={event.occurred_at} className="mt-1 block text-xs text-muted-foreground">{formatDate(event.occurred_at)}</time></div></li>;
    })}</ol>}
    <nav className="mt-5 flex items-center justify-center gap-3" aria-label="Páginas das atividades"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => onPage(page - 1)}>Anterior</Button><span className="text-xs">Página {page + 1}</span><Button variant="outline" size="sm" disabled={data.length < 20} onClick={() => onPage(page + 1)}>Próxima</Button></nav>
  </section>;
}
