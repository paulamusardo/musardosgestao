import { describe, expect, it } from "vitest";
import { completionMonthTimestamp } from "@/lib/completion";

describe("mês de conclusão", () => {
  it("permite creditar atividades em novembro de 2026", () => {
    expect(completionMonthTimestamp("2026-11")).toBe("2026-11-01T15:00:00.000Z");
  });
  it("rejeita meses inválidos sem alterar a conclusão", () => {
    expect(completionMonthTimestamp("2026-13")).toBeNull();
    expect(completionMonthTimestamp("")).toBeNull();
  });
});