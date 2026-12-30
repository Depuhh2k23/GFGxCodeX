'use server';

import { redirect } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { isCampaignStatus } from '../../lib/campaigns';
import { generatePlan } from '../../lib/campaign-plan';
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

export async function saveCampaign(form: FormData) {
  const workspaceId = readId(form, 'workspace_id');
  const brandId = readId(form, 'brand_id');
  const title = readField(form, 'title', 120, true);
  const brief = readField(form, 'brief', 4000, true);
  const status = form.get('status');
  const target = '/workspace?workspace=' + workspaceId;
  if (!title || !brief || !isCampaignStatus(status)) redirect(target + '&message=invalid');

  const client = await authenticatedClient();
  const values = { brand_id: brandId, title, brief, status };
  const saved = form.has('campaign_id')
    ? await client.from('campaigns').update(values).eq('workspace_id', workspaceId).eq('id', readId(form, 'campaign_id')).select('id').maybeSingle()
    : await client.from('campaigns').insert({ ...values, workspace_id: workspaceId }).select('id').single();
  redirect(target + (saved.error || !saved.data ? '&message=failed' : '&message=campaign_saved'));
}

export async function generateCampaignPlan(form: FormData) {
  const workspaceId = readId(form, 'workspace_id');
  const campaignId = readId(form, 'campaign_id');
  const page = readField(form, 'campaign_page', 6);
  const target = '/workspace?workspace=' + workspaceId + '&openCampaign=' + campaignId
    + (page && /^\d+$/.test(page) ? '&campaignPage=' + page : '');
  const client = await authenticatedClient();
  const [membership, campaign, existingPlans] = await Promise.all([
    client.from('workspace_members').select('role').eq('workspace_id', workspaceId).maybeSingle(),
    client.from('campaigns').select('title,brief,brand_id').eq('workspace_id', workspaceId).eq('id', campaignId).maybeSingle(),
    client.from('campaign_plans').select('generated_at').eq('workspace_id', workspaceId).eq('campaign_id', campaignId).maybeSingle(),
  ]);
  if (membership.error || campaign.error || existingPlans.error || !campaign.data ||
      (membership.data?.role !== 'owner' && membership.data?.role !== 'editor')) {
    redirect(target + '&message=plan_failed');
  }
  if (existingPlans.data && Date.now() - Date.parse(existingPlans.data.generated_at) < 30000) {
    redirect(target + '&message=plan_wait');
  }
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) redirect(target + '&message=plan_setup');

  const brand = await client.from('brands').select('name,description,audience,tone,guidelines')
    .eq('workspace_id', workspaceId).eq('id', campaign.data.brand_id).maybeSingle();
  if (brand.error || !brand.data) redirect(target + '&message=plan_failed');

  let plan;
  try {
    plan = await generatePlan(
      { campaign: { title: campaign.data.title, brief: campaign.data.brief }, brand: brand.data },
      apiKey,
      process.env.OPENAI_MODEL || 'gpt-4.1-mini',
    );
  } catch {
    redirect(target + '&message=plan_failed');
  }
  const next = { plan, generated_at: new Date().toISOString() };
  const saved = existingPlans.data
    ? await client.from('campaign_plans').update(next).eq('workspace_id', workspaceId)
      .eq('campaign_id', campaignId).eq('generated_at', existingPlans.data.generated_at).select('campaign_id').maybeSingle()
    : await client.from('campaign_plans').insert({ ...next, workspace_id: workspaceId, campaign_id: campaignId }).select('campaign_id').single();
  redirect(target + (saved.error || !saved.data ? '&message=plan_failed' : '&message=plan_saved'));
}
