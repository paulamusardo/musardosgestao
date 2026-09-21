REVOKE EXECUTE ON FUNCTION public.get_public_project_board(uuid) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_project_board(uuid) TO service_role;