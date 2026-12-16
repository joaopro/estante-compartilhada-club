import { describe, expect, it } from "vitest";

import { phoneProblem, toE164 } from "@/lib/phone";

describe("telefone obrigatório", () => {
  it("recusa telefone vazio", () => {
    expect(phoneProblem("BR", "")).not.toBeNull();
  });
  it("recusa número brasileiro incompleto", () => {
    expect(phoneProblem("BR", "43")).not.toBeNull();
    expect(phoneProblem("BR", "439999")).not.toBeNull();
  });
  it("aceita DDD com 8 ou 9 dígitos", () => {
    expect(phoneProblem("BR", "43999998888")).toBeNull();
    expect(phoneProblem("BR", "4333334444")).toBeNull();
  });
  it("salva com o código do país", () => {
    expect(toE164("BR", "(43) 99999-8888")).toBe("+5543999998888");
  });
});
