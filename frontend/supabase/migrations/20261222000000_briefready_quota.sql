-- Persistent daily request budgets across server restarts.
CREATE TABLE IF NOT EXISTS public.briefready_usage (
    bucket TEXT PRIMARY KEY,
    used INTEGER NOT NULL DEFAULT 0 CHECK (used >= 0)
);
ALTER TABLE public.briefready_usage ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.briefready_usage FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.briefready_usage TO service_role;

CREATE OR REPLACE FUNCTION public.reserve_briefready_call(
    workspace_id TEXT, global_limit INTEGER, workspace_limit INTEGER
) RETURNS BOOLEAN LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
    day_key TEXT := (now() AT TIME ZONE 'UTC')::date::text;
    global_bucket TEXT := 'global:' || day_key;
    local_bucket TEXT := 'workspace:' || workspace_id || ':' || day_key;
    global_used INTEGER;
    local_used INTEGER;
BEGIN
    INSERT INTO public.briefready_usage(bucket) VALUES(global_bucket)
        ON CONFLICT DO NOTHING;
    SELECT used INTO global_used FROM public.briefready_usage
        WHERE bucket = global_bucket FOR UPDATE;
    IF global_used >= global_limit THEN RETURN FALSE; END IF;

    INSERT INTO public.briefready_usage(bucket) VALUES(local_bucket)
        ON CONFLICT DO NOTHING;
    SELECT used INTO local_used FROM public.briefready_usage
        WHERE bucket = local_bucket FOR UPDATE;
    IF local_used >= workspace_limit THEN RETURN FALSE; END IF;

    UPDATE public.briefready_usage SET used = used + 1
        WHERE bucket IN (global_bucket, local_bucket);
    RETURN TRUE;
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_briefready_call(TEXT, INTEGER, INTEGER)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_briefready_call(TEXT, INTEGER, INTEGER)
    TO service_role;
