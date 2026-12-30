begin;

alter table public.brands
  add constraint brands_workspace_id_id_key unique (workspace_id, id);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  brand_id uuid not null,
  title text not null check (title = btrim(title) and char_length(title) between 1 and 120),
  brief text not null check (brief = btrim(brief) and char_length(brief) between 1 and 4000),
  status text not null default 'draft' check (status in ('draft', 'active', 'completed', 'archived')),
  created_at timestamptz not null default now(),
  constraint campaigns_brand_in_workspace
    foreign key (workspace_id, brand_id) references public.brands (workspace_id, id)
);

create index campaigns_workspace_created_idx on public.campaigns (workspace_id, created_at desc, id);
create index campaigns_workspace_status_idx on public.campaigns (workspace_id, status);
create index campaigns_brand_idx on public.campaigns (workspace_id, brand_id);

alter table public.campaigns enable row level security;
revoke all on public.campaigns from anon, authenticated;
grant select on public.campaigns to authenticated;
grant insert (workspace_id, brand_id, title, brief, status),
  update (brand_id, title, brief, status) on public.campaigns to authenticated;

create policy campaign_read on public.campaigns
  for select to authenticated using (
    exists (select 1 from public.workspace_members m where m.workspace_id = campaigns.workspace_id)
  );

create policy campaign_write on public.campaigns
  for insert to authenticated with check (
    exists (select 1 from public.workspace_members m
      where m.workspace_id = campaigns.workspace_id and m.role in ('owner', 'editor'))
  );

create policy campaign_edit on public.campaigns
  for update to authenticated using (
    exists (select 1 from public.workspace_members m
      where m.workspace_id = campaigns.workspace_id and m.role in ('owner', 'editor'))
  );

commit;
