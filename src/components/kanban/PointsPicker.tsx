import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Settings2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";

export type PointCategory = { id: string; name: string; points: number; created_by: string };

export function usePointCategories() {
  const [cats, setCats] = useState<PointCategory[]>([]);
  const load = async () => {
    const { data } = await supabase.from("point_categories").select("id,name,points,created_by").order("name");
    setCats((data ?? []) as PointCategory[]);
  };
  useEffect(() => { load(); }, []);
  return { cats, reload: load };
}

/** Category + points selector. Picking a category fills in its default points. */
export function PointsPicker({
  categoryId,
  points,
  onChange,
}: {
  categoryId: string | null;
  points: number;
  onChange: (v: { category_id: string | null; points: number }) => void;
}) {
  const { user } = useAuth();
  const { cats, reload } = usePointCategories();
  const [name, setName] = useState("");
  const [catPts, setCatPts] = useState("3");
  const [pts, setPts] = useState(String(points));
  useEffect(() => setPts(String(points)), [points]);

  const addCat = async () => {
    if (!user || !name.trim()) return;
    const { error } = await supabase.from("point_categories").insert({ name: name.trim(), points: Number(catPts) || 0, created_by: user.id });
    if (error) return toast.error(error.message);
    setName(""); reload();
  };
  const delCat = async (id: string) => {
    const { error } = await supabase.from("point_categories").delete().eq("id", id);
    if (error) return toast.error(error.message);
    reload();
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-2 items-end">
      <div className="min-w-0">
        <Label className="flex items-center justify-between">
          Categoria
          <Popover>
            <PopoverTrigger asChild>
              <button type="button" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
                <Settings2 className="h-3 w-3" /> Gerenciar
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-72 space-y-2">
              <p className="text-sm font-medium">Categorias de conteúdo</p>
              <div className="max-h-48 overflow-y-auto space-y-1">
                {cats.map((c) => (
                  <div key={c.id} className="flex items-center justify-between text-sm">
                    <span className="truncate">{c.name} · {c.points} pts</span>
                    {c.created_by === user?.id && (
                      <Button type="button" size="icon" variant="ghost" className="h-6 w-6" onClick={() => delCat(c.id)} aria-label="Excluir categoria">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                ))}
                {!cats.length && <p className="text-xs text-muted-foreground">Nenhuma categoria ainda.</p>}
              </div>
              <div className="flex gap-1">
                <Input placeholder="Ex.: Reels" value={name} onChange={(e) => setName(e.target.value)} className="h-8" />
                <Input type="number" value={catPts} onChange={(e) => setCatPts(e.target.value)} className="h-8 w-16" aria-label="Pontos da categoria" />
                <Button type="button" size="sm" onClick={addCat}>Criar</Button>
              </div>
            </PopoverContent>
          </Popover>
        </Label>
        <Select
          value={categoryId ?? "none"}
          onValueChange={(v) => {
            if (v === "none") return onChange({ category_id: null, points });
            const c = cats.find((x) => x.id === v);
            onChange({ category_id: v, points: c?.points ?? points });
          }}
        >
          <SelectTrigger className="mt-1"><SelectValue placeholder="Sem categoria" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Sem categoria</SelectItem>
            {cats.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} ({c.points} pts)</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="task-points">Pontos</Label>
        <Input
          id="task-points"
          type="number"
          className="mt-1"
          value={pts}
          onChange={(e) => setPts(e.target.value)}
          onBlur={() => { const n = Number(pts) || 0; if (n !== points) onChange({ category_id: categoryId, points: n }); }}
        />
      </div>
    </div>
  );
}
