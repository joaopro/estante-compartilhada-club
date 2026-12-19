import { describe, expect, it, vi } from "vitest";
import { allExportRows, catalogCSV, csvCell } from "@/lib/catalog-export";
import { returnReminder, friendlyReturnMessage, whatsappLink } from "@/lib/whatsapp";
import { shelfReturnPath, publicShelfSchema } from "@/lib/public-shelf";
import type { Book } from "@/lib/queries";

const book: Book = { id: "a", owner_id: "owner", title: 'Histórias; "vivas"', authors: "João", isbn: "0123", publisher: "", published_year: "2026", category: "Romance", cover_url: null, lendable: true, is_lent: false, created_at: "2026-12-18", reading_duration: null };
describe("catalog export", () => {
  it("exports the catalog with accents, leading-zero ISBN and reading status", () => {
    const csv = catalogCSV([book], [{ id: "r", book_id: "a", status: "completed", finished_at: "2026-12-18" }]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Histórias; ""vivas""";"João";"0123"');
    expect(csv).toContain('"Lido";"Disponível"');
  });
  it("escapes formulas without changing literal punctuation", () => {
    expect(csvCell('=HYPERLINK("evil")')).toBe('"\'=HYPERLINK(""evil"")"');
    expect(csvCell("  +cmd")).toBe('"\'  +cmd"');
    expect(csvCell("@SUM(1)")).toBe('"\'@SUM(1)"');
    expect(csvCell("Olá\nmundo")).toBe('"Olá\nmundo"');
  });
  it("reads all pages even when the API returns fewer rows than requested", async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce([1, 2]).mockResolvedValueOnce([3]).mockResolvedValueOnce([]);
    expect(await allExportRows(fetchPage)).toEqual([1, 2, 3]);
    expect(fetchPage.mock.calls.map((call) => call[0])).toEqual([0, 2, 3]);
  });
  it("fails rather than offering an incomplete export", async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce([1]).mockRejectedValueOnce(new Error("offline"));
    await expect(allExportRows(fetchPage)).rejects.toThrow("offline");
  });
});
describe("friendly WhatsApp reminders", () => {
  const loan = { status: "approved", received_at: "2026-12-10", due_date: "2026-12-21" };
  it("offers a reminder three days before, on the deadline and afterwards", () => {
    expect(returnReminder(loan, "2026-12-17")).toBe(false);
    expect(returnReminder(loan, "2026-12-18")).toBe(true);
    expect(returnReminder(loan, "2026-12-21")).toBe(true);
    expect(returnReminder(loan, "2026-12-23")).toBe(true);
  });
  it("does not offer reminders before receipt or after return", () => {
    expect(returnReminder({ ...loan, received_at: null }, "2026-12-21")).toBe(false);
    expect(returnReminder({ ...loan, status: "returned" }, "2026-12-21")).toBe(false);
    expect(returnReminder({ ...loan, due_date: null }, "2026-12-21")).toBe(false);
  });
  it("prepares an editable message with the reader, title and deadline", () => {
    const message = friendlyReturnMessage("Ana", "Dom Casmurro", "21/12/2026");
    expect(message).toContain("Oi, Ana!"); expect(message).toContain("Dom Casmurro"); expect(message).toContain("21/12/2026");
    expect(whatsappLink("+5511999999999", message)).toContain(encodeURIComponent(message));
  });
});
describe("public shelf", () => {
  it("only returns the public name and book metadata", () => {
    const data = publicShelfSchema.parse({ name: "Ana", total: 1, whatsapp: "private", bio: "private", books: [{ ...book, purpose: "private" }] });
    expect(data).not.toHaveProperty("whatsapp"); expect(data).not.toHaveProperty("bio"); expect(data.books[0]).not.toHaveProperty("purpose");
  });
  it("preserves a shelf request after onboarding and rejects external destinations", () => {
    const path = "/leitor/11111111-1111-1111-1111-111111111111?page=0&book=a";
    expect(shelfReturnPath(path)).toBe(path); expect(shelfReturnPath("//evil.com")).toBeNull();
    expect(shelfReturnPath("/leitor/11111111-1111-1111-1111-111111111111\\evil")).toBeNull();
  });
});
