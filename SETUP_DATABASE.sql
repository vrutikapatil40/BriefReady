-- Additive migration for the connected project. No existing tables are modified.
begin;

create table if not exists public.briefready_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  revision integer not null default 0 check (revision >= 0),
  content jsonb not null,
  check (jsonb_typeof(content) = 'object'),
  check (content ?& array['name', 'category', 'stage', 'findings', 'tasks']),
  check (jsonb_typeof(content->'findings') = 'array' and jsonb_typeof(content->'tasks') = 'array')
);
-- Verify this is the expected account-owned table before changing access.
do $$
begin
  if (select count(*) from information_schema.columns
      where table_schema='public' and table_name='briefready_projects'
        and ((column_name='id' and data_type='uuid')
          or (column_name='owner_id' and data_type='uuid' and is_nullable='NO')
          or (column_name='created_at' and data_type='timestamp with time zone')
          or (column_name='revision' and data_type='integer')
          or (column_name='content' and data_type='jsonb'))) <> 5 then
    raise exception 'Existing briefready_projects schema is incompatible; stop and review the table.';
  end if;
end $$;

create index if not exists briefready_projects_owner_created_idx on public.briefready_projects (owner_id, created_at desc, id);

alter table public.briefready_projects enable row level security;
alter table public.briefready_projects force row level security;
revoke all on public.briefready_projects from public, anon, authenticated;
grant select, delete on public.briefready_projects to authenticated;
grant insert (content) on public.briefready_projects to authenticated;
grant update (content, revision) on public.briefready_projects to authenticated;

drop policy if exists "Read own BriefReady projects" on public.briefready_projects;
create policy "Read own BriefReady projects" on public.briefready_projects
  for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "Create own BriefReady projects" on public.briefready_projects;
create policy "Create own BriefReady projects" on public.briefready_projects
  for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "Update own BriefReady projects" on public.briefready_projects;
create policy "Update own BriefReady projects" on public.briefready_projects
  for update to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
drop policy if exists "Delete own BriefReady projects" on public.briefready_projects;
create policy "Delete own BriefReady projects" on public.briefready_projects
  for delete to authenticated using ((select auth.uid()) = owner_id);

drop policy if exists "Only owner access" on public.briefready_projects;
create policy "Only owner access" on public.briefready_projects as restrictive
  for all to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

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

commit;
