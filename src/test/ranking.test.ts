import { describe, it, expect } from "vitest";
import { computeRanking } from "@/lib/ranking";

describe("computeRanking", () => {
  it("soma pontos + ajuste para cada responsável e ordena", () => {
    const r = computeRanking(
      [
        { id: "a", points: 5, bonus_points: 2, created_by: "x" },
        { id: "b", points: 3, bonus_points: -1, created_by: "x" },
      ],
      { a: ["ana", "bia"], b: ["bia"] },
    );
    expect(r).toEqual([
      { user_id: "bia", points: 9, tasks: 2 },
      { user_id: "ana", points: 7, tasks: 1 },
    ]);
  });
  it("credita ao criador quando não há responsável", () => {
    expect(computeRanking([{ id: "a", points: 4, bonus_points: 0, created_by: "x" }], {})).toEqual([
      { user_id: "x", points: 4, tasks: 1 },
    ]);
  });
});
