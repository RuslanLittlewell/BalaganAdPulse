import type { Prisma } from '@prisma/client';

export async function linkTaggedAds(tx: Prisma.TransactionClient, projectId: string): Promise<string[]> {
  const linked = await tx.$queryRaw<Array<{ org_id: string }>>`
    WITH tagged AS (
      SELECT lead.id AS lead_id, lead.campaign_id,
        (regexp_matches(concat_ws(' ', source.utm_source, source.utm_medium, source.utm_campaign, source.utm_content, source.utm_term), '[0-9]{6,}', 'g'))[1] AS external_id
      FROM lead JOIN lead_web_source source ON source.lead_id = lead.id
      WHERE lead.project_id = ${projectId} AND lead.ad_id IS NULL
    ), matched AS (
      SELECT tagged.lead_id, min(ad.id) AS ad_id, min(campaign.id) AS campaign_id
      FROM tagged
      JOIN ad ON ad.external_id = tagged.external_id
      JOIN ad_set ON ad_set.id = ad.ad_set_id
      JOIN campaign ON campaign.id = ad_set.campaign_id
      WHERE campaign.project_id = ${projectId} AND (tagged.campaign_id IS NULL OR tagged.campaign_id = campaign.id)
      GROUP BY tagged.lead_id
      HAVING count(DISTINCT ad.id) = 1
    )
    UPDATE lead SET ad_id = matched.ad_id, campaign_id = matched.campaign_id, updated_at = now()
    FROM matched
    WHERE lead.id = matched.lead_id
    RETURNING lead.org_id`;
  return [...new Set(linked.map((row) => row.org_id))];
}
