import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const db = new PGlite();
const [owner, outsider, viewer, editor] = [1, 2, 3, 4].map(i => '00000000-0000-0000-0000-00000000000' + i);
await db.exec(`
create role anon;
create role authenticated;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon;
insert into auth.users values ('${owner}'), ('${outsider}'), ('${viewer}'), ('${editor}');
`);
await db.exec(await readFile(new URL('../supabase/migrations/20261230000100_workspace_brand.sql', import.meta.url), 'utf8'));
await db.exec(await readFile(new URL('../supabase/migrations/20261230000200_campaigns.sql', import.meta.url), 'utf8'));
async function user(id) {
  await db.exec('set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
}
const query = (sql, params = []) => db.query(sql, params);
const initialize = async (name = 'Workspace') =>
  (await query("select public.initialize_workspace($1, 'Creator') as id", [name])).rows[0].id;
const createBrand = async (workspace) =>
  (await query("insert into public.brands(workspace_id,name) values ($1,'Example') returning id", [workspace])).rows[0].id;

await db.exec(await readFile(new URL('../supabase/migrations/20261230000300_campaign_plans.sql', import.meta.url), 'utf8'));

await db.exec('set role anon');
await assert.rejects(() => initialize(), { code: '42501' });
await assert.rejects(() => query('select * from public.brands'), { code: '42501' });
await assert.rejects(() => query('select * from public.campaigns'), { code: '42501' });
await user(owner);
const workspace = await initialize();
assert.equal(await initialize('Retry'), workspace);
assert.equal((await query('select name from public.workspaces')).rows[0].name, 'Workspace');
assert.equal((await query('select * from public.workspace_members')).rows.length, 1);
const brand = await createBrand(workspace);
const createCampaign = async (workspaceId, brandId) => (await query(
  "insert into public.campaigns(workspace_id,brand_id,title,brief) values ($1,$2,'Launch','Write a launch brief') returning id",
  [workspaceId, brandId],
)).rows[0].id;
const campaign = await createCampaign(workspace, brand);
assert.equal((await query('select status from public.campaigns where id=$1', [campaign])).rows[0].status, 'draft');
await assert.rejects(() => query("update public.campaigns set status='bad' where id=$1", [campaign]), { code: '23514' });
assert.equal((await query("update public.brands set tone='Friendly' where id=$1", [brand])).affectedRows, 1);
await assert.rejects(() => query("insert into public.brands(workspace_id,name) values ($1,' ')", [workspace]), { code: '23514' });

await user(outsider);
const otherWorkspace = await initialize('Other');
await assert.rejects(() => query(
  "insert into public.campaign_plans(campaign_id,workspace_id,plan) values ($1,$2,'{}')",
  [campaign, otherWorkspace],
), { code: '23503' });
const otherBrand = await createBrand(otherWorkspace);
assert.equal((await query('select id from public.campaigns')).rows.length, 0);
await assert.rejects(() => createCampaign(workspace, brand), { code: '42501' });
await assert.rejects(() => createCampaign(otherWorkspace, brand), { code: '23503' });
assert.equal((await query("update public.campaigns set status='archived' where id=$1", [campaign])).affectedRows, 0);
assert.deepEqual((await query('select id from public.workspaces')).rows.map(row => row.id), [otherWorkspace]);
assert.equal((await query('select * from public.brands where id=$1',[brand])).rows.length, 0);
await assert.rejects(() => createBrand(workspace), { code: '42501' });
assert.equal((await query("update public.brands set tone='Other' where id=$1", [brand])).affectedRows, 0);
await assert.rejects(() => query("insert into public.workspace_members values ($1,$2,'owner')", [workspace, outsider]), { code: '42501' });

await db.exec('reset role');
await query("insert into public.workspace_members values ($1,$2,'viewer'),($1,$3,'editor')", [workspace, viewer, editor]);
await user(viewer);
assert.equal((await query('select id from public.campaigns')).rows[0].id, campaign);
assert.equal((await query("update public.campaigns set status='active' where id=$1", [campaign])).affectedRows, 0);
await assert.rejects(() => createCampaign(workspace, brand), { code: '42501' });
assert.equal((await query('select * from public.brands')).rows.length, 1);
assert.equal((await query("update public.brands set tone='Viewer' where id=$1", [brand])).affectedRows, 0);
await assert.rejects(() => createBrand(workspace), { code: '42501' });
await user(editor);
assert.equal((await query(
  "insert into public.campaign_plans(campaign_id,workspace_id,plan) values ($1,$2,'{}')",
  [campaign, workspace],
)).affectedRows, 1);
assert.equal((await query("update public.campaigns set status='active' where id=$1", [campaign])).affectedRows, 1);
await assert.rejects(() => query('update public.campaigns set brand_id=$1 where id=$2', [otherBrand, campaign]), { code: '23503' });
await assert.rejects(() => query('update public.campaigns set workspace_id=$1 where id=$2', [otherWorkspace, campaign]), { code: '42501' });
assert.equal((await query("update public.brands set tone='Editor' where id=$1", [brand])).affectedRows, 1);
assert.equal((await query('delete from public.brands where id=$1', [brand])).affectedRows, 0);
await assert.rejects(() => query('update public.brands set workspace_id=$1 where id=$2', [otherWorkspace, brand]), { code: '42501' });
await user(viewer);
assert.equal((await query('select campaign_id from public.campaign_plans')).rows[0].campaign_id, campaign);
assert.equal((await query("update public.campaign_plans set plan='{}' where campaign_id=$1", [campaign])).affectedRows, 0);
await user(outsider);
assert.equal((await query('select campaign_id from public.campaign_plans')).rows.length, 0);
await user(owner);
assert.equal((await query("update public.campaigns set status='archived' where id=$1", [campaign])).affectedRows, 1);
assert.equal((await query("select count(*)::int as count from public.campaigns where status='archived'")).rows[0].count, 1);
await assert.rejects(() => query('delete from public.campaigns where id=$1', [campaign]), { code: '42501' });
await assert.rejects(() => query('delete from public.brands where id=$1', [brand]), { code: '23503' });
await db.exec('reset role');
await query('delete from auth.users where id=$1', [owner]);
assert.equal((await query('select id from public.campaigns where id=$1', [campaign])).rows.length, 0);
await db.close();
console.log('PASS: migration, onboarding retries, brand write/read, validation, tenant isolation, role boundaries, campaign creation, status counts, brand linkage, AI plan access, anonymous denial');
