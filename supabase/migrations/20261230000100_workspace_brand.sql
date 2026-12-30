begin;

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 80),
  creator_name text not null check (creator_name = btrim(creator_name) and char_length(creator_name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  primary key (workspace_id, user_id)
);

create index workspace_members_user_idx on public.workspace_members (user_id, workspace_id);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 80),
  description text not null default '' check (char_length(description) <= 1000),
  audience text not null default '' check (char_length(audience) <= 500),
  tone text not null default '' check (char_length(tone) <= 200),
  guidelines text not null default '' check (char_length(guidelines) <= 2000),
  created_at timestamptz not null default now()
);

create index brands_workspace_idx on public.brands (workspace_id, created_at, id);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.brands enable row level security;

revoke all on public.workspaces, public.workspace_members, public.brands from anon, authenticated;
grant select on public.workspaces, public.workspace_members, public.brands to authenticated;
grant insert (workspace_id, name, description, audience, tone, guidelines),
  update (name, description, audience, tone, guidelines) on public.brands to authenticated;
grant delete on public.brands to authenticated;

create policy workspace_member_self on public.workspace_members
  for select to authenticated using (user_id = (select auth.uid()));

create policy workspace_read on public.workspaces
  for select to authenticated using (
    exists (select 1 from public.workspace_members m where m.workspace_id = workspaces.id)
  );

create policy brand_read on public.brands
  for select to authenticated using (
    exists (select 1 from public.workspace_members m where m.workspace_id = brands.workspace_id)
  );

create policy brand_insert on public.brands
  for insert to authenticated with check (
    exists (select 1 from public.workspace_members m
      where m.workspace_id = brands.workspace_id and m.role in ('owner', 'editor'))
  );

create policy brand_update on public.brands
  for update to authenticated using (
    exists (select 1 from public.workspace_members m
      where m.workspace_id = brands.workspace_id and m.role in ('owner', 'editor'))
  );

create policy brand_delete on public.brands
  for delete to authenticated using (
    exists (select 1 from public.workspace_members m
      where m.workspace_id = brands.workspace_id and m.role = 'owner')
  );

create function public.initialize_workspace(workspace_name text, display_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  caller uuid := auth.uid();
  workspace uuid;
begin
  if caller is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into public.workspaces (owner_id, name, creator_name)
  values (caller, btrim(workspace_name), btrim(display_name))
  on conflict (owner_id) do nothing
  returning id into workspace;

  if workspace is null then
    select id into strict workspace from public.workspaces where owner_id = caller;
  end if;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (workspace, caller, 'owner')
  on conflict (workspace_id, user_id) do nothing;

  return workspace;
end;
$$;

revoke execute on function public.initialize_workspace(text, text) from public, anon;
grant execute on function public.initialize_workspace(text, text) to authenticated;

commit;
