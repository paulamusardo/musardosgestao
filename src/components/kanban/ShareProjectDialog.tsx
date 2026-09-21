import { useEffect, useState } from "react";
import { Copy, Link2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type Share = { id: string; token: string; active: boolean };

export function ShareProjectDialog({ projectId, open, onClose }: { projectId: string; open: boolean; onClose: () => void }) {
  const { user } = useAuth();
  const [share, setShare] = useState<Share | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    void supabase
      .from("project_public_shares")
      .select("id, token, active")
      .eq("project_id", projectId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) toast.error(error.message);
        setShare((data as Share | null) ?? null);
      });
  }, [open, projectId]);

  const link = share ? `${window.location.origin}/share/${share.token}` : "";

  const enable = async () => {
    if (!user || busy) return;
    setBusy(true);
    const nextToken = crypto.randomUUID();
    const query = share
      ? supabase.from("project_public_shares").update({ active: true, token: nextToken }).eq("id", share.id).select("id, token, active").single()
      : supabase.from("project_public_shares").insert({ project_id: projectId, created_by: user.id, token: nextToken }).select("id, token, active").single();
    const { data, error } = await query;
    setBusy(false);
    if (error) return toast.error(error.message);
    setShare(data as Share);
    toast.success(share ? "Novo link criado" : "Compartilhamento ativado");
  };

  const disable = async () => {
    if (!share || busy) return;
    setBusy(true);
    const { error } = await supabase.from("project_public_shares").update({ active: false }).eq("id", share.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    setShare({ ...share, active: false });
    toast.success("Link desativado");
  };

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    toast.success("Link copiado");
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Compartilhar painel</DialogTitle>
          <DialogDescription>
            Qualquer pessoa com o link poderá visualizar este projeto, seus cards e detalhes, sem fazer login.
          </DialogDescription>
        </DialogHeader>

        {share?.active ? (
          <div className="space-y-4">
            <div className="flex gap-2">
              <Input value={link} readOnly aria-label="Link público do projeto" />
              <Button size="icon" onClick={copy} title="Copiar link"><Copy className="h-4 w-4" /></Button>
            </div>
            <div className="flex flex-wrap justify-between gap-2">
              <Button variant="destructive" onClick={disable} disabled={busy}>Desativar link</Button>
              <Button variant="outline" onClick={enable} disabled={busy}>
                <RefreshCw className="mr-2 h-4 w-4" /> Criar novo link
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-md border bg-muted/40 p-4 text-sm text-muted-foreground">
              {share ? "O link anterior está desativado." : "Este projeto ainda não possui um link público."}
            </div>
            <Button className="w-full" onClick={enable} disabled={busy}>
              <Link2 className="mr-2 h-4 w-4" /> {busy ? "Ativando…" : "Ativar link público"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}