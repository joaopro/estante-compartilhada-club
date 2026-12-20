import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Search, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BarcodeScanner } from "@/components/barcode-scanner";
import { BookCover } from "@/components/book-cover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { batchReady, canQueueBook, MAX_BATCH_BOOKS } from "@/lib/batch-books";
import { lookupIsbn, type BookDraft } from "@/lib/book-lookup";
import { friendlyError } from "@/lib/errors";
import { isValidIsbn, normalizeIsbn } from "@/lib/isbn";

export function BatchBookScanner({ userId, onBack }: { userId: string; onBack: () => void }) {
  const queryClient = useQueryClient();
  const [books, setBooks] = useState<BookDraft[]>([]);
  const [code, setCode] = useState("");
  const [searching, setSearching] = useState(false);
  const busy = useRef(false);
  const queued = useRef(new Set<string>());
  const [camera, setCamera] = useState(true);
  const [hint, setHint] = useState<string | null>(null);
  async function add(raw: string) {
    const isbn = normalizeIsbn(raw);
    if (busy.current || queued.current.has(isbn)) return;
    if (!isValidIsbn(isbn)) { setHint("Confira o ISBN na contracapa do livro."); return; }
    if (!canQueueBook(books, isbn)) return;
    busy.current = true;
    setSearching(true);
    setHint(null);
    try {
      const found = await lookupIsbn(isbn);
      setBooks((prev) => [...prev, found ?? { isbn, title: "", authors: "", publisher: "", published_year: "", cover_url: null, category: null }]);
      queued.current.add(isbn);
      setCode("");
      if (!found) setHint("Um livro não foi encontrado. Preencha o título dele na lista antes de salvar.");
    } catch { setHint("Não foi possível consultar este ISBN. Tente novamente."); }
    finally { busy.current = false; setSearching(false); }
  }
  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("books").insert(books.map((book) => ({ ...book, title: book.title.trim(), owner_id: userId, lendable: true })));
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["books"] }), queryClient.invalidateQueries({ queryKey: ["group"] }), queryClient.invalidateQueries({ queryKey: ["global-search"] }), queryClient.invalidateQueries({ queryKey: ["group-activity"] }), queryClient.invalidateQueries({ queryKey: ["public-shelf"] })]);
      toast.success(`${books.length} livros adicionados à sua estante.`);
      onBack();
    },
    onError: (error) => toast.error(friendlyError(error)),
  });
  function submit(event: FormEvent) { event.preventDefault(); void add(code); }
  return (
    <div className="space-y-4">
      <p className="text-xs leading-relaxed text-muted-foreground">Passe os livros um após o outro. Confira os títulos e salve o lote de uma vez. Até {MAX_BATCH_BOOKS} livros por lote, todos disponíveis para empréstimo.</p>
      {camera && books.length < MAX_BATCH_BOOKS && <BarcodeScanner continuous enabled={!searching && !save.isPending} onDetected={(isbn) => void add(isbn)} />}
      <Button type="button" className="w-full" variant="outline" onClick={() => setCamera((prev) => !prev)}>{camera ? "Pausar câmera" : "Retomar câmera"}</Button>
      <form className="flex gap-2" onSubmit={submit}><Input value={code} onChange={(e) => setCode(e.target.value)} aria-label="ISBN para o lote" placeholder="Ou digite o ISBN…" inputMode="numeric" /><Button type="submit" variant="secondary" disabled={searching || !code || books.length >= MAX_BATCH_BOOKS}><Search className="size-4" /> Buscar</Button></form>
      {searching && <p role="status" className="text-sm text-primary">Buscando o próximo livro…</p>}
      {hint && <p role="alert" className="rounded-lg bg-accent p-3 text-xs">{hint}</p>}
      <p className="text-xs font-semibold text-muted-foreground">{books.length} de {MAX_BATCH_BOOKS} livros na fila</p>
      <ul className="max-h-72 space-y-2 overflow-y-auto">{books.map((book) => <li key={book.isbn} className="flex items-center gap-3 rounded-xl border bg-secondary/30 p-2"><div className="w-10 shrink-0"><BookCover title={book.title || "Informe o título"} coverUrl={book.cover_url} /></div><div className="min-w-0 flex-1"><Input value={book.title} aria-label={`Título do ISBN ${book.isbn}`} placeholder="Informe o título" onChange={(e) => setBooks((prev) => prev.map((item) => item.isbn === book.isbn ? { ...item, title: e.target.value } : item))} /><p className="mt-1 truncate text-[10px] text-muted-foreground">{book.authors || "Autor não informado"} · {book.isbn}</p></div><Button type="button" size="icon" variant="ghost" aria-label={`Remover ISBN ${book.isbn} do lote`} disabled={save.isPending} onClick={() => { queued.current.delete(book.isbn); setBooks((prev) => prev.filter((item) => item.isbn !== book.isbn)); }}><Trash2 className="size-4" /></Button></li>)}</ul>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><Button variant="ghost" type="button" onClick={onBack} disabled={save.isPending}>Voltar</Button><Button type="button" disabled={!batchReady(books) || save.isPending || searching} onClick={() => save.mutate()}><Check className="size-4" /> {save.isPending ? "Salvando…" : `Adicionar ${books.length} livros`}</Button></div>
    </div>
  );
}
