CREATE TABLE public.project_public_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL UNIQUE REFERENCES public.projects(id) ON DELETE CASCADE,
  token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL REFERENCES auth.users(id),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_public_shares TO authenticated;
GRANT ALL ON public.project_public_shares TO service_role;

ALTER TABLE public.project_public_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Project owners view public shares"
ON public.project_public_shares FOR SELECT TO authenticated
USING (public.is_project_owner(project_id, auth.uid()));

CREATE POLICY "Project owners create public shares"
ON public.project_public_shares FOR INSERT TO authenticated
WITH CHECK (
  created_by = auth.uid()
  AND public.is_project_owner(project_id, auth.uid())
);

CREATE POLICY "Project owners update public shares"
ON public.project_public_shares FOR UPDATE TO authenticated
USING (public.is_project_owner(project_id, auth.uid()))
WITH CHECK (public.is_project_owner(project_id, auth.uid()));

CREATE POLICY "Project owners delete public shares"
ON public.project_public_shares FOR DELETE TO authenticated
USING (public.is_project_owner(project_id, auth.uid()));

CREATE TRIGGER touch_project_public_shares_updated_at
BEFORE UPDATE ON public.project_public_shares
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.get_public_project_board(_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, storage, pg_temp
AS $$
DECLARE
  _project_id uuid;
  _result jsonb;
BEGIN
  SELECT project_id INTO _project_id
  FROM public.project_public_shares
  WHERE token = _token AND active = true;

  IF _project_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'project', jsonb_build_object(
      'id', p.id,
      'name', p.name,
      'client', p.client,
      'color', p.color
    ),
    'columns', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', c.id,
        'project_id', c.project_id,
        'label', c.label,
        'position', c.position,
        'color', c.color,
        'is_in_progress', c.is_in_progress,
        'kind', c.kind
      ) ORDER BY c.position)
      FROM public.project_columns c
      WHERE c.project_id = _project_id
    ), '[]'::jsonb),
    'tasks', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', t.id,
        'title', t.title,
        'description', t.description,
        'status', t.status,
        'column_id', t.column_id,
        'due_date', t.due_date,
        'position', t.position,
        'project_id', t.project_id,
        'created_at', t.created_at,
        'updated_at', t.updated_at,
        'total_seconds', t.total_seconds,
        'is_content', t.is_content,
        'assignees', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', pr.id,
            'display_name', pr.display_name,
            'avatar_url', pr.avatar_url
          ) ORDER BY COALESCE(pr.display_name, ''))
          FROM public.task_assignees ta
          JOIN public.profiles pr ON pr.id = ta.user_id
          WHERE ta.task_id = t.id
        ), '[]'::jsonb),
        'comments', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', cm.id,
            'content', cm.content,
            'created_at', cm.created_at,
            'author', jsonb_build_object(
              'id', cp.id,
              'display_name', cp.display_name,
              'avatar_url', cp.avatar_url
            )
          ) ORDER BY cm.created_at)
          FROM public.comments cm
          LEFT JOIN public.profiles cp ON cp.id = cm.user_id
          WHERE cm.task_id = t.id
        ), '[]'::jsonb),
        'activities', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', ac.id,
            'action', ac.action,
            'metadata', ac.metadata,
            'created_at', ac.created_at,
            'actor', CASE WHEN ap.id IS NULL THEN NULL ELSE jsonb_build_object(
              'id', ap.id,
              'display_name', ap.display_name,
              'avatar_url', ap.avatar_url
            ) END
          ) ORDER BY ac.created_at DESC)
          FROM public.task_activities ac
          LEFT JOIN public.profiles ap ON ap.id = ac.user_id
          WHERE ac.task_id = t.id
        ), '[]'::jsonb),
        'attachments', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'id', at.id,
            'comment_id', at.comment_id,
            'name', at.name,
            'mime', at.mime,
            'size', at.size,
            'path', at.path,
            'pinned', at.pinned,
            'created_at', at.created_at
          ) ORDER BY at.created_at)
          FROM public.task_attachments at
          WHERE at.task_id = t.id
        ), '[]'::jsonb)
      ) ORDER BY t.position)
      FROM public.tasks t
      WHERE t.project_id = _project_id
    ), '[]'::jsonb)
  ) INTO _result
  FROM public.projects p
  WHERE p.id = _project_id;

  RETURN _result;
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_project_board(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_project_board(uuid) TO anon, authenticated, service_role;