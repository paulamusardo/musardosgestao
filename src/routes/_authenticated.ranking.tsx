import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { addMonths, endOfMonth, format, startOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { computeRanking, type ScoredTask } from "@/lib/ranking";
import type { Profile } from "@/components/kanban/types";

export const Route = createFileRoute("/_authenticated/ranking")({
  head: () => ({ meta: [
    { title: "Ranking do mês — Musardos Gestão" },
    { name: "description", content: "Pontuação das atividades concluídas no mês." },
    { property: "og:title", content: "Ranking do mês — Musardos Gestão" },
    { property: "og:description", content: "Pontuação das atividades concluídas no mês." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: RankingPage,
});

type Row = { user_id: string; points: number; tasks: number };

function RankingPage() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [rows, setRows] = useState<Row[] | null>(null);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    (async () => {
      const { data: tasks } = await supabase
        .from("tasks")
        .select("id,points,bonus_points,created_by")
        .gte("completed_at", month.toISOString())
        .lte("completed_at", endOfMonth(month).toISOString());
      const list = (tasks ?? []) as ScoredTask[];
      const byTask: Record<string, string[]> = {};
      for (let i = 0; i < list.length; i += 200) {
        const ids = list.slice(i, i + 200).map((t) => t.id);
        const { data: as } = await supabase.from("task_assignees").select("task_id,user_id").in("task_id", ids);
        for (const a of as ?? []) (byTask[a.task_id] ??= []).push(a.user_id);
      }
      const ranking = computeRanking(list, byTask);
      const uids = ranking.map((r) => r.user_id);
      const { data: profs } = uids.length
        ? await supabase.from("profiles").select("id,display_name,email,avatar_url").in("id", uids)
        : { data: [] };
      if (cancelled) return;
      setProfiles(Object.fromEntries((profs ?? []).map((p) => [p.id, p as Profile])));
      setRows(ranking);
    })();
    return () => { cancelled = true; };
  }, [month]);

  const max = rows?.[0]?.points || 1;
  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold flex items-center gap-2"><Trophy className="h-6 w-6 text-primary shrink-0" /> Ranking do mês</h1>
          <p className="text-sm text-muted-foreground">Pontos das atividades concluídas, com extras e descontos.</p>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Mês anterior"><ChevronLeft className="h-4 w-4" /></Button>
          <span className="w-36 text-center text-sm font-medium capitalize">{format(month, "MMMM yyyy", { locale: ptBR })}</span>
          <Button variant="outline" size="icon" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="Próximo mês"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      </div>
      {rows === null ? (
        <p className="text-sm text-muted-foreground">Carregando…</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma atividade concluída neste mês.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((r, i) => {
            const p = profiles[r.user_id];
            const name = p?.display_name || p?.email?.split("@")[0] || "Usuário";
            return (
              <li key={r.user_id} className="rounded-lg border bg-card p-3">
                <div className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-3">
                  <span className="text-lg font-bold text-center">{i < 3 ? ["🥇", "🥈", "🥉"][i] : i + 1}</span>
                  <div className="min-w-0">
                    <p className="font-medium truncate">{name}</p>
                    <p className="text-xs text-muted-foreground">{r.tasks} atividade{r.tasks === 1 ? "" : "s"}</p>
                  </div>
                  <span className="text-lg font-semibold">{r.points} pts</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${Math.max(0, (r.points / max) * 100)}%` }} />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
