CREATE OR REPLACE FUNCTION public.fanout_task_activity_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  -- assignee changes are already announced by notify_new_assignee; skip to avoid duplicates
  IF NEW.action IN ('assignee_added', 'assignee_removed') THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications(user_id, actor_id, task_id, project_id, kind, metadata)
  SELECT ta.user_id, NEW.user_id, NEW.task_id, NEW.project_id, NEW.action, NEW.metadata
  FROM public.task_assignees ta
  WHERE ta.user_id IS DISTINCT FROM NEW.user_id
    AND ta.task_id = NEW.task_id
    AND NOT EXISTS (
      SELECT 1 FROM public.notifications n
      WHERE n.user_id = ta.user_id
        AND n.task_id = NEW.task_id
        AND n.kind = NEW.action
        AND n.created_at > now() - interval '5 minutes'
    );
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_new_assignee()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  proj UUID;
BEGIN
  IF NEW.user_id = auth.uid() THEN
    RETURN NEW;
  END IF;
  SELECT project_id INTO proj FROM public.tasks WHERE id = NEW.task_id;
  IF EXISTS (
    SELECT 1 FROM public.notifications n
    WHERE n.user_id = NEW.user_id
      AND n.task_id = NEW.task_id
      AND n.kind = 'assigned_to_you'
      AND n.created_at > now() - interval '5 minutes'
  ) THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.notifications(user_id, actor_id, task_id, project_id, kind, metadata)
  VALUES (NEW.user_id, auth.uid(), NEW.task_id, proj, 'assigned_to_you', '{}'::jsonb);
  RETURN NEW;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.fanout_task_activity_notifications() FROM anon, authenticated, public;
REVOKE EXECUTE ON FUNCTION public.notify_new_assignee() FROM anon, authenticated, public;