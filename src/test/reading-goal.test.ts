import { describe, expect, it } from "vitest";

import { booksReadInYear, goalProgress, validateGoalTarget } from "@/lib/reading-goal";
import { whatsappLink } from "@/lib/whatsapp";

describe("reading goal", () => {
  it("counts only books marked as read and finished in that year", () => {
    const entries = [
      { status: "completed", finished_at: "2026-03-02" },
      { status: "completed", finished_at: "2026-11-30" },
      { status: "completed", finished_at: "2025-12-31" },
      { status: "reading", finished_at: null },
      { status: "completed", finished_at: null },
    ];
    expect(booksReadInYear(entries, 2026)).toBe(2);
  });

  it("shows 6 of 12 books as half way, with 6 to go", () => {
    expect(goalProgress(12, 6)).toEqual({ percent: 50, remaining: 6, reached: false });
    expect(goalProgress(12, 15)).toEqual({ percent: 100, remaining: 0, reached: true });
  });

  it("accepts goals from 1 to 365 whole books", () => {
    expect(validateGoalTarget(12)).toBeNull();
    expect(validateGoalTarget(0)).not.toBeNull();
    expect(validateGoalTarget(366)).not.toBeNull();
    expect(validateGoalTarget(2.5)).not.toBeNull();
  });
});

describe("whatsapp link", () => {
  it("opens a chat with the saved number and the message filled in", () => {
    expect(whatsappLink("+55 (11) 99999-9999", "Olá, tudo bem?")).toBe(
      "https://wa.me/5511999999999?text=Ol%C3%A1%2C%20tudo%20bem%3F",
    );
  });

  it("gives no link when the person has no number", () => {
    expect(whatsappLink(null, "Olá")).toBeNull();
    expect(whatsappLink("", "Olá")).toBeNull();
  });
});
