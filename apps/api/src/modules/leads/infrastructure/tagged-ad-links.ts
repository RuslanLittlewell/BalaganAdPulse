import type { Prisma } from '@prisma/client';

export async function linkTaggedAds(tx: Prisma.TransactionClient, projectId: string): Promise<string[]> {
  const linked = await tx.$queryRaw<Array<{ org_id: string }>>`
    WITH tagged AS (
      SELECT lead.id AS lead_id, lead.campaign_id,
        ARRAY[source.utm_source, source.utm_medium, source.utm_campaign, source.utm_content, source.utm_term] AS tags
      FROM lead JOIN lead_web_source source ON source.lead_id = lead.id
      WHERE lead.project_id = ${projectId} AND lead.ad_id IS NULL
    ), numbers AS (
      SELECT tagged.lead_id, tagged.campaign_id, tagged.tags,
        (regexp_matches(array_to_string(tagged.tags, ' '), '[0-9]{6,}', 'g'))[1] AS external_id
      FROM tagged
    ), project_ads AS (
      SELECT ad.id, lower(trim(ad.name)) AS name, ad.external_id, ad_set.external_id AS ad_set_external_id,
        campaign.id AS campaign_id, count(*) OVER (PARTITION BY ad.ad_set_id) AS ads_in_set
      FROM ad
      JOIN ad_set ON ad_set.id = ad.ad_set_id
      JOIN campaign ON campaign.id = ad_set.campaign_id
      WHERE campaign.project_id = ${projectId}
    ), named AS (
      SELECT numbers.lead_id, project_ads.id AS ad_id, project_ads.campaign_id
      FROM numbers
      JOIN project_ads ON numbers.campaign_id IS NULL OR numbers.campaign_id = project_ads.campaign_id
      WHERE project_ads.external_id = numbers.external_id
        OR (project_ads.ad_set_external_id = numbers.external_id AND (
          project_ads.ads_in_set = 1
          OR EXISTS (SELECT 1 FROM unnest(numbers.tags) AS tag WHERE lower(trim(tag)) = project_ads.name)
        ))
    ), matched AS (
      SELECT lead_id, min(ad_id) AS ad_id, min(campaign_id) AS campaign_id
      FROM named
      GROUP BY lead_id
      HAVING count(DISTINCT ad_id) = 1
    )
    UPDATE lead SET ad_id = matched.ad_id, campaign_id = matched.campaign_id, updated_at = now()
    FROM matched
    WHERE lead.id = matched.lead_id
    RETURNING lead.org_id`;
  return [...new Set(linked.map((row) => row.org_id))];
}
