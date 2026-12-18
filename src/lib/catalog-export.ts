import type { Book, ReadingEntry } from "@/lib/queries";

/** Protect spreadsheet cells against formulas, preserving quotes and line breaks. */
export function csvCell(value: string | null | undefined): string {
  const text = value ?? "";
  const safe = /^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function catalogCSV(books: Book[], entries: ReadingEntry[]): string {
  const reading = new Map(entries.map((entry) => [entry.book_id, entry.status]));
  const labels: Record<string, string> = { wishlist: "Quero ler", reading: "Lendo", completed: "Lido" };
  const rows = books.map((book) => [book.title, book.authors, book.isbn, book.category, book.publisher, book.published_year,
    labels[reading.get(book.id) ?? ""] ?? "Sem marcação", book.is_lent ? "Emprestado" : book.lendable ? "Disponível" : "Uso pessoal"]);
  return "\uFEFF" + [["Título", "Autor", "ISBN", "Categoria", "Editora", "Ano", "Leitura", "Situação"], ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
}

/** A short API page does not mean the export is complete; stop only on an empty page. */
export async function allExportRows<T>(fetchPage: (offset: number) => Promise<T[]>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const page = await fetchPage(rows.length);
    if (!page.length) return rows;
    rows.push(...page);
  }
}
