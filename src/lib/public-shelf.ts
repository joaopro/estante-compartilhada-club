import { z } from "zod";

export const publicShelfSchema = z.object({
  name: z.string(), total: z.number(), books: z.array(z.object({
    id: z.string(), owner_id: z.string(), title: z.string(), authors: z.string(), cover_url: z.string().nullable(), isbn: z.string(), category: z.string().nullable(),
  })),
});
export type PublicShelf = z.infer<typeof publicShelfSchema>;
export function shelfReturnPath(value: unknown): string | null {
  return typeof value === "string" && /^\/leitor\/[0-9a-f-]{36}(\?[^#\\]*)?$/i.test(value) ? value : null;
}
