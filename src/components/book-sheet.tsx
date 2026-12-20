import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Pencil, Trash2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { BookCover } from "@/components/book-cover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Drawer, DrawerContent, DrawerTitle, DrawerDescription, DrawerClose } from "@/components/ui/drawer";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { loanStage, todayISO } from "@/lib/loan-rules";
import { loansQuery, readingEntriesQuery, type Book } from "@/lib/queries";

export const BOOK_CATEGORIES = [
  "Fantasia", "Ficção científica", "Romance", "História", "Filosofia", "Religião", "Biografia",
  "Literatura clássica", "Suspense", "Poesia", "Autoajuda", "Infantil", "Didático", "Outros",
] as const;

export const READING_OPTIONS = [
  { value: "wishlist", label: "Quero ler" },
  { value: "reading", label: "Lendo" },
  { value: "completed", label: "Lido" },
] as const;

/** The card of one of the reader's own books: what it is, where it is, and what they can do with it. */
export function BookSheet({
  book,
  open,
  userId,
  onOpenChange,
}: {
  book: Book | undefined;
  open: boolean;
  userId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();
  if (isMobile) return (
    <Drawer open={open && Boolean(book)} onOpenChange={onOpenChange} shouldScaleBackground={false} handleOnly>
      <DrawerContent className="book-detail-sheet max-h-[90dvh] rounded-t-3xl">
        <DrawerTitle className="sr-only">{book?.title ?? "Ficha do livro"}</DrawerTitle>
        <DrawerDescription className="sr-only">Informações e opções da sua leitura.</DrawerDescription>
        <DrawerClose asChild><Button variant="ghost" size="icon" className="absolute right-3 top-2" aria-label="Fechar ficha"><X className="size-4" /></Button></DrawerClose>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pt-5 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
          {book && <BookSheetBody key={book.id} mobile book={book} userId={userId} onClose={() => onOpenChange(false)} />}
        </div>
      </DrawerContent>
    </Drawer>
  );
  return (
    <Sheet open={open && Boolean(book)} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? "bottom" : "right"}
        className={
          isMobile
            ? "book-detail-sheet max-h-[90dvh] overflow-y-auto rounded-t-2xl px-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]"
            : "book-detail-sheet w-full overflow-y-auto sm:max-w-md"
        }
      >
        {book && <BookSheetBody key={book.id} book={book} userId={userId} onClose={() => onOpenChange(false)} />}
      </SheetContent>
    </Sheet>
  );
}

function BookSheetBody({ book, userId, onClose, mobile = false }: { book: Book; userId: string; onClose: () => void; mobile?: boolean }) {
  const Title = mobile ? DrawerTitle : SheetTitle;
  const Description = mobile ? DrawerDescription : SheetDescription;
  const queryClient = useQueryClient();
  const { data: entries } = useSuspenseQuery(readingEntriesQuery(userId));
  const { data: loans = [] } = useQuery(loansQuery());
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(book.title);
  const [authors, setAuthors] = useState(book.authors);
  const [publisher, setPublisher] = useState(book.publisher);
  const [year, setYear] = useState(book.published_year);
  const [isbn, setIsbn] = useState(book.isbn);
  const [category, setCategory] = useState(book.category ?? "");

  const entry = entries.find((item) => item.book_id === book.id);
  const reading = entry?.status ?? "not_started";
  const bookLoans = loans.filter((loan) => loan.book_id === book.id && loan.owner_id === userId);
  const activeLoan = bookLoans.find((loan) => loan.status === "approved");
  const pendingRequests = bookLoans.filter((loan) => loan.status === "pending").length;
  const timesLent = bookLoans.filter((loan) => loan.status === "returned").length;

  const refreshBooks = async () => {
    await queryClient.invalidateQueries({ queryKey: ["books"] });
    await queryClient.invalidateQueries({ queryKey: ["group"] });
    await queryClient.invalidateQueries({ queryKey: ["group-activity"] });
    await queryClient.invalidateQueries({ queryKey: ["public-shelf"] });
  };

  const setReading = useMutation({
    mutationFn: async (status: string) => {
      const { error } = await supabase.from("reader_library").upsert(
        {
          user_id: userId,
          book_id: book.id,
          title: book.title,
          authors: book.authors,
          cover_url: book.cover_url,
          category: book.category,
          status,
          finished_at: status === "completed" ? todayISO() : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,book_id" },
      );
      if (error) throw error;
      return status;
    },
    onSuccess: async (status) => {
      await queryClient.invalidateQueries({ queryKey: ["reading", userId] });
      if (status === "completed") toast.success("Livro marcado como lido. Ele já conta na sua meta.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const setLendable = useMutation({
    mutationFn: async (lendable: boolean) => {
      const { error } = await supabase.from("books").update({ lendable }).eq("id", book.id);
      if (error) throw error;
    },
    onSuccess: refreshBooks,
    onError: (e) => toast.error(friendlyError(e)),
  });

  const update = useMutation({
    mutationFn: async () => {
      const cleanTitle = title.trim();
      if (!cleanTitle) throw new Error("Informe o título do livro.");
      const { error } = await supabase.from("books").update({
        title: cleanTitle,
        authors: authors.trim(),
        publisher: publisher.trim(),
        published_year: year.trim(),
        isbn: isbn.trim(),
        category: category || null,
      }).eq("id", book.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await refreshBooks();
      setEditing(false);
      toast.success("Informações do livro atualizadas.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("books").delete().eq("id", book.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      onClose();
      await refreshBooks();
      await queryClient.invalidateQueries({ queryKey: ["loans"] });
      await queryClient.invalidateQueries({ queryKey: ["reading", userId] });
      toast.success("Livro removido da estante.");
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  function handleEdit(e: FormEvent) {
    e.preventDefault();
    update.mutate();
  }

  const switchId = `lend-${book.id}`;

  return (
    <div className="space-y-5">
      <SheetHeader className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-4 space-y-0 pr-6 text-left">
        <BookCover title={book.title} coverUrl={book.cover_url} />
        <div className="min-w-0">
          <Title className="font-display text-xl leading-snug">{book.title}</Title>
          <Description className="mt-1">{book.authors || "Autor não informado"}</Description>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {book.category && <Badge variant="secondary">{book.category}</Badge>}
            <Badge variant={book.is_lent ? "default" : "outline"} className={book.is_lent ? "bg-ember text-ember-foreground" : undefined}>
              {book.is_lent ? "Emprestado" : book.lendable ? "Disponível" : "Uso pessoal"}
            </Badge>
          </div>
        </div>
      </SheetHeader>

      {(activeLoan || pendingRequests > 0) && (
        <div className="rounded-lg border border-gold/60 bg-accent/40 p-3 text-sm">
          {activeLoan && (
            <p>
              {loanStage(activeLoan) === "awaiting_delivery"
                ? `Aprovado para ${activeLoan.borrowerName}. Aguardando a confirmação do recebimento.`
                : `Está com ${activeLoan.borrowerName}${activeLoan.due_date ? `, para devolver até ${formatDate(activeLoan.due_date)}` : ""}.`}
            </p>
          )}
          {pendingRequests > 0 && (
            <p>{pendingRequests === 1 ? "Há 1 pedido de empréstimo aguardando sua resposta." : `Há ${pendingRequests} pedidos de empréstimo aguardando sua resposta.`}</p>
          )}
          <Link to="/emprestimos" className="mt-1 inline-block font-semibold text-primary underline-offset-4 hover:underline">Ver em Empréstimos</Link>
        </div>
      )}

      <section aria-label="Minha leitura">
        <h3 className="font-sans text-sm font-semibold">Minha leitura</h3>
        <div role="group" aria-label="Situação da leitura" className="mt-2 grid grid-cols-3 gap-1 rounded-lg border bg-muted/40 p-1">
          {READING_OPTIONS.map((option) => {
            const selected = reading === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                disabled={setReading.isPending}
                onClick={() => setReading.mutate(selected ? "not_started" : option.value)}
                className={`min-h-10 rounded-md px-2 text-sm font-semibold ${selected ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:bg-background hover:text-foreground"}`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          {reading === "completed" && entry?.finished_at
            ? `Terminado em ${formatDate(entry.finished_at)}. Conta na meta de leitura desse ano.`
            : "Marque como “Lido” quando terminar: ele entra na sua meta de leitura."}
        </p>
      </section>

      <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
        <Label htmlFor={switchId} className="min-w-0 text-sm font-normal">
          <span className="block font-semibold">{book.lendable ? "Empresto este livro" : "Não empresto este livro"}</span>
          <span className="block text-xs text-muted-foreground">Quem está nos seus grupos pode pedir emprestado.</span>
        </Label>
        <Switch id={switchId} checked={book.lendable} disabled={setLendable.isPending} onCheckedChange={(v) => setLendable.mutate(v)} />
      </div>

      {editing ? (
        <form onSubmit={handleEdit} className="space-y-3 rounded-lg border p-3">
          <h3 className="font-sans text-sm font-semibold">Editar livro</h3>
          <div className="space-y-1.5">
            <Label htmlFor={`title-${book.id}`}>Título</Label>
            <Input id={`title-${book.id}`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`authors-${book.id}`}>Autores</Label>
            <Input id={`authors-${book.id}`} value={authors} onChange={(e) => setAuthors(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`publisher-${book.id}`}>Editora</Label>
            <Input id={`publisher-${book.id}`} value={publisher} onChange={(e) => setPublisher(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`category-${book.id}`}>Categoria</Label>
            <select id={`category-${book.id}`} value={category} onChange={(e) => setCategory(e.target.value)} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="">Sem categoria</option>
              {BOOK_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor={`year-${book.id}`}>Ano</Label>
              <Input id={`year-${book.id}`} value={year} onChange={(e) => setYear(e.target.value)} maxLength={4} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`isbn-${book.id}`}>ISBN</Label>
              <Input id={`isbn-${book.id}`} value={isbn} onChange={(e) => setIsbn(e.target.value)} maxLength={20} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(false)}>Cancelar</Button>
            <Button type="submit" disabled={update.isPending}>Salvar alterações</Button>
          </div>
        </form>
      ) : (
        <dl className="space-y-1.5 rounded-lg border bg-muted/30 p-3 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Editora</dt><dd className="min-w-0 text-right font-medium">{book.publisher || "Não informada"}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Ano</dt><dd className="font-medium">{book.published_year || "—"}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">ISBN</dt><dd className="break-all text-right font-medium">{book.isbn || "—"}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Na estante desde</dt><dd className="font-medium">{formatDate(book.created_at)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Já foi emprestado</dt><dd className="font-medium">{timesLent === 1 ? "1 vez" : `${timesLent} vezes`}</dd></div>
        </dl>
      )}

      {!editing && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEditing(true)}><Pencil /> Editar</Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" className="text-destructive hover:text-destructive"><Trash2 /> Remover da estante</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remover “{book.title}”?</AlertDialogTitle>
                <AlertDialogDescription>O livro sai da sua estante e o histórico de empréstimos dele é apagado.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Manter</AlertDialogCancel>
                <AlertDialogAction onClick={() => remove.mutate()}>Remover</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </div>
  );
}
