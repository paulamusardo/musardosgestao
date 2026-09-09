CREATE POLICY "Project owners delete any comment"
ON public.comments FOR DELETE TO authenticated
USING (EXISTS (
  SELECT 1 FROM public.tasks t
  WHERE t.id = comments.task_id
    AND t.project_id IS NOT NULL
    AND public.is_project_owner(t.project_id, auth.uid())
));