import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { BookOpen, MessageCircle, Search, UserRound, Users } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";

const KINDS = [
  { kind: "book", label: "Livros", icon: BookOpen },
  { kind: "group", label: "Grupos", icon: Users },
  { kind: "reader", label: "Leitores", icon: UserRound },
  { kind: "discussion", label: "Conversas por livro", icon: MessageCircle },
];

export function GlobalSearch({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");
  const navigate = useNavigate();
  useEffect(() => {
    const timeout = setTimeout(() => setDebounced(term.trim()), 220);
    return () => clearTimeout(timeout);
  }, [term]);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, []);
  const { data = [], isFetching, error } = useQuery({
    queryKey: ["global-search", userId, debounced],
    enabled: open && debounced.length >= 2,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("search_library", { p_term: debounced });
      if (error) throw error;
      return data;
    },
  });
  const searching = isFetching || term.trim() !== debounced;
  return (
    <>
      <Button variant="ghost" size="icon" className="size-9 rounded-full" aria-label="Buscar em toda a Estante" onClick={() => setOpen(true)}><Search className="size-5" /></Button>
      <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setTerm(""); }}>
        <DialogContent className="overflow-hidden p-0 sm:max-w-xl">
          <DialogTitle className="sr-only">Buscar em toda a Estante</DialogTitle>
          <DialogDescription className="sr-only">Procure nos seus livros, grupos, leitores e conversas. Use as setas e Enter para abrir.</DialogDescription>
          <Command shouldFilter={false}>
            <CommandInput placeholder="Livros, autores, ISBN, grupos, leitores…" value={term} onValueChange={setTerm} aria-label="Busca global" className="h-14 pr-8" />
            <CommandList className="max-h-[min(60dvh,460px)] p-2">
              {term.trim().length < 2 ? <div className="p-6 text-center"><Search className="mx-auto mb-3 size-6 text-primary/50" /><p className="font-display text-lg">Uma biblioteca inteira ao seu alcance</p><p className="mt-2 text-sm text-muted-foreground">Digite pelo menos 2 letras. A busca inclui sua estante e seus grupos.</p></div>
                : error ? <p role="alert" className="p-6 text-center text-sm text-destructive">Não foi possível buscar. Tente novamente.</p>
                  : searching ? <p role="status" className="p-6 text-center text-sm text-muted-foreground">Procurando na biblioteca…</p>
                    : data.length === 0 ? <p className="p-6 text-center text-sm text-muted-foreground">Nenhum resultado. Experimente outro título ou autor.</p>
                      : KINDS.map(({ kind, label, icon: Icon }) => {
                        const results = data.filter((row) => row.kind === kind);
                        if (!results.length) return null;
                        return <CommandGroup key={kind} heading={label}>{results.map((row) => <CommandItem key={`${kind}-${row.id}`} value={`${kind}-${row.id}`} className="min-h-14 cursor-pointer gap-3 rounded-lg" onSelect={() => {
                          setOpen(false);
                          if (kind === "book" && !row.group_id) void navigate({ to: "/estante", search: { book: row.id } });
                          else if (row.group_id) void navigate({ to: "/grupos/$groupId", params: { groupId: row.group_id }, search: { tab: kind === "discussion" ? "discussoes" : kind === "reader" ? "membros" : "biblioteca", q: kind === "book" ? row.title : undefined, discussion: kind === "discussion" ? row.id : undefined } });
                        }}><Icon className="size-5 shrink-0 text-primary" /><div className="min-w-0"><p className="truncate text-sm font-semibold">{row.title}</p><p className="truncate text-xs text-muted-foreground">{row.subtitle || (kind === "book" ? "Minha estante" : "")}</p></div></CommandItem>)}</CommandGroup>;
                      })}
            </CommandList>
            <div className="border-t border-border px-4 py-2 text-[10px] text-muted-foreground">↑ ↓ navegar · Enter abrir · Esc fechar · Ctrl/⌘ K buscar</div>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
