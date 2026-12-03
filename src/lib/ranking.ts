export type ScoredTask = { id: string; points: number; bonus_points: number; created_by: string };

/** Every assignee gets the task's full points (+ bonus). Unassigned tasks count for their creator. */
export function computeRanking(tasks: ScoredTask[], assigneesByTask: Record<string, string[]>) {
  const totals: Record<string, { points: number; tasks: number }> = {};
  for (const t of tasks) {
    const people = assigneesByTask[t.id]?.length ? assigneesByTask[t.id]! : [t.created_by];
    for (const uid of people) {
      const row = (totals[uid] ??= { points: 0, tasks: 0 });
      row.points += t.points + t.bonus_points;
      row.tasks += 1;
    }
  }
  return Object.entries(totals)
    .map(([user_id, v]) => ({ user_id, ...v }))
    .sort((a, b) => b.points - a.points || b.tasks - a.tasks);
}
