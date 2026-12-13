export const MAX_READING_GOAL = 365;

export type FinishedEntry = { status: string; finished_at: string | null };

/** Books that count towards a year's goal: marked as read, with the finish date inside that year. */
export function booksReadInYear(entries: FinishedEntry[], year: number): number {
  return entries.filter(
    (entry) => entry.status === "completed" && entry.finished_at?.slice(0, 4) === String(year),
  ).length;
}

export function goalProgress(target: number, done: number): { percent: number; remaining: number; reached: boolean } {
  if (target <= 0) return { percent: 0, remaining: 0, reached: false };
  return {
    percent: Math.min(100, Math.round((done / target) * 100)),
    remaining: Math.max(0, target - done),
    reached: done >= target,
  };
}

/** Returns the problem with a goal, or null when it can be saved. */
export function validateGoalTarget(target: number): string | null {
  if (!Number.isInteger(target) || target < 1 || target > MAX_READING_GOAL) {
    return `Escolha uma meta de 1 a ${MAX_READING_GOAL} livros.`;
  }
  return null;
}
