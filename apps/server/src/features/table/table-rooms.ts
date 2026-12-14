import type { CampaignId, TableAudience } from "@epiquest/schemas";

/** Name of a campaign's Socket.IO room for an audience: `campaign:<id>:gm` or `:players`. */
export function tableRoom(campaignId: CampaignId, audience: TableAudience): string {
  return `campaign:${campaignId}:${audience}`;
}
