/** Builds the link that opens a WhatsApp chat with a prefilled message, or null without a usable number. */
export function whatsappLink(phone: string | null | undefined, message: string): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

/** A friendly return reminder is offered from three days before the deadline, including overdue loans. */
export function returnReminder(loan: { status: string; received_at: string | null; due_date: string | null }, today: string): boolean {
  if (loan.status !== "approved" || !loan.received_at || !loan.due_date) return false;
  return (Date.parse(`${loan.due_date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000 <= 3;
}

export function friendlyReturnMessage(name: string, title: string, formattedDate: string): string {
  return `Oi, ${name}! Está curtindo a leitura de “${title}”? Nosso combinado de devolução é ${formattedDate}. Me avisa quando podemos combinar a entrega — e, se precisar de mais tempo, podemos conversar. 📚`;
}
