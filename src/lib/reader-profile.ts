export type ReaderEntry = {
  id: string;
  book_id: string | null;
  title: string;
  authors: string;
  cover_url: string | null;
  category: string | null;
  status: string;
  finished_at: string | null;
};

/** The categories the reader has finished most, most read first. Books without a category are left out. */
export function favoriteGenres(entries: ReaderEntry[], limit = 5): { genre: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    if (entry.status !== "completed" || !entry.category) continue;
    counts.set(entry.category, (counts.get(entry.category) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre, "pt-BR"))
    .slice(0, limit);
}

/** Finished books with a date, newest first, grouped by the month they were finished in ("2026-03"). */
export function readingTimeline(entries: ReaderEntry[]): { month: string; books: ReaderEntry[] }[] {
  const months = new Map<string, ReaderEntry[]>();
  const finished = entries
    .filter((entry) => entry.status === "completed" && entry.finished_at)
    .sort((a, b) => (b.finished_at ?? "").localeCompare(a.finished_at ?? ""));
  for (const entry of finished) {
    const month = (entry.finished_at ?? "").slice(0, 7);
    months.set(month, [...(months.get(month) ?? []), entry]);
  }
  return [...months.entries()].map(([month, books]) => ({ month, books }));
}

const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function monthLabel(month: string): string {
  const [year, number] = month.split("-");
  return `${MONTHS[Number(number) - 1] ?? ""} de ${year ?? ""}`;
}
