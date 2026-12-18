import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { BookCover } from "@/components/book-cover";
import { Logo } from "@/components/logo";
import { LoanRequestDialog } from "@/components/loan-request-dialog";
import { RouteError } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { publicShelfQuery } from "@/lib/queries";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/leitor/$profileId")({
  validateSearch: z.object({ page: z.number().optional().catch(0), book: z.string().optional() }),
  loaderDeps: ({ search }) => ({ page: Math.min(10000, Math.max(0, Math.floor(search.page ?? 0))) }),
  loader: ({ context, params, deps }) => context.queryClient.ensureQueryData(publicShelfQuery(params.profileId, deps.page)),
  head: () => pageHead("Vitrine de livros — Estante Compartilhada", "Descubra os livros disponíveis para empréstimo nesta estante compartilhada."),
  errorComponent: RouteError,
  notFoundComponent: () => <main className="mx-auto max-w-xl px-5 py-16 text-center"><h1 className="font-display text-3xl">Esta vitrine não está disponível</h1><p className="mt-4 text-muted-foreground">O leitor pode ter desativado o compartilhamento ou o endereço não existe.</p><Button asChild className="mt-6"><Link to="/">Conhecer a Estante</Link></Button></main>,
  component: PublicShelfPage,
});

function PublicShelfPage() {
  const { profileId } = Route.useParams();
  const search = Route.useSearch();
  const page = Math.min(10000, Math.max(0, Math.floor(search.page ?? 0)));
  const navigate = Route.useNavigate();
  const appNavigate = useNavigate();
  const { data: shelf } = useSuspenseQuery(publicShelfQuery(profileId, page));
  const session = useQuery({ queryKey: ["public-shelf-session"], retry: false, queryFn: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error && !data.user) return null;
    if (!data.user) return null;
    const result = await supabase.from("profiles").select("onboarded_at,whatsapp").eq("id", data.user.id).maybeSingle();
    if (result.error) throw result.error;
    return { id: data.user.id, ready: Boolean(result.data?.onboarded_at && result.data.whatsapp) };
  } });
  const selected = shelf.books.find((book) => book.id === search.book);
  const close = () => void navigate({ to: ".", search: (prev) => ({ ...prev, book: undefined }), replace: true });
  async function request(bookId: string) {
    const path = `/leitor/${profileId}?page=${page}&book=${bookId}`;
    if (!session.data) { await appNavigate({ to: "/auth", search: { returnTo: path } }); return; }
    if (!session.data.ready) { await appNavigate({ to: "/boas-vindas", search: { returnTo: path } }); return; }
    await navigate({ to: ".", search: (prev) => ({ ...prev, book: bookId }) });
  }
  return <main className="mx-auto min-h-screen max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
    <header className="flex flex-wrap items-center justify-between gap-4"><Link to="/" aria-label="Estante, página inicial"><Logo /></Link><Button asChild variant="outline"><Link to={session.data ? "/estante" : "/auth"}>{session.data ? "Minha estante" : "Entrar na Estante"}</Link></Button></header>
    <section className="editorial-heading my-10 border-b pb-8"><p className="section-eyebrow">Uma estante aberta a boas histórias</p><h1 className="text-3xl sm:text-5xl">Os livros de <em className="font-display text-primary">{shelf.name}.</em></h1><p className="mt-4 text-muted-foreground">{shelf.total} livro(s) disponíveis para emprestar. Escolha uma história e envie seu pedido.</p><p className="mt-2 text-xs text-muted-foreground">A aprovação e a entrega são combinadas com o leitor. O prazo começa quando você confirma o recebimento.</p></section>
    {!shelf.books.length && <p className="rounded-2xl border border-dashed p-8 text-center text-muted-foreground">Nenhum livro disponível nesta página. Novas histórias podem chegar em breve.</p>}
    <ul className="editorial-catalog" aria-label="Livros disponíveis para empréstimo">{shelf.books.map((book) => <li key={book.id} className="catalog-card min-w-0"><div className="catalog-artwork"><BookCover title={book.title} coverUrl={book.cover_url} /></div><h2 className="catalog-title mt-3 break-words">{book.title}</h2><p className="mt-1 text-xs text-muted-foreground">{book.authors || "Autor não informado"}</p><span className="status-dot-label mt-2" data-state="available">Disponível</span><Button className="mt-3 w-full" size="sm" disabled={session.isPending || session.isError || session.data?.id === profileId} onClick={() => void request(book.id)}>{session.data?.id === profileId ? "Este livro é seu" : "Pedir emprestado"}</Button></li>)}</ul>
    {session.isError && <p role="alert" className="mt-4">Não foi possível conferir sua conta. <Button variant="ghost" onClick={() => void session.refetch()}>Tentar novamente</Button></p>}
    <nav aria-label="Páginas da vitrine" className="mt-8 flex items-center justify-center gap-3"><Button variant="outline" disabled={page === 0} onClick={() => void navigate({ to: ".", search: { page: page - 1 } })}>Anterior</Button><span className="text-xs">Página {page + 1}</span><Button variant="outline" disabled={(page + 1) * 24 >= shelf.total} onClick={() => void navigate({ to: ".", search: { page: page + 1 } })}>Próxima</Button></nav>
    {selected && session.data?.ready && session.data.id !== profileId && <LoanRequestDialog book={selected} userId={session.data.id} ownerName={shelf.name} onClose={close} />}
    {selected && session.data && !session.data.ready && <div className="mt-6 rounded-xl border p-4"><p>Complete seu perfil para pedir este livro.</p><Button className="mt-3" onClick={() => void request(selected.id)}>Completar meu perfil</Button></div>}
    <footer className="mt-12 border-t py-6 text-center text-xs text-muted-foreground">Estante Compartilhada · Histórias que ficam. Livros que circulam.</footer>
  </main>;
}
