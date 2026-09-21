import { useMemo, useState } from "react";
import { Calendar, Clock3, FileText, MessageSquare, Paperclip, RefreshCw, UserRound } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { MusardosLogo } from "@/components/brand/MusardosLogo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RichTextView, stripHtml } from "./RichTextEditor";
import { formatDuration } from "./types";
import type { Json } from "@/integrations/supabase/types";
import type { PublicActivity, PublicBoard, PublicTask } from "@/lib/public-board.functions";

function metadataObject(value: Json): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function activityText(activity: PublicActivity) {
  const metadata = metadataObject(activity.metadata);
  switch (activity.action) {
    case "created": return "criou esta tarefa";
    case "moved": return `moveu de “${String(metadata.from_label ?? "?")}” para “${String(metadata.to_label ?? "?")}”`;
    case "renamed": return `renomeou para “${String(metadata.to ?? "") }”`;
    case "due_date_changed": return metadata.to ? "alterou o prazo" : "removeu o prazo";
    case "assignee_added": return "adicionou um responsável";
    case "assignee_removed": return "removeu um responsável";
    case "commented": return "comentou";
    case "attached": return `anexou “${String(metadata.name ?? "arquivo")}”`;
    default: return activity.action;
  }
}

function Attachment({ name, mime, url }: { name: string; mime: string | null; url: string | null }) {
  const media = mime?.startsWith("image/") || mime?.startsWith("video/");
  return (
    <a href={url ?? undefined} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-md border bg-muted/30 hover:border-primary/40">
      {mime?.startsWith("image/") && url ? <img src={url} alt={name} className="h-32 w-full object-cover" /> : null}
      {mime?.startsWith("video/") && url ? <video src={url} controls className="h-32 w-full object-contain" /> : null}
      <div className="flex items-center gap-2 p-2 text-xs text-muted-foreground">
        {media ? <Paperclip className="h-3.5 w-3.5" /> : <FileText className="h-3.5 w-3.5" />}
        <span className="truncate">{name}</span>
      </div>
    </a>
  );
}

function TaskDetails({ task, onClose }: { task: PublicTask; onClose: () => void }) {
  const directAttachments = task.attachments.filter((attachment) => !attachment.comment_id);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{task.title}</DialogTitle>
          <DialogDescription>Visualização somente leitura</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          {task.due_date && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><Calendar className="h-3.5 w-3.5" /> {format(new Date(task.due_date), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}</span>}
          {task.total_seconds > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1"><Clock3 className="h-3.5 w-3.5" /> {formatDuration(task.total_seconds)}</span>}
        </div>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Responsáveis</h3>
          <div className="flex flex-wrap gap-2">
            {task.assignees.length ? task.assignees.map((person) => (
              <span key={person.id} className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-2.5 py-1 text-xs">
                <UserRound className="h-3.5 w-3.5 text-primary" /> {person.display_name || "Usuário"}
              </span>
            )) : <span className="text-sm text-muted-foreground">Sem responsável</span>}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Descrição</h3>
          {task.description ? <RichTextView html={task.description} /> : <p className="text-sm text-muted-foreground">Sem descrição.</p>}
        </section>

        {directAttachments.length > 0 && <section>
          <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Arquivos</h3>
          <div className="grid gap-2 sm:grid-cols-2">{directAttachments.map((attachment) => <Attachment key={attachment.id} {...attachment} />)}</div>
        </section>}

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Comentários ({task.comments.length})</h3>
          <div className="space-y-3">
            {task.comments.length === 0 && <p className="text-sm text-muted-foreground">Nenhum comentário.</p>}
            {task.comments.map((comment) => {
              const attachments = task.attachments.filter((attachment) => attachment.comment_id === comment.id);
              return <div key={comment.id} className="rounded-md border p-3">
                <div className="mb-1 flex items-center gap-2 text-xs"><MessageSquare className="h-3.5 w-3.5 text-primary" /><strong>{comment.author?.display_name || "Usuário"}</strong><span className="text-muted-foreground">{format(new Date(comment.created_at), "dd MMM yyyy 'às' HH:mm", { locale: ptBR })}</span></div>
                <p className="whitespace-pre-wrap text-sm">{comment.content}</p>
                {attachments.length > 0 && <div className="mt-2 grid gap-2 sm:grid-cols-2">{attachments.map((attachment) => <Attachment key={attachment.id} {...attachment} />)}</div>}
              </div>;
            })}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Histórico</h3>
          <div className="space-y-2">
            {task.activities.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma atividade.</p>}
            {task.activities.map((activity) => <div key={activity.id} className="text-xs"><strong>{activity.actor?.display_name || "Sistema"}</strong> <span className="text-muted-foreground">{activityText(activity)} · {format(new Date(activity.created_at), "dd MMM yyyy 'às' HH:mm", { locale: ptBR })}</span></div>)}
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}

export function PublicProjectBoard({ board }: { board: PublicBoard }) {
  const [openTask, setOpenTask] = useState<PublicTask | null>(null);
  const columns = useMemo(() => [...board.columns].sort((a, b) => a.position - b.position), [board.columns]);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b bg-card/90 backdrop-blur">
        <div className="flex min-h-16 items-center gap-4 px-4 sm:px-6">
          <MusardosLogo size={34} withWordmark />
          <div className="h-7 w-px bg-border" />
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-semibold">{board.project.name}</h1>
            <p className="truncate text-xs text-muted-foreground">{board.project.client || "Painel compartilhado"}</p>
          </div>
          <span className="hidden rounded-full border bg-muted/50 px-3 py-1 text-xs text-muted-foreground sm:inline">Somente leitura</span>
          <Button size="icon" variant="ghost" onClick={() => window.location.reload()} title="Atualizar painel"><RefreshCw className="h-4 w-4" /></Button>
        </div>
      </header>

      <main className="overflow-x-auto p-3 sm:p-6">
        <div className="flex min-h-[calc(100vh-7rem)] gap-4">
          {columns.map((column) => {
            const tasks = board.tasks.filter((task) => task.column_id === column.id).sort((a, b) => a.position - b.position);
            return <section key={column.id} className="w-[290px] shrink-0 rounded-md bg-muted/40 p-2">
              <div className="mb-2 flex items-center gap-2 px-1 py-1">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: column.color }} />
                <h2 className="text-sm font-semibold">{column.label}</h2>
                <span className="ml-auto text-xs text-muted-foreground">{tasks.length}</span>
              </div>
              <div className="space-y-2">
                {tasks.map((task) => {
                  const pinned = task.attachments.find((attachment) => attachment.pinned);
                  return <button key={task.id} onClick={() => setOpenTask(task)} className="block w-full overflow-hidden rounded-md border bg-card text-left shadow-sm transition hover:border-primary/40 hover:shadow-md">
                    {pinned?.mime?.startsWith("image/") && pinned.url ? <img src={pinned.url} alt={pinned.name} className="h-28 w-full object-cover" /> : null}
                    <div className="p-3">
                      <h3 className="text-sm font-medium leading-snug">{task.title}</h3>
                      {task.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{stripHtml(task.description)}</p>}
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        {task.due_date && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5"><Calendar className="h-3 w-3" />{format(new Date(task.due_date), "dd MMM", { locale: ptBR })}</span>}
                        {task.attachments.length > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5"><Paperclip className="h-3 w-3" />{task.attachments.length}</span>}
                        {task.comments.length > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5"><MessageSquare className="h-3 w-3" />{task.comments.length}</span>}
                        <div className="ml-auto flex -space-x-1">{task.assignees.slice(0, 3).map((person) => <span key={person.id} title={person.display_name || "Usuário"} className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-primary/15 text-[9px] font-semibold text-primary">{(person.display_name || "U").slice(0, 2).toUpperCase()}</span>)}</div>
                      </div>
                    </div>
                  </button>;
                })}
              </div>
            </section>;
          })}
        </div>
      </main>
      {openTask && <TaskDetails task={openTask} onClose={() => setOpenTask(null)} />}
    </div>
  );
}