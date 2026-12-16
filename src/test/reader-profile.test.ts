import { describe, expect, it } from "vitest";

import { favoriteGenres, readingTimeline, type ReaderEntry } from "@/lib/reader-profile";

const entry = (over: Partial<ReaderEntry>): ReaderEntry => ({
  id: "1", book_id: null, title: "Livro", authors: "", cover_url: null, category: null, status: "completed", finished_at: null, ...over,
});

describe("perfil do leitor", () => {
  it("conta gêneros só dos livros lidos, do mais lido ao menos lido", () => {
    const genres = favoriteGenres([
      entry({ category: "Romance" }),
      entry({ category: "Poesia" }),
      entry({ category: "Romance" }),
      entry({ category: "Fantasia", status: "reading" }),
      entry({ category: null }),
    ]);
    expect(genres).toEqual([{ genre: "Romance", count: 2 }, { genre: "Poesia", count: 1 }]);
  });
  it("monta a linha do tempo por mês, do mais recente ao mais antigo", () => {
    const timeline = readingTimeline([
      entry({ id: "a", finished_at: "2026-01-10" }),
      entry({ id: "b", finished_at: "2026-03-02" }),
      entry({ id: "c", finished_at: "2026-03-20" }),
      entry({ id: "d", status: "reading", finished_at: null }),
    ]);
    expect(timeline.map((m) => [m.month, m.books.map((b) => b.id)])).toEqual([["2026-03", ["c", "b"]], ["2026-01", ["a"]]]);
  });
});
