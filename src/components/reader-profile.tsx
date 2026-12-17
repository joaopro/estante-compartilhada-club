import { useSuspenseQuery } from "@tanstack/react-query";
import { BookOpen, BookCheck, Heart, History } from "lucide-react";

import { BookCover } from "@/components/book-cover";
import { Badge } from "@/components/ui/badge";
import { readerLibraryQuery } from "@/lib/queries";
import { favoriteGenres, monthLabel, readingTimeline } from "@/lib/reader-profile";

export function ReaderProfile({ userId }: { userId: string }) {
  const { data: entries } = useSuspenseQuery(readerLibraryQuery(userId));
  const reading = entries.filter((entry) => entry.status === "reading");
  const completed = entries.filter((entry) => entry.status === "completed");
  const genres = favoriteGenres(entries);
  const timeline = readingTimeline(entries);
  return (
    <div className="space-y-5">
      <section className="classic-panel p-5 sm:p-6" aria-label="Seu momento de leitura">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-2xl"><BookOpen className="size-5 text-primary" /> Lendo agora</h2>
          <Badge variant="secondary"><BookCheck className="mr-1 size-3.5" /> {completed.length} lidos</Badge>
        </div>
        {reading.length ? <ul className="mt-5 grid gap-4 sm:grid-cols-2">{reading.map((entry) => (
          <li key={entry.id} className="flex min-w-0 items-center gap-4 rounded-xl bg-secondary/40 p-3">
            <div className="w-16 shrink-0"><BookCover title={entry.title} coverUrl={entry.cover_url} /></div>
            <div className="min-w-0"><p className="line-clamp-2 font-display text-lg font-semibold">{entry.title}</p><p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{entry.authors}</p><Badge className="mt-2" variant="outline">Lendo</Badge></div>
          </li>
        ))}</ul> : <p className="mt-3 text-sm text-muted-foreground">Marque um livro como “Lendo” na ficha da sua estante para ele aparecer aqui.</p>}
        {genres.length > 0 && <div className="mt-5 border-t border-border/70 pt-4"><h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground"><Heart className="size-3.5 text-rubric" /> Seus gêneros mais lidos</h3><div className="mt-3 flex flex-wrap gap-2">{genres.map(({ genre, count }) => <Badge key={genre} variant="secondary">{genre} · {count}</Badge>)}</div></div>}
      </section>
      <section className="classic-panel p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-2xl"><History className="size-5 text-primary" /> Sua jornada literária</h2>
        <p className="mt-1 text-xs text-muted-foreground">Cada livro lido é uma história que fica com você.</p>
        {timeline.length ? <div className="mt-6 space-y-6 border-l-2 border-gold/40 pl-5">{timeline.map(({ month, books }) => (
          <div key={month} className="relative"><span className="absolute -left-[1.7rem] top-1 size-3 rounded-full border-2 border-card bg-gold" /><h3 className="font-display text-base font-semibold capitalize">{monthLabel(month)}</h3><ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">{books.map((entry) => <li key={entry.id} className="min-w-0"><BookCover title={entry.title} coverUrl={entry.cover_url} /><p className="mt-2 line-clamp-2 text-xs font-medium">{entry.title}</p></li>)}</ul></div>
        ))}</div> : <p className="mt-4 text-sm text-muted-foreground">Quando marcar um livro como “Lido”, a capa entra nesta linha do tempo.</p>}
        {completed.some((entry) => !entry.finished_at) && <p className="mt-3 text-xs text-muted-foreground">Livros lidos sem data continuam no seu total, mas não aparecem na linha do tempo.</p>}
      </section>
    </div>
  );
}
