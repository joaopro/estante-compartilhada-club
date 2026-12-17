import { describe, expect, it } from "vitest";
import { batchReady, canQueueBook, MAX_BATCH_BOOKS } from "@/lib/batch-books";
import type { BookDraft } from "@/lib/book-lookup";
const book = (isbn: string, title = "Livro"): BookDraft => ({ isbn, title, authors: "", publisher: "", published_year: "", category: null, cover_url: null });
describe("cadastro em lote", () => {
  it("não repete o mesmo ISBN na fila", () => { expect(canQueueBook([book("9788535914849")], "978-85-359-1484-9")).toBe(false); });
  it("limita o lote a 20 livros", () => { expect(canQueueBook(Array.from({ length: MAX_BATCH_BOOKS }, (_, i) => book(String(i))), "999")).toBe(false); });
  it("exige título de todos os livros para salvar", () => { expect(batchReady([])).toBe(false); expect(batchReady([book("1", " ")])).toBe(false); expect(batchReady([book("1"), book("2")])).toBe(true); });
});
