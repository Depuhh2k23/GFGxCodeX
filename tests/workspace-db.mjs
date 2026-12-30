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
async function user(id) {
  await db.exec('set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
}
const query = (sql, params = []) => db.query(sql, params);
const initialize = async (name = 'Workspace') =>
  (await query("select public.initialize_workspace($1, 'Creator') as id", [name])).rows[0].id;
const createBrand = async (workspace) =>
  (await query("insert into public.brands(workspace_id,name) values ($1,'Example') returning id", [workspace])).rows[0].id;

await db.exec('set role anon');
await assert.rejects(() => initialize(), { code: '42501' });
await assert.rejects(() => query('select * from public.brands'), { code: '42501' });
await user(owner);
const workspace = await initialize();
assert.equal(await initialize('Retry'), workspace);
assert.equal((await query('select name from public.workspaces')).rows[0].name, 'Workspace');
assert.equal((await query('select * from public.workspace_members')).rows.length, 1);
const brand = await createBrand(workspace);
assert.equal((await query("update public.brands set tone='Friendly' where id=$1", [brand])).affectedRows, 1);
await assert.rejects(() => query("insert into public.brands(workspace_id,name) values ($1,' ')", [workspace]), { code: '23514' });

await user(outsider);
const otherWorkspace = await initialize('Other');
assert.deepEqual((await query('select id from public.workspaces')).rows.map(row => row.id), [otherWorkspace]);
assert.equal((await query('select * from public.brands where id=$1',[brand])).rows.length, 0);
await assert.rejects(() => createBrand(workspace), { code: '42501' });
assert.equal((await query("update public.brands set tone='Other' where id=$1", [brand])).affectedRows, 0);
await assert.rejects(() => query("insert into public.workspace_members values ($1,$2,'owner')", [workspace, outsider]), { code: '42501' });

await db.exec('reset role');
await query("insert into public.workspace_members values ($1,$2,'viewer'),($1,$3,'editor')", [workspace, viewer, editor]);
await user(viewer);
assert.equal((await query('select * from public.brands')).rows.length, 1);
assert.equal((await query("update public.brands set tone='Viewer' where id=$1", [brand])).affectedRows, 0);
await assert.rejects(() => createBrand(workspace), { code: '42501' });
await user(editor);
assert.equal((await query("update public.brands set tone='Editor' where id=$1", [brand])).affectedRows, 1);
assert.equal((await query('delete from public.brands where id=$1', [brand])).affectedRows, 0);
await assert.rejects(() => query('update public.brands set workspace_id=$1 where id=$2', [otherWorkspace, brand]), { code: '42501' });
await user(owner);
assert.equal((await query('delete from public.brands where id=$1', [brand])).affectedRows, 1);
await db.close();
console.log('PASS: migration, onboarding retries, brand write/read, validation, tenant isolation, role boundaries, anonymous denial');
