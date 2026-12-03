DROP POLICY "Team reads categories" ON public.point_categories;
CREATE POLICY "Creator and teammates read categories" ON public.point_categories FOR SELECT TO authenticated
USING (created_by = (select auth.uid()) OR public.shares_project_with(created_by, (select auth.uid())));
CREATE INDEX IF NOT EXISTS point_categories_created_by_idx ON public.point_categories(created_by);