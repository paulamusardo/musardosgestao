CREATE TABLE public.point_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  points integer NOT NULL DEFAULT 1,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.point_categories TO authenticated;
GRANT ALL ON public.point_categories TO service_role;
ALTER TABLE public.point_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Team reads categories" ON public.point_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users create categories" ON public.point_categories FOR INSERT TO authenticated WITH CHECK (created_by = (select auth.uid()));
CREATE POLICY "Creators update categories" ON public.point_categories FOR UPDATE TO authenticated USING (created_by = (select auth.uid())) WITH CHECK (created_by = (select auth.uid()));
CREATE POLICY "Creators delete categories" ON public.point_categories FOR DELETE TO authenticated USING (created_by = (select auth.uid()));

ALTER TABLE public.tasks
  ADD COLUMN points integer NOT NULL DEFAULT 0,
  ADD COLUMN category_id uuid REFERENCES public.point_categories(id) ON DELETE SET NULL,
  ADD COLUMN bonus_points integer NOT NULL DEFAULT 0,
  ADD COLUMN bonus_note text,
  ADD COLUMN completed_at timestamptz;
CREATE INDEX tasks_category_id_idx ON public.tasks(category_id);
CREATE INDEX tasks_completed_at_idx ON public.tasks(completed_at);

CREATE OR REPLACE FUNCTION public.set_task_completed_at()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE is_done boolean := false;
BEGIN
  IF NEW.column_id IS NOT NULL THEN
    SELECT kind = 'done' INTO is_done FROM public.project_columns WHERE id = NEW.column_id;
  ELSE
    is_done := NEW.status = 'done';
  END IF;
  IF COALESCE(is_done, false) THEN
    IF TG_OP = 'INSERT' OR NEW.completed_at IS NULL THEN NEW.completed_at := COALESCE(NEW.completed_at, now()); END IF;
  ELSE
    NEW.completed_at := NULL;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.bonus_points IS DISTINCT FROM OLD.bonus_points AND auth.uid() IS NOT NULL THEN
    IF NOT ((NEW.project_id IS NOT NULL AND public.is_project_owner(NEW.project_id, auth.uid()))
         OR (NEW.project_id IS NULL AND NEW.created_by = auth.uid())) THEN
      RAISE EXCEPTION 'Somente o dono do projeto pode ajustar pontos extras';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_task_completed_at() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER tasks_set_completed_at BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_task_completed_at();

UPDATE public.tasks t SET completed_at = t.updated_at
FROM public.project_columns c WHERE c.id = t.column_id AND c.kind = 'done';
UPDATE public.tasks SET completed_at = updated_at WHERE column_id IS NULL AND status = 'done';