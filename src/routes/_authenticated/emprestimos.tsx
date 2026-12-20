import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BellRing, Handshake } from "lucide-react";
import { toast } from "sonner";

import { BookCover } from "@/components/book-cover";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { WhatsAppLink } from "@/components/whatsapp-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { friendlyError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import {
  allowedActions,
  dueStatus,
  loanStage,
  stageLabel,
  statusLabel,
  todayISO,
  type LoanAction,
  type LoanRole,
} from "@/lib/loan-rules";
import { loansQuery, type LoanView } from "@/lib/queries";
import { returnReminder, friendlyReturnMessage } from "@/lib/whatsapp";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/_authenticated/emprestimos")({
  head: () => pageHead("Empréstimos — Estante", "O registro dos livros que você emprestou e pegou emprestado."),
  loader: ({ context }) => context.queryClient.ensureQueryData(loansQuery()),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: LoansPage,
});

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const bookTitle = (loan: LoanView) => loan.book?.title ?? "Livro removido";

function LoansPage() {
  const { user } = Route.useRouteContext();
  const { data: loans } = useSuspenseQuery(loansQuery());
  const received = loans.filter((l) => l.owner_id === user.id);
  const made = loans.filter((l) => l.borrower_id === user.id);
  const waiting = received.filter((l) => l.status === "pending").length;
  return (
    <div>
      <div className="editorial-heading">
        <p className="section-eyebrow">Histórias que circulam</p>
        <h1 className="text-3xl font-semibold sm:text-4xl">Histórias em <em className="font-medium text-primary">movimento.</em></h1>
        <p className="mt-1 text-sm text-muted-foreground">Seus livros, em boas mãos.</p>
      </div>
      <Reminders loans={loans} userId={user.id} />
      <Tabs defaultValue="received" className="mt-6">
        <TabsList>
          <TabsTrigger value="received">Dos meus livros{waiting > 0 ? ` (${waiting})` : ""}</TabsTrigger>
          <TabsTrigger value="made">Que eu pedi</TabsTrigger>
        </TabsList>
        <TabsContent value="received">
          <LoanList loans={received} role="owner" empty="Ninguém pediu um livro seu ainda." />
        </TabsContent>
        <TabsContent value="made">
          <LoanList loans={made} role="borrower" empty="Você ainda não pediu nenhum livro. Procure um nos seus grupos." />
        </TabsContent>
      </Tabs>
    </div>
  );
}

type Reminder = { loan: LoanView; role: LoanRole; urgent: boolean; text: string; whatsappMessage: string | null };

function buildReminders(loans: LoanView[], userId: string, today: string): Reminder[] {
  const reminders: Reminder[] = [];
  for (const loan of loans) {
    const stage = loanStage(loan);
    const title = bookTitle(loan);
    const role: LoanRole = loan.owner_id === userId ? "owner" : "borrower";
    if (stage === "awaiting_delivery") {
      reminders.push(
        role === "borrower"
          ? { loan, role, urgent: false, whatsappMessage: null, text: `Já recebeu “${title}”? Confirme o recebimento para o prazo começar a contar.` }
          : { loan, role, urgent: false, text: `Combine com ${loan.borrowerName} a entrega de “${title}”.`, whatsappMessage: `Olá! Aprovei o empréstimo de “${title}” pela Estante Compartilhada. Como combinamos a entrega?` },
      );
    } else if (stage === "lent" && loan.due_date) {
      const due = dueStatus(loan.due_date, today);
      if (role === "borrower" && due.kind !== "ok") {
        const text =
          due.kind === "overdue" ? `Devolva “${title}” a ${loan.ownerName}: o prazo venceu há ${plural(due.days, "dia", "dias")}.`
          : due.kind === "today" ? `Hoje é o dia de devolver “${title}” a ${loan.ownerName}.`
          : `${due.days === 1 ? "Falta 1 dia" : `Faltam ${due.days} dias`} para devolver “${title}” a ${loan.ownerName}.`;
        reminders.push({ loan, role, urgent: due.kind !== "soon", text, whatsappMessage: null });
      } else if (role === "owner" && returnReminder(loan, today)) {
        reminders.push({
          loan, role, urgent: due.kind === "overdue",
          text: `Combine com ${loan.borrowerName} a devolução de “${title}” (${formatDate(loan.due_date)}).`,
          whatsappMessage: friendlyReturnMessage(loan.borrowerName, title, formatDate(loan.due_date)),
        });
      }
    }
  }
  return reminders.sort((a, b) => Number(b.urgent) - Number(a.urgent));
}

function Reminders({ loans, userId }: { loans: LoanView[]; userId: string }) {
  const reminders = useMemo(() => buildReminders(loans, userId, todayISO()), [loans, userId]);
  if (reminders.length === 0) return null;
  return (
    <section aria-label="Lembretes" className="classic-panel reminder-panel mt-5 border-gold/60 p-5">
      <h2 className="flex items-center gap-2 font-sans text-sm font-semibold"><BellRing className="size-4 text-rubric" aria-hidden="true" /> Lembretes</h2>
      <ul className="mt-2 divide-y divide-border/70">
        {reminders.map((reminder) => (
          <li key={reminder.loan.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5 text-sm">
            <p className={`min-w-0 flex-1 basis-56 ${reminder.urgent ? "font-semibold text-destructive" : ""}`}>{reminder.text}</p>
            {reminder.whatsappMessage && (
              <WhatsAppLink
                phone={reminder.loan.borrowerWhatsapp}
                name={reminder.loan.borrowerName}
                message={reminder.whatsappMessage}
                label="WhatsApp"
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

const FILTERS: { value: string; label: string }[] = [
  { value: "active", label: "Em andamento" },
  { value: "overdue", label: "Atrasados" },
  { value: "pending", label: "Aguardando resposta" },
  { value: "awaiting_delivery", label: "Aguardando entrega" },
  { value: "lent", label: "Emprestados" },
  { value: "returned", label: "Devolvidos" },
  { value: "rejected", label: "Recusados" },
  { value: "cancelled", label: "Cancelados" },
  { value: "all", label: "Todos" },
];

function isOverdue(loan: LoanView, today: string): boolean {
  return loanStage(loan) === "lent" && Boolean(loan.due_date) && dueStatus(loan.due_date!, today).kind === "overdue";
}

function LoanList({ loans, role, empty }: { loans: LoanView[]; role: LoanRole; empty: string }) {
  const [filter, setFilter] = useState("active");
  const filtered = useMemo(() => {
    const today = todayISO();
    return loans
      .filter((loan) => {
        if (filter === "active") return loan.status === "pending" || loan.status === "approved";
        if (filter === "overdue") return isOverdue(loan, today);
        if (filter === "all") return true;
        return loanStage(loan) === filter;
      })
      .sort((a, b) => new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime());
  }, [loans, filter]);
  if (!loans.length) return <section className="reader-empty mt-6">
    <Handshake className="reader-empty-icon" aria-hidden="true" />
    <h2>{role === "owner" ? "Seu próximo livro pode aproximar alguém." : "Uma boa história está esperando por você."}</h2>
    <p>{empty}</p>
    <Button asChild variant="outline"><Link to={role === "owner" ? "/estante" : "/grupos"}>{role === "owner" ? "Ver minha estante" : "Explorar meus grupos"}</Link></Button>
  </section>;
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{filtered.length} registro(s)</p>
        <select aria-label="Filtrar empréstimos" value={filter} onChange={(event) => setFilter(event.target.value)} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
          {FILTERS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </div>
      {filtered.length ? (
        <ul className="mt-3 space-y-3">{filtered.map((loan) => <LoanCard key={loan.id} loan={loan} role={role} />)}</ul>
      ) : (
        <p className="mt-6 rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Nenhum empréstimo nesta situação.</p>
      )}
    </div>
  );
}

function LoanCard({ loan, role }: { loan: LoanView; role: LoanRole }) {
  const queryClient = useQueryClient();
  const [showRequest, setShowRequest] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [days, setDays] = useState("7");
  const [message, setMessage] = useState("");

  const { data: history } = useQuery({
    queryKey: ["loan-status-history", loan.id],
    enabled: showHistory,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("loan_status_history")
        .select("id,old_status,new_status,note,created_at")
        .eq("loan_id", loan.id)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data;
    },
  });
  const { data: extensions = [] } = useQuery({
    queryKey: ["loan-extensions", loan.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("loan_extension_requests").select("*").eq("loan_id", loan.id).order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const pending = extensions.find((x) => x.status === "pending");
  const latest = extensions[0];

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["loan-extensions", loan.id] }),
      queryClient.invalidateQueries({ queryKey: ["loan-status-history", loan.id] }),
      queryClient.invalidateQueries({ queryKey: ["loans"] }),
      queryClient.invalidateQueries({ queryKey: ["books"] }),
      queryClient.invalidateQueries({ queryKey: ["group"] }),
      queryClient.invalidateQueries({ queryKey: ["notifications"] }),
      queryClient.invalidateQueries({ queryKey: ["group-activity"] }),
      queryClient.invalidateQueries({ queryKey: ["public-shelf"] }),
    ]);
  }

  const request = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("request_loan_extension", { p_loan_id: loan.id, p_days: Number(days), p_message: message });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success("Pedido de prorrogação enviado ao responsável pelo livro."); setShowRequest(false); setMessage(""); await refresh(); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const decide = useMutation({
    mutationFn: async (approve: boolean) => {
      if (!pending) return;
      const { error } = await supabase.rpc("decide_loan_extension", { p_request_id: pending.id, p_approve: approve });
      if (error) throw error;
    },
    onSuccess: async () => { toast.success("Resposta enviada ao leitor."); await refresh(); },
    onError: (e) => toast.error(friendlyError(e)),
  });
  const act = useMutation({
    mutationFn: async (action: LoanAction) => {
      // The database decides who may do this and sets the dates; the value sent here is only the request.
      const change = action.kind === "confirm_receipt" ? { received_at: new Date().toISOString() } : { status: action.to };
      const { error } = await supabase.from("loans").update(change).eq("id", loan.id);
      if (error) throw error;
      return action;
    },
    onSuccess: async (action) => {
      if (action.kind === "confirm_receipt") toast.success("Recebimento confirmado. O prazo de devolução começou a contar.");
      else if (action.to === "approved") toast.success("Empréstimo aprovado. Combine a entrega com quem pediu.");
      await refresh();
    },
    onError: (e) => toast.error(friendlyError(e)),
  });

  const title = bookTitle(loan);
  const stage = loanStage(loan);
  const actions = allowedActions(loan, role);
  const active = loan.status === "pending" || loan.status === "approved";
  const due = stage === "lent" && loan.due_date ? dueStatus(loan.due_date, todayISO()) : null;
  const overdue = due?.kind === "overdue";
  const other = role === "owner"
    ? { name: loan.borrowerName, phone: loan.borrowerWhatsapp }
    : { name: loan.ownerName, phone: loan.ownerWhatsapp };
  const whatsappMessage = stage === "awaiting_delivery"
    ? role === "owner"
      ? `Olá! Aprovei o empréstimo de “${title}” pela Estante Compartilhada. Como combinamos a entrega?`
      : `Olá! Obrigado por aprovar o empréstimo de “${title}” pela Estante Compartilhada. Como combinamos a entrega?`
    : `Olá! Sobre o empréstimo de “${title}” pela Estante Compartilhada:`;

  return (
    <li className="classic-panel loan-card grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 p-4 sm:grid-cols-[5rem_minmax(0,1fr)] sm:gap-5 sm:p-6" data-overdue={overdue}>
      <BookCover title={title} coverUrl={loan.book?.cover_url ?? null} />
      <div className="min-w-0">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="min-w-0 font-sans text-base font-semibold leading-snug">{title}</h2>
          <Badge
            variant={overdue ? "destructive" : stage === "awaiting_delivery" ? "secondary" : active ? "default" : "outline"}
            className={`loan-seal ${!overdue && stage === "lent" ? "bg-ember text-ember-foreground" : ""}`}
          >
            {overdue ? "Em atraso" : stageLabel(loan)}
          </Badge>
        </div>
        <p className="mt-0.5 text-sm text-muted-foreground">
          {role === "owner" ? `Pedido por ${loan.borrowerName}` : `De ${loan.ownerName}`} · {formatDate(loan.requested_at)}
        </p>

        {stage === "awaiting_delivery" && (
          <div className="mt-3 rounded-lg border border-gold/60 bg-accent/40 p-3 text-sm">
            <p className="flex items-start gap-2">
              <Handshake className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>
                {role === "owner"
                  ? `Combine a entrega com ${loan.borrowerName}. O prazo começa no recebimento.`
                  : `Combine a entrega com ${loan.ownerName}. Confirme quando estiver com o livro em mãos.`}
              </span>
            </p>
          </div>
        )}

        <dl className="loan-details mt-4 grid gap-x-6 gap-y-1.5 rounded-xl bg-secondary/40 p-3 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
          <dt className="text-muted-foreground">Prazo</dt>
          <dd className={overdue ? "font-semibold text-destructive" : ""}>
            {plural(loan.days, "dia", "dias")}
            {stage === "awaiting_delivery" && " · começa a contar no recebimento"}
            {stage === "lent" && loan.due_date && ` · ${overdue ? "vencido em" : "devolver até"} ${formatDate(loan.due_date)}`}
            {due?.kind === "soon" && ` (${due.days === 1 ? "falta 1 dia" : `faltam ${due.days} dias`})`}
            {due?.kind === "today" && " (hoje)"}
            {loan.returned_at && ` · devolvido em ${formatDate(loan.returned_at)}`}
          </dd>
        </dl>
        <details className="filter-disclosure mt-2">
          <summary>Detalhes do combinado</summary>
          <dl className="loan-details grid gap-x-6 gap-y-1.5 py-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
          {loan.received_at && (<><dt className="text-muted-foreground">Recebido em</dt><dd>{formatDate(loan.received_at)}</dd></>)}
          <dt className="text-muted-foreground">Para quê</dt><dd className="break-words">{loan.purpose}</dd>
          <dt className="text-muted-foreground">Combinado</dt><dd>Concordou em cuidar e repor se perder ou danificar</dd>
          </dl>
        </details>

        {latest && (
          <div className="mt-3 rounded-lg border bg-muted/30 p-3 text-sm">
            <p className="font-medium">Prorrogação: {latest.status === "pending" ? "aguardando resposta" : latest.status === "approved" ? "aprovada" : "não aprovada"}</p>
            <p className="text-muted-foreground">Pedido de mais {latest.requested_days} dias{latest.message ? ` · “${latest.message}”` : ""}.</p>
          </div>
        )}
        {pending && role === "owner" && (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate(true)}>Aceitar prorrogação</Button>
            <Button size="sm" variant="outline" disabled={decide.isPending} onClick={() => decide.mutate(false)}>Recusar</Button>
          </div>
        )}
        {role === "borrower" && stage === "lent" && !pending && (
          <div className="mt-3">
            {!showRequest ? (
              <Button size="sm" variant="outline" onClick={() => setShowRequest(true)}>Pedir mais tempo de leitura</Button>
            ) : (
              <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
                <div className="space-y-1">
                  <Label htmlFor={`extension-days-${loan.id}`}>Quantos dias a mais?</Label>
                  <select id={`extension-days-${loan.id}`} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={days} onChange={(e) => setDays(e.target.value)}>
                    {[3, 5, 7, 10, 14, 21, 30].map((n) => <option key={n} value={n}>{n} dias</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`extension-message-${loan.id}`}>Mensagem para quem emprestou (opcional)</Label>
                  <Textarea id={`extension-message-${loan.id}`} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} placeholder="Explique brevemente por que precisa de mais tempo." />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={request.isPending} onClick={() => request.mutate()}>{request.isPending ? "Enviando…" : "Enviar pedido"}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setShowRequest(false)}>Cancelar</Button>
                </div>
              </div>
            )}
          </div>
        )}

        {(actions.length > 0 || loan.status === "approved") && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {actions.map((action, i) => (
              <Button
                key={action.kind === "status" ? action.to : action.kind}
                size="sm"
                variant={i === 0 && (role === "owner" ? stage !== "awaiting_delivery" : action.kind === "confirm_receipt") ? "default" : "outline"}
                disabled={act.isPending}
                onClick={() => act.mutate(action)}
              >
                {action.label}
              </Button>
            ))}
            {loan.status === "approved" && <WhatsAppLink phone={other.phone} name={other.name} message={role === "owner" && returnReminder(loan, todayISO()) ? friendlyReturnMessage(other.name, title, formatDate(loan.due_date!)) : whatsappMessage} {...(role === "owner" && returnReminder(loan, todayISO()) ? { label: "Lembrar devolução" } : {})} />}
          </div>
        )}

        <details className="mt-3 rounded-lg border bg-muted/20 p-3" onToggle={(event) => setShowHistory(event.currentTarget.open)}>
          <summary className="cursor-pointer text-xs font-semibold">Histórico do empréstimo</summary>
          {!history ? (
            <p className="mt-3 text-xs text-muted-foreground">Carregando…</p>
          ) : history.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">Nenhuma mudança registrada.</p>
          ) : (
            <ol className="mt-3 space-y-2 border-l pl-4">
              {history.map((event) => (
                <li key={event.id} className="relative pl-1 text-xs">
                  <p className="font-medium">{event.note ?? (event.old_status ? `${statusLabel(event.old_status)} → ` : "") + statusLabel(event.new_status)}</p>
                  <p className="text-muted-foreground">{formatDate(event.created_at)}</p>
                </li>
              ))}
            </ol>
          )}
        </details>
      </div>
    </li>
  );
}
