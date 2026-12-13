import { describe, expect, it } from "vitest";

import { allowedActions, dueStatus, stageLabel, validateLoanRequest, type LoanRole } from "@/lib/loan-rules";

const RECEIVED = "2026-12-10T12:00:00Z";
const next = (status: string, received_at: string | null, role: LoanRole) =>
  allowedActions({ status, received_at }, role).map((a) => (a.kind === "status" ? a.to : a.kind));

describe("loan rules", () => {
  it("lets only the owner approve or refuse a pending request", () => {
    expect(next("pending", null, "owner")).toEqual(["approved", "rejected"]);
    expect(next("pending", null, "borrower")).toEqual(["cancelled"]);
  });

  it("asks the borrower, not the owner, to confirm receiving an approved book", () => {
    expect(next("approved", null, "borrower")).toContain("confirm_receipt");
    expect(next("approved", null, "owner")).not.toContain("confirm_receipt");
    expect(next("approved", RECEIVED, "borrower")).not.toContain("confirm_receipt");
  });

  it("does not count the loan as lent until the borrower confirms receipt", () => {
    expect(stageLabel({ status: "approved", received_at: null })).toBe("Aguardando entrega");
    expect(stageLabel({ status: "approved", received_at: RECEIVED })).toBe("Emprestado");
  });

  it("lets either side give up before the handover, and only then", () => {
    expect(next("approved", null, "owner")).toEqual(["cancelled"]);
    expect(next("approved", null, "borrower")).toContain("cancelled");
    expect(next("approved", RECEIVED, "owner")).not.toContain("cancelled");
    expect(next("approved", RECEIVED, "borrower")).not.toContain("cancelled");
  });

  it("lets only the owner confirm the return, once the book was received", () => {
    expect(next("approved", RECEIVED, "owner")).toEqual(["returned"]);
    expect(next("approved", RECEIVED, "borrower")).toEqual([]);
    expect(next("approved", null, "owner")).not.toContain("returned");
  });

  it("offers nothing once a loan is closed", () => {
    for (const status of ["rejected", "cancelled", "returned"]) {
      expect(next(status, null, "owner")).toEqual([]);
      expect(next(status, null, "borrower")).toEqual([]);
    }
  });

  it("requires how long, what for and the agreement to care for the book", () => {
    const ok = { days: 15, purpose: "Ler nas férias", agreed: true };
    expect(validateLoanRequest(ok)).toBeNull();
    expect(validateLoanRequest({ ...ok, agreed: false })).not.toBeNull();
    expect(validateLoanRequest({ ...ok, purpose: "   " })).not.toBeNull();
    expect(validateLoanRequest({ ...ok, days: 0 })).not.toBeNull();
    expect(validateLoanRequest({ ...ok, days: 366 })).not.toBeNull();
  });
});

describe("return reminders", () => {
  it("warns when the return is near, due today or late", () => {
    expect(dueStatus("2026-12-20", "2026-12-12")).toEqual({ kind: "ok", days: 8 });
    expect(dueStatus("2026-12-15", "2026-12-12")).toEqual({ kind: "soon", days: 3 });
    expect(dueStatus("2026-12-12", "2026-12-12")).toEqual({ kind: "today", days: 0 });
    expect(dueStatus("2026-12-10", "2026-12-12")).toEqual({ kind: "overdue", days: 2 });
  });
});
