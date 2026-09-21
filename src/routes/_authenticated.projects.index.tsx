import { createFileRoute } from "@tanstack/react-router";
import { ProjectsList } from "@/components/kanban/ProjectsList";

export const Route = createFileRoute("/_authenticated/projects/")({
  head: () => ({ meta: [
    { title: "Projetos — Musardos Gestão" },
    { name: "description", content: "Projetos e painéis Kanban da equipe Musardos." },
    { property: "og:title", content: "Projetos — Musardos Gestão" },
    { property: "og:description", content: "Projetos e painéis Kanban da equipe Musardos." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ProjectsList,
});
