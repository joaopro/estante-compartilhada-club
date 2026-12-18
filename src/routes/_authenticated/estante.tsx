import { CatalogTools } from "@/components/catalog-tools";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { LayoutGrid, LibraryBig, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";

import { AddBookDialog } from "@/components/add-book-dialog";
import { BookCover } from "@/components/book-cover";
import { BookSheet, READING_OPTIONS } from "@/components/book-sheet";
import { ReadingGoalCard } from "@/components/reading-goal-card";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Input } from "@/components/ui/input";
import { myBooksQuery, readingEntriesQuery, readingGoalQuery, type Book } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

const VIEWS = [
  { value: "prateleira", label: "Prateleira", icon: LibraryBig },
  { value: "catalogo", label: "Catálogo", icon: LayoutGrid },
] as const;
type View = (typeof VIEWS)[number]["value"];

const SORTS = [
  { value: "recent", label: "Mais recentes" },
  { value: "title", label: "Título (A–Z)" },
  { value: "author", label: "Autor (A–Z)" },
];

const READING_FILTERS = [...READING_OPTIONS, { value: "not_started", label: "Sem marcação" }];

export const Route = createFileRoute("/_authenticated/estante")({
  validateSearch: z.object({ view: z.string().optional(), book: z.string().optional() }),
  head: () => pageHead("Minha estante — Estante", "Todos os livros que você tem, catalogados."),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(myBooksQuery(context.user.id)),
      context.queryClient.ensureQueryData(readingEntriesQuery(context.user.id)),
      context.queryClient.ensureQueryData(readingGoalQuery(context.user.id, new Date().getFullYear())),
    ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ShelfPage,
});

function ShelfPage() {
  const { user } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const search = Route.useSearch();
  const view: View = search.view === "catalogo" ? "catalogo" : "prateleira";
  const year = new Date().getFullYear();
  const { data: books } = useSuspenseQuery(myBooksQuery(user.id));
  const { data: entries } = useSuspenseQuery(readingEntriesQuery(user.id));
  const lendableCount = books.filter((b) => b.lendable).length;
  const [term, setTerm] = useState("");
  const [category, setCategory] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [readingFilter, setReadingFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [sheet, setSheet] = useState<{ id: string; open: boolean } | null>(search.book ? { id: search.book, open: true } : null);

  useEffect(() => {
    if (search.book) setSheet({ id: search.book, open: true });
  }, [search.book]);

  const readingByBook = useMemo(() => new Map(entries.map((entry) => [entry.book_id, entry.status])), [entries]);
  const categories = useMemo(
    () => [...new Set(books.map((book) => book.category).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [books],
  );
  const filteredBooks = useMemo(() => {
    const needle = term.trim().toLocaleLowerCase("pt-BR");
    const list = books.filter((book) => {
      const matchesSearch = !needle || `${book.title} ${book.authors} ${book.isbn}`.toLocaleLowerCase("pt-BR").includes(needle);
      const matchesCategory = category === "all" || book.category === category;
      const matchesAvailability = availability === "all" || (availability === "lendable" && book.lendable) || (availability === "not_lendable" && !book.lendable) || (availability === "lent" && book.is_lent);
      const matchesReading = readingFilter === "all" || (readingByBook.get(book.id) ?? "not_started") === readingFilter;
      return matchesSearch && matchesCategory && matchesAvailability && matchesReading;
    });
    if (sort === "title") return [...list].sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
    if (sort === "author") return [...list].sort((a, b) => a.authors.localeCompare(b.authors, "pt-BR"));
    return list;
  }, [books, term, category, availability, readingFilter, readingByBook, sort]);

  const selectClass = "h-10 min-w-0 rounded-md border border-input bg-background px-3 text-sm";
  const openBook = (book: Book) => setSheet({ id: book.id, open: true });

  return (
    <div className="shelf-page">
      <div className="shelf-introduction">
      <div className="editorial-heading shelf-heading">
        <div className="min-w-0">
          <p className="section-eyebrow">01 / Sua biblioteca pessoal</p>
          <h1 className="text-3xl font-semibold sm:text-4xl">Histórias que ficam.<br /><em className="font-medium text-primary">Livros que circulam.</em></h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {books.length === 0
              ? "Nenhum livro ainda."
              : `${books.length} ${books.length === 1 ? "livro" : "livros"} · ${lendableCount} para emprestar`}
          </p>
        </div>
        <AddBookDialog userId={user.id} />
      </div>

      <div className="shelf-goal"><ReadingGoalCard userId={user.id} year={year} /></div>
      </div>
      <CatalogTools userId={user.id} />
      <div className="library-summary" aria-label="Resumo da estante">
        <div><strong>{books.length}</strong><span>Livros na estante</span></div>
        <div><strong>{lendableCount}</strong><span>Para compartilhar</span></div>
        <div><strong>{books.filter((book) => book.is_lent).length}</strong><span>Em outras mãos</span></div>
      </div>
      <div className="collection-heading"><p className="section-eyebrow">Seu acervo</p><h2>Cada livro, <em>uma história.</em></h2></div>

      {books.length === 0 ? (
        <div className="classic-panel mt-6 border-dashed p-10 text-center">
          <h2 className="text-xl font-semibold">Comece pelo livro mais perto de você</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            Toque em “Adicionar livro” e leia o código de barras da contracapa. O resto a Estante
            preenche.
          </p>
        </div>
      ) : (
        <>
          <div className="library-toolbar mt-6 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="relative">
              <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
              <Input value={term} onChange={(event) => setTerm(event.target.value)} placeholder="Buscar por título, autor ou ISBN…" className="collection-search h-10 pl-9" aria-label="Buscar livros na estante" />
            </div>
            <div className="collection-pills" role="group" aria-label="Filtrar por disponibilidade">
              {[{value:"all",label:"Todos"},{value:"lendable",label:"Posso emprestar"},{value:"not_lendable",label:"Uso pessoal"},{value:"lent",label:"Emprestados"}].map((item) => (
                <button key={item.value} type="button" aria-pressed={availability === item.value} onClick={() => setAvailability(item.value)}>{item.label}</button>
              ))}
            </div>
            <details className="filter-disclosure sm:col-span-2">
              <summary>Mais filtros e ordenação</summary>
              <div className="grid grid-cols-1 gap-3 py-2 sm:grid-cols-3">
            <select aria-label="Filtrar por categoria" value={category} onChange={(event) => setCategory(event.target.value)} className={selectClass}>
              <option value="all">Todas as categorias</option>
              {categories.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <select aria-label="Filtrar por leitura" value={readingFilter} onChange={(event) => setReadingFilter(event.target.value)} className={selectClass}>
              <option value="all">Qualquer leitura</option>
              {READING_FILTERS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
            <select aria-label="Ordenar livros" value={sort} onChange={(event) => setSort(event.target.value)} className={selectClass}>
              {SORTS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
              </div>
            </details>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{filteredBooks.length} de {books.length} livros</p>
            <div role="group" aria-label="Modo de visualização" className="inline-flex rounded-full border bg-card p-1">
              {VIEWS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={view === item.value}
                  onClick={() => void navigate({ to: ".", search: (prev) => ({ ...prev, view: item.value }), replace: true })}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${view === item.value ? "bg-primary text-primary-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"}`}
                >
                  <item.icon className="size-4" aria-hidden="true" />
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {filteredBooks.length === 0 ? (
            <p className="mt-6 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Nenhum livro corresponde a esses filtros. Tente outra busca.</p>
          ) : view === "prateleira" ? (
            <ul aria-label="Livros na prateleira" className="bookshelf mt-4">
              {filteredBooks.map((book) => (
                <li key={book.id}>
                  <button type="button" className="bookshelf-book rounded-sm" title={book.title} aria-label={`Abrir a ficha de ${book.title}`} onClick={() => openBook(book)}>
                    <BookCover title={book.title} coverUrl={book.cover_url} />
                    {book.is_lent && <span className="absolute inset-x-0 bottom-0 bg-ember/95 py-0.5 text-center text-[10px] font-semibold text-ember-foreground">Emprestado</span>}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <ul aria-label="Livros no catálogo" className="editorial-catalog">
              {filteredBooks.map((book) => {
                const reading = READING_OPTIONS.find((option) => option.value === readingByBook.get(book.id));
                return (
                  <li key={book.id} className="catalog-card min-w-0">
                    <button type="button" aria-label={`Abrir a ficha de ${book.title}`} onClick={() => openBook(book)} className="group block w-full rounded-md text-left">
                      <div className="catalog-artwork">
                        <BookCover title={book.title} coverUrl={book.cover_url} />
                        <span aria-hidden="true" className="catalog-open">↗</span>
                      </div>
                      <h2 className="catalog-title mt-3 line-clamp-2">{book.title}</h2>
                      <p className="line-clamp-1 text-xs text-muted-foreground">{book.authors || "Autor não informado"}</p>
                    </button>
                    <div className="catalog-status">
                      <span className="status-dot-label" data-state={book.is_lent ? "lent" : book.lendable ? "available" : "personal"}>{book.is_lent ? "Emprestado" : book.lendable ? "Disponível" : "Uso pessoal"}</span>
                      {reading && <span className="reading-caption">{reading.label}</span>}

                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      <BookSheet
        book={sheet ? books.find((book) => book.id === sheet.id) : undefined}
        open={Boolean(sheet?.open)}
        userId={user.id}
        onOpenChange={(open) => {
          setSheet((current) => (current ? { ...current, open } : current));
          if (!open && search.book) void navigate({ to: ".", search: (prev) => ({ ...prev, book: undefined }), replace: true });
        }}
      />
    </div>
  );
}
