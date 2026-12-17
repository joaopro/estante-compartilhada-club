import type { BookDraft } from "@/lib/book-lookup";
import { normalizeIsbn } from "@/lib/isbn";

export const MAX_BATCH_BOOKS = 20;

export function canQueueBook(books: BookDraft[], isbn: string): boolean {
  const code = normalizeIsbn(isbn);
  return books.length < MAX_BATCH_BOOKS && !books.some((book) => normalizeIsbn(book.isbn) === code);
}

export function batchReady(books: BookDraft[]): boolean {
  return books.length > 0 && books.every((book) => book.title.trim().length > 0);
}
