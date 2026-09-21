import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";

export type PublicProfile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
};

export type PublicAttachment = {
  id: string;
  comment_id: string | null;
  name: string;
  mime: string | null;
  size: number | null;
  pinned: boolean;
  created_at: string;
  url: string | null;
};

export type PublicComment = {
  id: string;
  content: string;
  created_at: string;
  author: PublicProfile | null;
};

export type PublicActivity = {
  id: string;
  action: string;
  metadata: Json;
  created_at: string;
  actor: PublicProfile | null;
};

export type PublicTask = {
  id: string;
  title: string;
  description: string | null;
  column_id: string | null;
  due_date: string | null;
  position: number;
  total_seconds: number;
  is_content: boolean;
  assignees: PublicProfile[];
  comments: PublicComment[];
  activities: PublicActivity[];
  attachments: PublicAttachment[];
};

export type PublicBoard = {
  project: { id: string; name: string; client: string | null; color: string };
  columns: Array<{ id: string; label: string; position: number; color: string }>;
  tasks: PublicTask[];
};

type RawAttachment = Omit<PublicAttachment, "url"> & { path: string };
type RawTask = Omit<PublicTask, "attachments"> & { attachments: RawAttachment[] };
type RawBoard = Omit<PublicBoard, "tasks"> & { tasks: RawTask[] };

export const getPublicProjectBoard = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ token: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: boardData, error } = await supabaseAdmin.rpc("get_public_project_board", {
      _token: data.token,
    });
    if (error) throw new Error("Não foi possível abrir este painel compartilhado.");
    if (!boardData) return null;

    const board = boardData as unknown as RawBoard;
    const attachments = board.tasks.flatMap((task) => task.attachments ?? []);
    const urlByPath = new Map<string, string>();
    if (attachments.length) {
      const { data: signed } = await supabaseAdmin.storage
        .from("task-attachments")
        .createSignedUrls(attachments.map((attachment) => attachment.path), 3600);
      attachments.forEach((attachment, index) => {
        const url = signed?.[index]?.signedUrl;
        if (url) urlByPath.set(attachment.path, url);
      });
    }

    return {
      ...board,
      tasks: board.tasks.map((task) => ({
        ...task,
        attachments: (task.attachments ?? []).map(({ path, ...attachment }) => ({
          ...attachment,
          url: urlByPath.get(path) ?? null,
        })),
      })),
    } satisfies PublicBoard;
  });