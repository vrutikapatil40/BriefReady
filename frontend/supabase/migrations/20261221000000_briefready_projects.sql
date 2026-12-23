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

commit;
