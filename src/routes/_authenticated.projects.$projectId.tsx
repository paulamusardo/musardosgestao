import { createFileRoute } from "@tanstack/react-router";
import { KanbanBoard } from "@/components/kanban/KanbanBoard";

export const Route = createFileRoute("/_authenticated/projects/$projectId")({
  head: () => ({
    meta: [
      { title: "Projeto — Musardos Gestão" },
      { name: "description", content: "Quadro Kanban do projeto na Musardos Gestão." },
      { property: "og:title", content: "Projeto — Musardos Gestão" },
      { property: "og:description", content: "Quadro Kanban do projeto na Musardos Gestão." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BoardPage,
});

function BoardPage() {
  const { projectId } = Route.useParams();
  return <KanbanBoard projectId={projectId} />;
}
