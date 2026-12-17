import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { BookMarked, Pencil } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { readingEntriesQuery, readingGoalQuery } from "@/lib/queries";
import { booksReadInYear, goalProgress, MAX_READING_GOAL, validateGoalTarget } from "@/lib/reading-goal";

export function ReadingGoalCard({ userId, year }: { userId: string; year: number }) {
  const queryClient = useQueryClient();
  const { data: target } = useSuspenseQuery(readingGoalQuery(userId, year));
  const { data: entries } = useSuspenseQuery(readingEntriesQuery(userId));
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const done = booksReadInYear(entries, year);

  const save = useMutation({
    mutationFn: async (next: number) => {
      const { error } = await supabase
        .from("reading_goals")
        .upsert({ user_id: userId, year, target: next, updated_at: new Date().toISOString() }, { onConflict: "user_id,year" });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["reading-goal", userId] });
      setEditing(false);
      toast.success("Meta de leitura salva.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const next = Number(value);
    const problem = validateGoalTarget(next);
    if (problem) { toast.error(problem); return; }
    save.mutate(next);
  }

  const form = (
    <form onSubmit={handleSubmit} className="mt-3 flex flex-wrap items-end gap-2">
      <div className="space-y-1">
        <Label htmlFor="reading-goal-target" className="text-xs">Quantos livros em {year}?</Label>
        <Input id="reading-goal-target" type="number" inputMode="numeric" min={1} max={MAX_READING_GOAL} value={value} onChange={(e) => setValue(e.target.value)} className="h-10 w-28" required />
      </div>
      <Button type="submit" disabled={save.isPending}>Salvar meta</Button>
      {target !== null && <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>}
    </form>
  );

  if (target === null) {
    return (
      <section aria-label="Meta de leitura" className="classic-panel reading-goal-panel border-dashed border-gold p-5">
        <h2 className="flex items-center gap-2 font-sans text-sm font-semibold"><BookMarked className="size-4 text-primary" aria-hidden="true" /> Meta de leitura de {year}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Escolha quantos livros quer ler este ano e acompanhe o progresso aqui.</p>
        {form}
      </section>
    );
  }

  const progress = goalProgress(target, done);
  return (
    <section aria-label="Meta de leitura" className="classic-panel reading-goal-panel p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-sans text-sm font-semibold"><BookMarked className="size-4 text-primary" aria-hidden="true" /> Meta de leitura de {year}</h2>
          <p className="mt-1 font-display text-2xl font-semibold">
            {done} de {target} <span className="font-sans text-sm font-normal text-muted-foreground">{target === 1 ? "livro lido" : "livros lidos"}</span>
          </p>
        </div>
        {!editing && (
          <Button variant="ghost" size="icon" className="size-9 shrink-0" aria-label="Alterar meta de leitura" onClick={() => { setValue(String(target)); setEditing(true); }}>
            <Pencil />
          </Button>
        )}
      </div>
      <div
        role="progressbar"
        aria-label="Progresso da meta de leitura"
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.min(done, target)}
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-secondary"
      >
        <div className="h-full rounded-full bg-gold transition-[width] duration-700 [transition-timing-function:cubic-bezier(.22,1,.36,1)]" style={{ width: `${progress.percent}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {progress.reached
          ? "Meta alcançada. Parabéns!"
          : `${progress.remaining === 1 ? "Falta 1 livro" : `Faltam ${progress.remaining} livros`}. Marque um livro como “Lido” na ficha dele para contar.`}
      </p>
      {editing && form}
    </section>
  );
}
