export const campaignStatuses = {
  draft: 'Draft',
  active: 'Active',
  completed: 'Completed',
  archived: 'Archived',
} as const;

export type CampaignStatus = keyof typeof campaignStatuses;
export const campaignStatusKeys = Object.keys(campaignStatuses) as CampaignStatus[];

export function isCampaignStatus(value: unknown): value is CampaignStatus {
  return typeof value === 'string' && Object.hasOwn(campaignStatuses, value);
}
