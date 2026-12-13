// Mirrors the loan rules enforced by the database triggers on public.loans.
// The database is the authority; this file only decides what the UI offers.

export type LoanStatus = "pending" | "approved" | "rejected" | "cancelled" | "returned";
export type LoanRole = "owner" | "borrower";
/** What a loan looks like to people: an approved loan is either waiting for the handover or in the reader's hands. */
export type LoanStage = "pending" | "awaiting_delivery" | "lent" | "rejected" | "cancelled" | "returned";
export type LoanState = { status: string; received_at: string | null };
export type LoanAction =
  | { kind: "status"; to: LoanStatus; label: string }
  | { kind: "confirm_receipt"; label: string };

export const MAX_LOAN_DAYS = 365;
/** A reminder shows from this many days before the due date. */
export const DUE_SOON_DAYS = 3;

export const STATUS_LABELS: Record<LoanStatus, string> = {
  pending: "Aguardando resposta",
  approved: "Emprestado",
  rejected: "Recusado",
  cancelled: "Cancelado",
  returned: "Devolvido",
};

export const STAGE_LABELS: Record<LoanStage, string> = {
  pending: "Aguardando resposta",
  awaiting_delivery: "Aguardando entrega",
  lent: "Emprestado",
  rejected: "Recusado",
  cancelled: "Cancelado",
  returned: "Devolvido",
};

export function statusLabel(status: string): string {
  return status in STATUS_LABELS ? STATUS_LABELS[status as LoanStatus] : status;
}

export function loanStage(loan: LoanState): LoanStage | null {
  if (loan.status === "approved") return loan.received_at ? "lent" : "awaiting_delivery";
  return loan.status in STATUS_LABELS ? (loan.status as LoanStage) : null;
}

export function stageLabel(loan: LoanState): string {
  const stage = loanStage(loan);
  return stage ? STAGE_LABELS[stage] : loan.status;
}

/**
 * What each side may do next. The owner answers the request; the reader confirms having received the
 * book, which is when the deadline starts; either may give up before the handover; the owner confirms the return.
 */
export function allowedActions(loan: LoanState, role: LoanRole): LoanAction[] {
  const stage = loanStage(loan);
  if (stage === "pending" && role === "owner") {
    return [
      { kind: "status", to: "approved", label: "Aprovar" },
      { kind: "status", to: "rejected", label: "Recusar" },
    ];
  }
  if (stage === "pending" && role === "borrower") {
    return [{ kind: "status", to: "cancelled", label: "Cancelar pedido" }];
  }
  if (stage === "awaiting_delivery" && role === "borrower") {
    return [
      { kind: "confirm_receipt", label: "Recebi o livro" },
      { kind: "status", to: "cancelled", label: "Desistir do empréstimo" },
    ];
  }
  if (stage === "awaiting_delivery" && role === "owner") {
    return [{ kind: "status", to: "cancelled", label: "Cancelar empréstimo" }];
  }
  if (stage === "lent" && role === "owner") {
    return [{ kind: "status", to: "returned", label: "Marcar como devolvido" }];
  }
  return [];
}

export type DueStatus = { kind: "overdue" | "today" | "soon" | "ok"; days: number };

/** How far a YYYY-MM-DD due date is from today (also YYYY-MM-DD). `days` is always positive. */
export function dueStatus(dueDate: string, today: string): DueStatus {
  const diff = Math.round(
    (new Date(`${dueDate}T12:00:00Z`).getTime() - new Date(`${today}T12:00:00Z`).getTime()) / 86_400_000,
  );
  if (diff < 0) return { kind: "overdue", days: -diff };
  if (diff === 0) return { kind: "today", days: 0 };
  return { kind: diff <= DUE_SOON_DAYS ? "soon" : "ok", days: diff };
}

/** Today's date as YYYY-MM-DD in the reader's own timezone. */
export function todayISO(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Returns the problem with a loan request, or null when it can be sent. */
export function validateLoanRequest(input: {
  days: number;
  purpose: string;
  agreed: boolean;
}): string | null {
  if (!Number.isInteger(input.days) || input.days < 1 || input.days > MAX_LOAN_DAYS) {
    return `Informe por quantos dias pretende ficar com o livro (de 1 a ${MAX_LOAN_DAYS}).`;
  }
  if (input.purpose.trim().length === 0) {
    return "Conte para que você quer o livro.";
  }
  if (!input.agreed) {
    return "É preciso concordar em cuidar do livro e repor em caso de dano ou perda.";
  }
  return null;
}
