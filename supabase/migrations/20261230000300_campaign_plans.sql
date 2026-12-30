begin;

alter table public.campaigns
  add constraint campaigns_workspace_id_id_key unique (workspace_id, id);

create table public.campaign_plans (
  campaign_id uuid primary key,
  workspace_id uuid not null,
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and octet_length(plan::text) <= 24000),
  generated_at timestamptz not null default now(),
  constraint campaign_plans_campaign_in_workspace
    foreign key (workspace_id, campaign_id)
    references public.campaigns (workspace_id, id) on delete cascade
);

alter table public.campaign_plans enable row level security;
revoke all on public.campaign_plans from anon, authenticated;
grant select on public.campaign_plans to authenticated;
grant insert (campaign_id, workspace_id, plan, generated_at),
  update (plan, generated_at) on public.campaign_plans to authenticated;

create policy campaign_plan_read on public.campaign_plans
  for select to authenticated using (
    exists (select 1 from public.workspace_members m where m.workspace_id = campaign_plans.workspace_id)
  );

create policy campaign_plan_insert on public.campaign_plans
  for insert to authenticated with check (
    exists (select 1 from public.workspace_members m
      where m.workspace_id = campaign_plans.workspace_id and m.role in ('owner', 'editor'))
  );

create policy campaign_plan_update on public.campaign_plans
  for update to authenticated using (
    exists (select 1 from public.workspace_members m
      where m.workspace_id = campaign_plans.workspace_id and m.role in ('owner', 'editor'))
  );

commit;
