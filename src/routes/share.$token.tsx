import { createFileRoute } from "@tanstack/react-router";
import { PublicProjectBoard } from "@/components/kanban/PublicProjectBoard";
import { getPublicProjectBoard } from "@/lib/public-board.functions";

export const Route = createFileRoute("/share/$token")({
  loader: ({ params }) => getPublicProjectBoard({ data: { token: params.token } }),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData ? `${loaderData.project.name} — Musardos` : "Painel indisponível — Musardos" },
      { name: "description", content: "Visualização compartilhada de um painel de projeto da Musardos." },
      { property: "og:title", content: loaderData ? `${loaderData.project.name} — Musardos` : "Painel indisponível — Musardos" },
      { property: "og:description", content: "Visualização compartilhada de um painel de projeto da Musardos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  errorComponent: () => <Unavailable />,
  notFoundComponent: () => <Unavailable />,
  component: SharedBoardPage,
});

function SharedBoardPage() {
  const board = Route.useLoaderData();
  if (!board) return <Unavailable />;
  return <PublicProjectBoard board={board} />;
}

function Unavailable() {
  return <main className="flex min-h-screen items-center justify-center bg-background p-6"><div className="max-w-md text-center"><h1 className="text-2xl font-semibold">Painel indisponível</h1><p className="mt-2 text-sm text-muted-foreground">Este link não existe ou foi desativado pelo responsável do projeto.</p></div></main>;
}