import { useEffect, useRef, useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Calendar, Timer, Check } from "lucide-react";
import { format, isPast, isToday } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Paperclip, AlertTriangle, FileText } from "lucide-react";
import type { Task, Profile, TaskTimeEntry } from "./types";
import { formatDuration } from "./types";
import { stripHtml } from "./RichTextEditor";

export type PinnedPreview = { name: string; mime: string | null; url: string | null };

export function TaskCardView({
  task,
  assignees,
  openEntry,
  isDone,
  attachmentCount = 0,
  pinned,
  onOpen,
  dragging,
  selectionMode,
  selected,
  onToggleSelect,
}: {
  task: Task;
  assignees?: Profile[];
  openEntry?: TaskTimeEntry | null;
  isDone?: boolean;
  attachmentCount?: number;
  pinned?: PinnedPreview;
  onOpen?: () => void;
  dragging?: boolean;
  selectionMode?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: selectionMode,
  });
  const style = { transform: CSS.Translate.toString(transform), transition };

  const due = task.due_date ? new Date(task.due_date) : null;
  const overdue = due && isPast(due) && !isToday(due) && !isDone;

  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!openEntry) return;
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [openEntry?.id]);

  const runningSeconds = openEntry
    ? Math.floor((Date.now() - new Date(openEntry.started_at).getTime()) / 1000)
    : 0;
  const liveSeconds = task.total_seconds + runningSeconds;
  const longRunning = runningSeconds > 4 * 3600;

  // Track recent drag so the synthetic click after pointer release does not open the dialog.
  const justDragged = useRef(false);
  useEffect(() => {
    if (isDragging) justDragged.current = true;
  }, [isDragging]);

  const dragProps = selectionMode ? {} : { ...attributes, ...listeners };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...dragProps}
      onClick={(e) => {
        if (selectionMode) {
          e.stopPropagation();
          onToggleSelect?.();
          return;
        }
        if (justDragged.current) {
          justDragged.current = false;
          return;
        }
        if (isDragging) return;
        e.stopPropagation();
        onOpen?.();
      }}
      className={`group relative ${selectionMode ? "cursor-pointer" : "cursor-grab active:cursor-grabbing"} select-none rounded-lg border bg-card p-3 shadow-sm hover:shadow-md hover:border-primary/40 transition overflow-hidden ${
        isDragging || dragging ? "opacity-60 ring-2 ring-primary" : ""
      } ${selected ? "ring-2 ring-primary border-primary" : ""}`}
    >
      {selectionMode && (
        <div
          className={`absolute top-2 right-2 h-5 w-5 rounded-full border-2 flex items-center justify-center ${
            selected ? "bg-primary border-primary text-primary-foreground" : "bg-background border-muted-foreground/40"
          }`}
        >
          {selected && <Check className="h-3 w-3" />}
        </div>
      )}

      {pinned && (
        <div className="mb-2 -mx-3 -mt-3 border-b bg-muted/40">
          {pinned.mime?.startsWith("image/") && pinned.url ? (
            <img src={pinned.url} alt={pinned.name} className="w-full h-28 object-cover" />
          ) : pinned.mime?.startsWith("video/") && pinned.url ? (
            <video src={pinned.url} muted className="w-full h-28 bg-black object-contain pointer-events-none" />
          ) : (
            <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
              <FileText className="h-4 w-4 shrink-0" />
              <span className="truncate">{pinned.name}</span>
            </div>
          )}
        </div>
      )}
      <div className="text-sm font-medium leading-snug">{task.title}</div>
      {task.description && stripHtml(task.description) && (
        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">{stripHtml(task.description)}</p>
      )}

      <div className="mt-2 flex items-center gap-1.5 flex-wrap">
        {due && (
          <div className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full ${
            overdue ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"
          }`}>
            <Calendar className="h-3 w-3" />
            {format(due, "dd MMM", { locale: ptBR })}
          </div>
        )}
        {liveSeconds > 0 && (
          <div className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full ${
            openEntry ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
          }`}>
            <Timer className={`h-3 w-3 ${openEntry ? "animate-pulse" : ""}`} />
            {formatDuration(liveSeconds)}
          </div>
        )}
        {longRunning && (
          <div
            className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400"
            title="Cronômetro rodando há mais de 4 horas — lembre de pausar ou concluir a tarefa"
          >
            <AlertTriangle className="h-3 w-3" /> cronômetro esquecido?
          </div>
        )}
        {attachmentCount > 0 && (
          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
            <Paperclip className="h-3 w-3" /> {attachmentCount}
          </span>
        )}
        <div className="ml-auto flex -space-x-1.5">
          {(assignees ?? []).slice(0, 3).map((p) => {
            const name = p.display_name || p.email || "?";
            return (
              <div
                key={p.id}
                title={name}
                className="h-6 w-6 rounded-full bg-primary/15 text-primary text-[10px] font-semibold flex items-center justify-center border-2 border-card"
              >
                {name.slice(0, 2).toUpperCase()}
              </div>
            );
          })}
          {(assignees?.length ?? 0) > 3 && (
            <div className="h-6 w-6 rounded-full bg-muted text-muted-foreground text-[10px] font-semibold flex items-center justify-center border-2 border-card">
              +{(assignees?.length ?? 0) - 3}
            </div>
          )}
        </div>
      </div>
      {tick < 0 && null}
    </div>
  );
}
