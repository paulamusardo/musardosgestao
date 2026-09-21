import { createFileRoute, Navigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Musardos Gestão" },
    { name: "description", content: "Gestão de projetos, tarefas e entregas da Musardos." },
    { property: "og:title", content: "Musardos Gestão" },
    { property: "og:description", content: "Gestão de projetos, tarefas e entregas da Musardos." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Index,
});

function Index() {
  const { loading, user } = useAuth();
  if (loading) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Carregando…</div>;
  return <Navigate to={user ? "/me" : "/login"} />;
}
