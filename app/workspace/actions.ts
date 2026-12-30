'use server';

import { redirect } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { brandFields, readField, type BrandValues } from '../../lib/workspace-fields';

async function authenticatedClient() {
  const client = await supabase();
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) redirect('/login');
  return client;
}

function readId(form: FormData, key: string) {
  const value = readField(form, key, 36, true);
  if (!value || !/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value)) {
    redirect('/workspace?message=invalid');
  }
  return value;
}

export async function initializeWorkspace(form: FormData) {
  const name = readField(form, 'workspace_name', 80, true);
  const displayName = readField(form, 'display_name', 80, true);
  if (!name || !displayName) redirect('/workspace?message=invalid');
  const client = await authenticatedClient();
  const { error } = await client.rpc('initialize_workspace', { workspace_name: name, display_name: displayName });
  redirect(error ? '/workspace?message=failed' : '/workspace');
}

export async function saveBrand(form: FormData) {
  const workspaceId = readId(form, 'workspace_id');
  const values = {} as BrandValues;
  for (const { key, max } of brandFields) {
    const value = readField(form, key, max, key === 'name');
    if (value === null) redirect('/workspace?message=invalid');
    values[key] = value;
  }

  const client = await authenticatedClient();
  const target = '/workspace?workspace=' + workspaceId;
  const saved = form.has('brand_id')
    ? await client.from('brands').update(values).eq('workspace_id', workspaceId).eq('id', readId(form, 'brand_id')).select('id').maybeSingle()
    : await client.from('brands').insert({ ...values, workspace_id: workspaceId }).select('id').single();
  redirect(target + (saved.error || !saved.data ? '&message=failed' : '&message=saved'));
}
