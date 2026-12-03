CREATE OR REPLACE FUNCTION public.set_task_completed_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE is_done boolean := false;
BEGIN
  IF NEW.column_id IS NOT NULL THEN
    SELECT kind = 'done' INTO is_done FROM public.project_columns WHERE id = NEW.column_id;
  ELSE
    is_done := NEW.status = 'done';
  END IF;
  is_done := COALESCE(is_done, false) OR NEW.is_content;
  IF is_done THEN
    IF TG_OP = 'INSERT' THEN
      NEW.completed_at := COALESCE(NEW.completed_at, now());
    ELSE
      -- Preserve the completion month when category, points or other fields change.
      NEW.completed_at := COALESCE(OLD.completed_at, NEW.completed_at, now());
    END IF;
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
END $function$;
REVOKE EXECUTE ON FUNCTION public.set_task_completed_at() FROM PUBLIC, anon, authenticated;