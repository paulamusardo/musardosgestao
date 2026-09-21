import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/board")({
  head: () => ({ meta: [
    { title: "Projetos — Musardos Gestão" },
    { name: "description", content: "Acesse os painéis Kanban dos projetos." },
    { property: "og:title", content: "Projetos — Musardos Gestão" },
    { property: "og:description", content: "Acesse os painéis Kanban dos projetos." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <Navigate to="/projects" />,
});
