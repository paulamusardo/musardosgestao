ALTER TABLE public.task_activities DROP CONSTRAINT IF EXISTS task_activities_task_id_fkey;
ALTER TABLE public.task_activities ADD CONSTRAINT task_activities_task_id_fkey FOREIGN KEY (task_id) REFERENCES public.tasks(id) ON DELETE CASCADE;

CREATE OR REPLACE FUNCTION public.log_task_assignee_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  actor UUID := auth.uid();
  proj UUID;
  tid UUID;
  uid UUID;
  task_exists BOOLEAN;
BEGIN
  IF TG_OP = 'INSERT' THEN
    tid := NEW.task_id; uid := NEW.user_id;
  ELSE
    tid := OLD.task_id; uid := OLD.user_id;
  END IF;

  SELECT true, project_id INTO task_exists, proj FROM public.tasks WHERE id = tid;
  IF NOT COALESCE(task_exists, false) THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  INSERT INTO public.task_activities(task_id, project_id, user_id, action, metadata)
  VALUES (tid, proj, actor,
    CASE WHEN TG_OP = 'INSERT' THEN 'assignee_added' ELSE 'assignee_removed' END,
    jsonb_build_object('target_user_id', uid));
  RETURN COALESCE(NEW, OLD);
END;
$function$;

CREATE OR REPLACE FUNCTION public.log_task_comment_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  proj UUID;
  task_exists BOOLEAN;
BEGIN
  SELECT true, project_id INTO task_exists, proj FROM public.tasks WHERE id = NEW.task_id;
  IF NOT COALESCE(task_exists, false) THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.task_activities(task_id, project_id, user_id, action, metadata)
  VALUES (NEW.task_id, proj, NEW.user_id, 'commented',
    jsonb_build_object('comment_id', NEW.id));
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.log_task_attachment_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  proj UUID;
  task_exists BOOLEAN;
BEGIN
  SELECT true, project_id INTO task_exists, proj FROM public.tasks WHERE id = NEW.task_id;
  IF NOT COALESCE(task_exists, false) THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.task_activities(task_id, project_id, user_id, action, metadata)
  VALUES (NEW.task_id, proj, NEW.uploader_id, 'attached',
    jsonb_build_object('attachment_id', NEW.id, 'name', NEW.name));
  RETURN NEW;
END;
$function$;