import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signOut } from '../actions';
import { supabase } from '../../lib/supabase';
import { brandFields, type BrandValues } from '../../lib/workspace-fields';
import { initializeWorkspace, saveBrand } from './actions';
import { Campaigns } from './campaigns';

const messages = {
  invalid: 'Check the required fields and their length limits.',
  failed: 'Could not save your changes. Try again.',
  saved: 'Brand profile saved.',
  campaign_saved: 'Campaign saved.',
  plan_saved: 'AI campaign plan and drafts saved.',
  plan_failed: 'Could not generate or save a campaign plan. Try again.',
  plan_setup: 'AI planning needs an OpenAI API key on the server.',
  plan_wait: 'Wait 30 seconds after generating a plan before regenerating it.',
  signout: 'Could not sign out. Try again.',
};

function BrandForm({ workspaceId, brand }: { workspaceId: string; brand?: BrandValues & { id: string } }) {
  return (
    <form action={saveBrand}>
      <input type="hidden" name="workspace_id" value={workspaceId}/>
      {brand && <input type="hidden" name="brand_id" value={brand.id}/>}
      {brandFields.map(({ key, label, max }) => (
        <label key={key}>{label}
          {key === 'name'
            ? <input name={key} required maxLength={max} defaultValue={brand?.[key]}/>
            : <textarea name={key} rows={2} maxLength={max} defaultValue={brand?.[key]}/>}
        </label>
      ))}
      <button>{brand ? 'Save changes' : 'Create brand'}</button>
    </form>
  );
}

export default async function Workspace({ searchParams }: { searchParams: Promise<{ message?: string; workspace?: string; campaignPage?: string; openCampaign?: string }> }) {
  const { message, workspace, campaignPage, openCampaign } = await searchParams;
  const client = await supabase();
  const { data: auth, error: authError } = await client.auth.getUser();
  if (authError || !auth.user) redirect('/login');
  const [workspaces, memberships] = await Promise.all([
    client.from('workspaces').select('id,name,creator_name').order('created_at'),
    client.from('workspace_members').select('workspace_id,role'),
  ]);
  const active = workspaces.data?.find(entry => entry.id === workspace) ?? workspaces.data?.[0];
  const role = memberships.data?.find(entry => entry.workspace_id === active?.id)?.role;
  const canEdit = role === 'owner' || role === 'editor';
  const brands = active && !memberships.error
    ? await client.from('brands').select('id,name,description,audience,tone,guidelines').eq('workspace_id', active.id).order('created_at').order('id')
    : null;

  return (
    <section className="panel workspace">
      <div className="workspace-header">
        <h1>{active?.name ?? 'Your creator workspace'}</h1>
        <form action={signOut}><button>Sign out</button></form>
      </div>
      {message && Object.hasOwn(messages, message) && <p role="status">{messages[message as keyof typeof messages]}</p>}
      {workspaces.error || memberships.error || brands?.error ? (
        <p role="alert">Workspace data is unavailable. Check the database migration and try again.</p>
      ) : !active ? (
        <form action={initializeWorkspace}>
          <label>Your display name <input name="display_name" maxLength={80} required autoComplete="name"/></label>
          <label>Workspace name <input name="workspace_name" maxLength={80} required/></label>
          <button>Create workspace</button>
        </form>
      ) : (
        <>
          {(workspaces.data?.length ?? 0) > 1 && (
            <nav aria-label="Workspaces">
              {workspaces.data?.map(entry => (
                <Link key={entry.id} href={'/workspace?workspace=' + entry.id} aria-current={entry.id === active.id ? 'page' : undefined}>{entry.name}</Link>
              ))}
            </nav>
          )}
          <h2>Brand profiles</h2>
          {!brands?.data?.length && <p>No brand profiles yet.</p>}
          {brands?.data?.map(brand => (
            <details key={brand.id}>
              <summary>{brand.name}</summary>
              {canEdit ? <BrandForm workspaceId={active.id} brand={brand}/> : (
                <dl>{brandFields.filter(({ key }) => key !== 'name' && brand[key]).map(({ key, label }) => (
                  <div key={key}><dt>{label}</dt><dd>{brand[key]}</dd></div>
                ))}</dl>
              )}
            </details>
          ))}
          {canEdit && <details open={!brands?.data?.length}><summary>New brand profile</summary><BrandForm workspaceId={active.id}/></details>}
          <Campaigns client={client} workspaceId={active.id} brands={brands?.data ?? []} canEdit={canEdit} requestedPage={campaignPage} openCampaign={openCampaign}/>
        </>
      )}
    </section>
  );
}
