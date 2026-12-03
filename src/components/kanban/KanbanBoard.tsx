import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragEndEvent,
  type DragStartEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { ArrowLeft, Plus, Users, Settings2, Filter, Calendar as CalIcon, UserCheck, CheckSquare, X, FileText, Share2 } from "lucide-react";
import { Column } from "./Column";
import { TaskCardView } from "./TaskCard";
import { PointsPicker } from "./PointsPicker";
import { TaskDialog } from "./TaskDialog";
import { MembersDialog } from "./MembersDialog";
import { ColumnsDialog } from "./ColumnsDialog";
import { RichTextEditor } from "./RichTextEditor";
import { ShareProjectDialog } from "./ShareProjectDialog";
import type { Project, ProjectColumn, Task, Profile, TaskTimeEntry } from "./types";

export function KanbanBoard({ projectId }: { projectId: string }) {
  const { user } = useAuth();
  const [project, setProject] = useState<Project | null>(null);
  const [columns, setColumns] = useState<ProjectColumn[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [assigneesByTask, setAssigneesByTask] = useState<Record<string, Profile[]>>({});
  const [openEntries, setOpenEntries] = useState<Record<string, TaskTimeEntry>>({});
  const [members, setMembers] = useState<Profile[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [openTask, setOpenTask] = useState<Task | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newColumnId, setNewColumnId] = useState<string>("");
  const [newDue, setNewDue] = useState<Date | undefined>(undefined);
  const [newScore, setNewScore] = useState<{ category_id: string | null; points: number }>({ category_id: null, points: 0 });
  const [newAssignees, setNewAssignees] = useState<string[]>([]);
  const [membersOpen, setMembersOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [assigneeFilter, setAssigneeFilter] = useState<"all" | "unassigned" | "assigned" | string>("all");
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [attCounts, setAttCounts] = useState<Record<string, number>>({});
  const [pinnedByTask, setPinnedByTask] = useState<Record<string, { name: string; mime: string | null; url: string | null }>>({});

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const exitSelection = () => { setSelectionMode(false); setSelectedIds(new Set()); };

  const bulkMarkContent = async () => {
    const ids = Array.from(selectedIds);
    if (!ids.length) return;
    const { error } = await supabase.from("tasks").update({ is_content: true }).in("id", ids);
    if (error) return toast.error(error.message);
    toast.success(`${ids.length} card(s) marcados como concluídos`);
    exitSelection();
    loadTasks();
  };


  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const sortedColumns = useMemo(() => [...columns].sort((a, b) => a.position - b.position), [columns]);

  const loadProject = async () => {
    const { data, error } = await supabase.from("projects").select("*").eq("id", projectId).maybeSingle();
    if (error) return toast.error(error.message);
    setProject((data as Project) ?? null);
  };

  const loadColumns = async () => {
    const { data, error } = await supabase
      .from("project_columns")
      .select("*")
      .eq("project_id", projectId)
      .order("position", { ascending: true });
    if (error) return toast.error(error.message);
    const list = (data ?? []) as ProjectColumn[];
    setColumns(list);
    if (!newColumnId && list.length) setNewColumnId(list[0].id);
  };

  const loadMembers = async () => {
    const { data: ms } = await supabase
      .from("project_members")
      .select("user_id, role")
      .eq("project_id", projectId);
    const list = (ms ?? []) as { user_id: string; role: "owner" | "member" }[];
    setIsOwner(list.some((m) => m.user_id === user?.id && m.role === "owner"));
    if (list.length) {
      const { data: ps } = await supabase
        .from("profiles")
        .select("id, display_name, email")
        .in("id", list.map((m) => m.user_id));
      setMembers((ps ?? []) as Profile[]);
    }
  };

  const loadTasks = async () => {
    const { data, error } = await supabase
      .from("tasks")
      .select("*")
      .eq("project_id", projectId)
      .order("position", { ascending: true });
    if (error) return toast.error(error.message);
    const list = (data ?? []) as unknown as Task[];
    setTasks(list);
    if (list.length) {
      const ids = list.map((t) => t.id);
      const [{ data: aData }, { data: eData }] = await Promise.all([
        supabase.from("task_assignees").select("task_id, user_id").in("task_id", ids),
        supabase.from("task_time_entries").select("*").in("task_id", ids).is("ended_at", null),
      ]);
      const assignees = (aData ?? []) as { task_id: string; user_id: string }[];
      const userIds = Array.from(new Set(assignees.map((a) => a.user_id)));
      let profMap: Record<string, Profile> = {};
      if (userIds.length) {
        const { data: ps } = await supabase.from("profiles").select("id, display_name, email").in("id", userIds);
        (ps ?? []).forEach((p) => { profMap[p.id] = p as Profile; });
      }
      const map: Record<string, Profile[]> = {};
      assignees.forEach((a) => {
        if (!map[a.task_id]) map[a.task_id] = [];
        if (profMap[a.user_id]) map[a.task_id].push(profMap[a.user_id]);
      });
      setAssigneesByTask(map);

      const entriesMap: Record<string, TaskTimeEntry> = {};
      ((eData ?? []) as TaskTimeEntry[]).forEach((e) => { entriesMap[e.task_id] = e; });
      setOpenEntries(entriesMap);

      await loadAttachments(ids);
    } else {
      setAssigneesByTask({});
      setOpenEntries({});
      setAttCounts({});
      setPinnedByTask({});
    }
  };

  // Single batched query for all attachments of the board (avoids one request per card).
  const loadAttachments = async (ids: string[]) => {
    if (!ids.length) { setAttCounts({}); setPinnedByTask({}); return; }
    const { data } = await supabase
      .from("task_attachments")
      .select("id, task_id, name, mime, path, pinned")
      .in("task_id", ids);
    const rows = (data ?? []) as { id: string; task_id: string; name: string; mime: string | null; path: string; pinned: boolean }[];
    const counts: Record<string, number> = {};
    const pinnedRows = rows.filter((r) => r.pinned);
    rows.forEach((r) => { counts[r.task_id] = (counts[r.task_id] ?? 0) + 1; });
    setAttCounts(counts);
    if (!pinnedRows.length) { setPinnedByTask({}); return; }
    const { data: signed } = await supabase.storage
      .from("task-attachments")
      .createSignedUrls(pinnedRows.map((r) => r.path), 3600);
    const map: Record<string, { name: string; mime: string | null; url: string | null }> = {};
    pinnedRows.forEach((r, i) => {
      map[r.task_id] = { name: r.name, mime: r.mime, url: signed?.[i]?.signedUrl ?? null };
    });
    setPinnedByTask(map);
  };

  useEffect(() => {
    loadProject();
    loadColumns();
    loadMembers();
    loadTasks();
    const ch = supabase
      .channel(`board-${projectId}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks", filter: `project_id=eq.${projectId}` }, () => loadTasks())
      .on("postgres_changes", { event: "*", schema: "public", table: "project_columns", filter: `project_id=eq.${projectId}` }, () => loadColumns())
      .on("postgres_changes", { event: "*", schema: "public", table: "project_members", filter: `project_id=eq.${projectId}` }, () => loadMembers())
      .on("postgres_changes", { event: "*", schema: "public", table: "task_assignees" }, () => loadTasks())
      .on("postgres_changes", { event: "*", schema: "public", table: "task_time_entries" }, () => loadTasks())
      .on("postgres_changes", { event: "*", schema: "public", table: "task_attachments" }, () => {
        setTasks((prev) => { void loadAttachments(prev.map((t) => t.id)); return prev; });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  const filteredTasks = useMemo(() => {
    if (assigneeFilter === "all") return tasks;
    return tasks.filter((t) => {
      const list = assigneesByTask[t.id] ?? [];
      if (assigneeFilter === "unassigned") return list.length === 0;
      if (assigneeFilter === "assigned") return list.length > 0;
      return list.some((p) => p.id === assigneeFilter);
    });
  }, [tasks, assigneesByTask, assigneeFilter]);

  const grouped = useMemo(() => {
    const g: Record<string, Task[]> = {};
    sortedColumns.forEach((c) => { g[c.id] = []; });
    for (const t of filteredTasks) {
      if (t.column_id && g[t.column_id]) g[t.column_id].push(t);
    }
    return g;
  }, [filteredTasks, sortedColumns]);

  const active = activeId ? tasks.find((t) => t.id === activeId) ?? null : null;

  const findContainer = (id: string): string | null => {
    if (id.startsWith("col:")) return id.slice(4);
    const t = tasks.find((x) => x.id === id);
    return t?.column_id ?? null;
  };

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));

  const onDragOver = (e: DragOverEvent) => {
    const { active, over } = e;
    if (!over) return;
    const from = findContainer(String(active.id));
    const to = findContainer(String(over.id));
    if (!from || !to || from === to) return;
    setTasks((prev) => prev.map((t) => (t.id === active.id ? { ...t, column_id: to } : t)));
  };

  const onDragEnd = async (e: DragEndEvent) => {
    const { active, over } = e;
    setActiveId(null);
    if (!over) return;
    const activeIdStr = String(active.id);
    const overIdStr = String(over.id);
    const targetCol = findContainer(overIdStr);
    if (!targetCol) return;

    const colItems = tasks.filter((t) => t.column_id === targetCol).map((t) => t.id);
    const oldIndex = colItems.indexOf(activeIdStr);
    const newIndex = overIdStr.startsWith("col:")
      ? colItems.length - 1
      : colItems.indexOf(overIdStr);
    let nextOrder = colItems;
    if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
      nextOrder = arrayMove(colItems, oldIndex, newIndex);
    }

    const updated = tasks.map((t) => {
      if (t.column_id !== targetCol) return t;
      const idx = nextOrder.indexOf(t.id);
      return { ...t, position: idx };
    });
    setTasks(updated);

    const updates = updated
      .filter((t) => t.column_id === targetCol)
      .map((t) =>
        supabase.from("tasks").update({ column_id: t.column_id, position: t.position }).eq("id", t.id)
      );
    const results = await Promise.all(updates);
    const err = results.find((r) => r.error);
    if (err?.error) toast.error(err.error.message);
  };

  const createTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newTitle.trim() || !newColumnId) return;
    const colTasks = grouped[newColumnId] ?? [];
    const pos = (colTasks.at(-1)?.position ?? -1) + 1;
    const { data: created, error } = await supabase.from("tasks").insert({
      title: newTitle.trim(),
      description: newDesc,
      column_id: newColumnId,
      position: pos,
      created_by: user.id,
      project_id: projectId,
      due_date: newDue ? newDue.toISOString() : null,
      points: newScore.points,
      category_id: newScore.category_id,
    }).select().single();
    if (error) return toast.error(error.message);
    if (created && newAssignees.length) {
      const rows = newAssignees.map((uid) => ({ task_id: (created as { id: string }).id, user_id: uid }));
      const { error: aErr } = await supabase.from("task_assignees").insert(rows);
      if (aErr) toast.error(aErr.message);
    }
    setNewTitle(""); setNewDesc(""); setNewDue(undefined); setNewScore({ category_id: null, points: 0 }); setNewAssignees([]); setNewOpen(false);
    toast.success("Tarefa criada");
  };

  return (
    <div className="flex flex-col h-[calc(100vh-3rem)] bg-background">
      <header className="border-b bg-card/60 backdrop-blur sticky top-0 z-10">

        <div className="px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/projects" className="text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex items-center gap-2 font-semibold min-w-0">
              <span className="h-3 w-3 rounded-full shrink-0" style={{ background: project?.color ?? "var(--primary)" }} />
              <span className="truncate">{project?.name ?? "Projeto"}</span>
              {project?.client && (
                <span className="text-xs font-normal text-muted-foreground truncate">· {project.client}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isOwner && (
              <Button size="sm" variant="outline" onClick={() => setShareOpen(true)}>
                <Share2 className="h-4 w-4 mr-1" /> Compartilhar
              </Button>
            )}
            <Button
              size="sm"
              variant={selectionMode ? "default" : "outline"}
              onClick={() => (selectionMode ? exitSelection() : setSelectionMode(true))}
            >
              <CheckSquare className="h-4 w-4 mr-1" /> {selectionMode ? "Sair da seleção" : "Selecionar"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMembersOpen(true)}>
              <Users className="h-4 w-4 mr-1" /> Membros
            </Button>
            <Button size="sm" variant="outline" onClick={() => setColumnsOpen(true)}>
              <Settings2 className="h-4 w-4 mr-1" /> Colunas
            </Button>

            <Dialog open={newOpen} onOpenChange={setNewOpen}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Nova tarefa</Button>
              </DialogTrigger>
              <DialogContent className="max-h-[90vh] overflow-y-auto">
                <DialogHeader><DialogTitle>Nova tarefa</DialogTitle></DialogHeader>
                <form onSubmit={createTask} className="space-y-3">
                  <div>
                    <Label htmlFor="t">Título</Label>
                    <Input id="t" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
                  </div>
                  <div>
                    <Label>Descrição</Label>
                    <RichTextEditor value={newDesc} onChange={setNewDesc} />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <Label>Coluna</Label>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {sortedColumns.map((c) => (
                          <button
                            type="button"
                            key={c.id}
                            onClick={() => setNewColumnId(c.id)}
                            className={`text-xs px-3 py-1 rounded-full border transition ${
                              newColumnId === c.id ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <PointsPicker
                      categoryId={newScore.category_id}
                      points={newScore.points}
                      onChange={setNewScore}
                    />
                    <div>
                      <Label>Prazo</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button type="button" variant="outline" className="w-full justify-start font-normal mt-1">
                            <CalIcon className="h-4 w-4 mr-2" />
                            {newDue ? format(newDue, "PPP", { locale: ptBR }) : "Definir prazo"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            mode="single"
                            selected={newDue}
                            onSelect={setNewDue}
                            initialFocus
                            className={cn("p-3 pointer-events-auto")}
                          />
                          {newDue && (
                            <div className="p-2 border-t">
                              <Button type="button" variant="ghost" size="sm" className="w-full" onClick={() => setNewDue(undefined)}>
                                Remover prazo
                              </Button>
                            </div>
                          )}
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                  <div>
                    <Label>Responsáveis</Label>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {members.length === 0 && (
                        <p className="text-xs text-muted-foreground">Adicione membros ao projeto para atribuir.</p>
                      )}
                      {members.map((m) => {
                        const has = newAssignees.includes(m.id);
                        const name = m.display_name || m.email || "?";
                        return (
                          <button
                            type="button"
                            key={m.id}
                            onClick={() =>
                              setNewAssignees((prev) =>
                                prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id]
                              )
                            }
                            className={cn(
                              "flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs transition",
                              has ? "bg-primary text-primary-foreground border-primary" : "bg-muted text-muted-foreground hover:bg-accent"
                            )}
                          >
                            {has && <UserCheck className="h-3 w-3" />}
                            {name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="ghost" onClick={() => setNewOpen(false)}>Cancelar</Button>
                    <Button type="submit">Criar</Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      <div className="px-6 py-2 border-b bg-card/40 flex items-center gap-2 flex-wrap text-xs">
        <Filter className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-muted-foreground mr-1">Responsável:</span>
        {[
          { v: "all", label: "Todas" },
          { v: "unassigned", label: "Sem responsável" },
          { v: "assigned", label: "Com responsável" },
        ].map((opt) => (
          <button
            key={opt.v}
            onClick={() => setAssigneeFilter(opt.v)}
            className={`px-2.5 py-1 rounded-full border transition ${
              assigneeFilter === opt.v
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            {opt.label}
          </button>
        ))}
        {members.length > 0 && <span className="text-muted-foreground/60 mx-1">·</span>}
        {members.map((m) => {
          const name = m.display_name || m.email || "?";
          const active = assigneeFilter === m.id;
          return (
            <button
              key={m.id}
              onClick={() => setAssigneeFilter(active ? "all" : m.id)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border transition ${
                active ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground hover:text-foreground"
              }`}
              title={name}
            >
              <span className={`h-4 w-4 rounded-full text-[9px] font-semibold flex items-center justify-center ${active ? "bg-primary-foreground/20" : "bg-primary/15 text-primary"}`}>
                {name.slice(0, 2).toUpperCase()}
              </span>
              <span className="truncate max-w-[8rem]">{name}</span>
            </button>
          );
        })}
      </div>

      <main className="flex-1 overflow-x-auto board-scroll">

        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd}>
          <div className="flex gap-4 p-3 sm:p-6 w-full h-[calc(100vh-3.5rem)]">
            {sortedColumns.map((col) => {
              const items = grouped[col.id] ?? [];
              const isDoneCol = col.position === Math.max(...sortedColumns.map((c) => c.position));
              return (
                <Column key={col.id} column={col} count={items.length}>
                  <SortableContext items={items.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                    {items.map((t) => (
                      <TaskCardView
                        key={t.id}
                        task={t}
                        assignees={assigneesByTask[t.id]}
                        openEntry={openEntries[t.id] ?? null}
                        isDone={isDoneCol}
                        attachmentCount={attCounts[t.id] ?? 0}
                        pinned={pinnedByTask[t.id]}
                        onOpen={() => setOpenTask(t)}
                        selectionMode={selectionMode}
                        selected={selectedIds.has(t.id)}
                        onToggleSelect={() => toggleSelect(t.id)}
                      />
                    ))}


                  </SortableContext>
                </Column>
              );
            })}
          </div>
          <DragOverlay>{active ? <TaskCardView task={active} assignees={assigneesByTask[active.id]} openEntry={openEntries[active.id] ?? null} dragging /> : null}</DragOverlay>
        </DndContext>
      </main>

      {openTask && (
        <TaskDialog
          task={openTask}
          columns={sortedColumns}
          members={members}
          assignees={assigneesByTask[openTask.id] ?? []}
          openEntry={openEntries[openTask.id] ?? null}
          onClose={() => setOpenTask(null)}
          onChange={(t) => setOpenTask(t)}
          onDeleted={() => { setOpenTask(null); loadTasks(); }}
        />
      )}

      {membersOpen && (
        <MembersDialog projectId={projectId} isOwner={isOwner} open onClose={() => setMembersOpen(false)} />
      )}
      {columnsOpen && (
        <ColumnsDialog projectId={projectId} columns={columns} tasks={tasks} isOwner={isOwner} open onClose={() => setColumnsOpen(false)} />
      )}
      {shareOpen && (
        <ShareProjectDialog projectId={projectId} open onClose={() => setShareOpen(false)} />
      )}

      {selectionMode && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 rounded-full border bg-card shadow-lg px-4 py-2 flex items-center gap-3">
          <span className="text-sm">
            <strong>{selectedIds.size}</strong> selecionado(s)
          </span>
          <Button size="sm" onClick={bulkMarkContent} disabled={selectedIds.size === 0}>
            <FileText className="h-4 w-4 mr-1" /> Marcar como concluído
          </Button>
          <Button size="sm" variant="ghost" onClick={exitSelection}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );

}
