import Link from 'next/link';
import type { supabase } from '../../lib/supabase';
import { campaignStatuses, campaignStatusKeys, isCampaignStatus } from '../../lib/campaigns';
import { saveCampaign } from './actions';

type Brand = { id: string; name: string };
type Campaign = { id: string; brand_id: string; title: string; brief: string; status: string };
const pageSize = 10;

function CampaignForm({ workspaceId, brands, campaign }: { workspaceId: string; brands: Brand[]; campaign?: Campaign }) {
  return (
    <form action={saveCampaign}>
      <input type="hidden" name="workspace_id" value={workspaceId}/>
      {campaign && <input type="hidden" name="campaign_id" value={campaign.id}/>}
      <label>Campaign title <input name="title" maxLength={120} required defaultValue={campaign?.title}/></label>
      <label>Brand
        <select name="brand_id" required defaultValue={campaign?.brand_id ?? brands[0]?.id}>
          {brands.map(brand => <option key={brand.id} value={brand.id}>{brand.name}</option>)}
        </select>
      </label>
      <label>Campaign brief <textarea name="brief" rows={4} maxLength={4000} required defaultValue={campaign?.brief}/></label>
      <label>Status
        <select name="status" defaultValue={campaign?.status ?? 'draft'}>
          {campaignStatusKeys.map(status => <option key={status} value={status}>{campaignStatuses[status]}</option>)}
        </select>
      </label>
      <button>{campaign ? 'Save campaign' : 'Create campaign'}</button>
    </form>
  );
}

export async function Campaigns({ client, workspaceId, brands, canEdit, requestedPage }: {
  client: Awaited<ReturnType<typeof supabase>>;
  workspaceId: string;
  brands: Brand[];
  canEdit: boolean;
  requestedPage?: string;
}) {
  const pageNumber = Number(requestedPage);
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 && pageNumber <= 100000 ? pageNumber : 1;
  const offset = (page - 1) * pageSize;
  const [campaigns, ...counts] = await Promise.all([
    client.from('campaigns').select('id,brand_id,title,brief,status',{ count: 'exact' })
      .eq('workspace_id', workspaceId).order('created_at', { ascending: false }).order('id').range(offset, offset + pageSize - 1),
    ...campaignStatusKeys.map(status => client.from('campaigns').select('id', { count: 'exact', head: true })
      .eq('workspace_id', workspaceId).eq('status', status)),
  ]);
  const pageUrl = '/workspace?workspace=' + workspaceId + '&campaignPage=';
  // PostgREST can return 416 when the requested page no longer exists.
  if (campaigns.status === 416) return <p><Link href={pageUrl + '1'}>Return to the first campaign page</Link></p>;
  if (campaigns.error || counts.some(count => count.error)) {
    return <p role="alert">Campaign data is unavailable. Check that the campaign migration has been applied.</p>;
  }

  return (
    <section aria-labelledby="campaigns-heading">
      <h2 id="campaigns-heading">Campaigns</h2>
      <dl className="campaign-stats">
        {campaignStatusKeys.map((status, index) => (
          <div key={status}><dt>{campaignStatuses[status]}</dt><dd>{counts[index].count}</dd></div>
        ))}
      </dl>
      {canEdit && (brands.length
        ? <details><summary>New campaign</summary><CampaignForm workspaceId={workspaceId} brands={brands}/></details>
        : <p>Create a brand profile to start your first campaign.</p>)}
      {!campaigns.data?.length && <p>No campaigns yet.</p>}
      {campaigns.data?.map(campaign => (
        <details key={campaign.id}>
          <summary>{campaign.title} · {isCampaignStatus(campaign.status) ? campaignStatuses[campaign.status] : campaign.status}</summary>
          {canEdit ? <CampaignForm workspaceId={workspaceId} brands={brands} campaign={campaign}/> : (
            <><p>{brands.find(brand => brand.id === campaign.brand_id)?.name}</p><p className="campaign-brief">{campaign.brief}</p></>
          )}
        </details>
      ))}
      {(page > 1 || offset + pageSize < (campaigns.count ?? 0)) && (
        <nav aria-label="Campaign pages">
          {page > 1 && <Link href={pageUrl + (page - 1)}>Previous page</Link>}
          {offset + pageSize < (campaigns.count ?? 0) && <Link href={pageUrl + (page + 1)}>Next page</Link>}
        </nav>
      )}
    </section>
  );
}
