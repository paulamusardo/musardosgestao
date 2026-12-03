import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Task } from "./types";

/** Extra points (+) or deductions (−) after the task is done. Only owners edit. */
export function BonusEditor({
  task,
  canEdit,
  onSave,
}: {
  task: Task;
  canEdit: boolean;
  onSave: (v: { bonus_points: number; bonus_note: string | null }) => void;
}) {
  const [bonus, setBonus] = useState(String(task.bonus_points));
  const [note, setNote] = useState(task.bonus_note ?? "");
  useEffect(() => { setBonus(String(task.bonus_points)); setNote(task.bonus_note ?? ""); }, [task.bonus_points, task.bonus_note]);
  const total = task.points + task.bonus_points;

  if (!canEdit) {
    return (
      <p className="text-xs text-muted-foreground">
        Total: <strong className="text-foreground">{total} pts</strong>
        {task.bonus_points !== 0 && ` (${task.bonus_points > 0 ? "+" : ""}${task.bonus_points} ajuste${task.bonus_note ? `: ${task.bonus_note}` : ""})`}
      </p>
    );
  }
  const dirty = Number(bonus) !== task.bonus_points || note !== (task.bonus_note ?? "");
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-2">
        <div>
          <Label htmlFor="bonus-points">Extra / desconto</Label>
          <Input id="bonus-points" type="number" className="mt-1" value={bonus} onChange={(e) => setBonus(e.target.value)} />
        </div>
        <div className="min-w-0">
          <Label htmlFor="bonus-note">Motivo</Label>
          <Input id="bonus-note" className="mt-1" placeholder="Ex.: entregou com atraso" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Use número negativo para tirar pontos. Total: <strong className="text-foreground">{total} pts</strong></p>
        {dirty && (
          <Button type="button" size="sm" onClick={() => onSave({ bonus_points: Number(bonus) || 0, bonus_note: note.trim() || null })}>
            Salvar ajuste
          </Button>
        )}
      </div>
    </div>
  );
}
