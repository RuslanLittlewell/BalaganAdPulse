import type { Prisma } from '@prisma/client';
import type { TransactionContext } from '#shared/application/index.js';
import type { PrismaUnitOfWork } from '#shared/infrastructure/prisma-unit-of-work.js';
import type { ImportedLeadInput, LeadIntakeRepository, WebsiteLeadInput } from '../application/lead-intake.js';
import type { LeadMetaSource } from '../domain/lead.js';
import { phoneDigitsOf } from '../domain/crm-record.js';
import { leadNameOf, sameCampaignName } from '../domain/website-intake.js';
import { linkTaggedAds } from './tagged-ad-links.js';

export class PrismaLeadIntakeRepository implements LeadIntakeRepository {
  constructor(private readonly uow: PrismaUnitOfWork<Prisma.TransactionClient>) {}
  private tx(context: TransactionContext) {
    return this.uow.clientFor<Prisma.TransactionClient>(context);
  }
  async lockBoard(context: TransactionContext, orgId: string, board: string) {
    await this.tx(context).$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${orgId + ':' + board}, 0))`;
  }
  async claim(context: TransactionContext, orgId: string, externalId: string) {
    const inserted = await this.tx(context).$executeRaw`INSERT INTO meta_lead (org_id, external_id) VALUES (${orgId}, ${externalId}) ON CONFLICT DO NOTHING`;
    return inserted === 1;
  }
  async shiftNew(context: TransactionContext, orgId: string, projectId: string, by: number) {
    await this.tx(context).$executeRaw`UPDATE lead SET position = position + ${by} WHERE org_id = ${orgId} AND project_id = ${projectId} AND stage = 'NEW'`;
  }
  async attribution(context: TransactionContext, projectId: string, source: LeadMetaSource) {
    const tx = this.tx(context);
    const campaign = await tx.campaign.findFirst({ where: { projectId, channel: 'META', externalId: source.campaign.externalId }, select: { id: true } });
    const ad = await tx.ad.findFirst({ where: { externalId: source.ad.externalId, adSet: { campaign: { projectId, channel: 'META' } } }, select: { id: true } });
    return { campaignId: campaign?.id ?? null, adId: ad?.id ?? null };
  }
  private async organization(context: TransactionContext, orgId: string, clientId: string, name: string | null) {
    const title = name?.trim();
    if (!title) return null;
    const tx = this.tx(context);
    const [found] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM crm_company WHERE org_id = ${orgId} AND client_id = ${clientId} AND lower(trim(name)) = lower(${title}) ORDER BY created_at LIMIT 1`;
    if (found) return found.id;
    return (await tx.company.create({ data: { orgId, clientId, name: title }, select: { id: true } })).id;
  }
  private async contact(context: TransactionContext, input: { orgId: string; name: string; email: string | null; phone: string | null }, clientId: string, companyId: string | null) {
    const tx = this.tx(context);
    const email = input.email?.trim() || null;
    const digits = phoneDigitsOf(input.phone);
    if (email) {
      const [found] = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM crm_person WHERE org_id = ${input.orgId} AND client_id = ${clientId} AND lower(email) = lower(${email}) ORDER BY created_at LIMIT 1`;
      if (found) return found.id;
    }
    if (digits) {
      const found = await tx.person.findFirst({ where: { orgId: input.orgId, clientId, phoneDigits: digits }, orderBy: { createdAt: 'asc' }, select: { id: true } });
      if (found) return found.id;
    }
    return (await tx.person.create({ data: {
      orgId: input.orgId, clientId, companyId, name: input.name, email, phone: input.phone,
    }, select: { id: true } })).id;
  }
  async createImported(context: TransactionContext, input: ImportedLeadInput) {
    const tx = this.tx(context);
    const { source } = input;
    const { clientId } = await tx.project.findUniqueOrThrow({ where: { id: input.projectId }, select: { clientId: true } });
    const companyId = await this.organization(context, input.orgId, clientId, input.company);
    const personId = await this.contact(context, input, clientId, companyId);
    await tx.lead.create({ data: {
      id: input.id, orgId: input.orgId, projectId: input.projectId,
      campaignId: input.campaignId, adId: input.adId, origin: 'META', stage: 'NEW', position: input.position,
      name: input.name, personId, companyId,
      metaSource: { create: {
        accountId: source.accountId, formId: source.formId,
        campaignExternalId: source.campaign.externalId, campaignName: source.campaign.name,
        adSetExternalId: source.adSet.externalId, adSetName: source.adSet.name,
        adExternalId: source.ad.externalId, adName: source.ad.name,
        submittedAt: source.submittedAt, answers: source.answers as unknown as Prisma.InputJsonValue, answersOmitted: source.answersOmitted,
      } },
    } });
    await tx.metaLead.update({ where: { orgId_externalId: { orgId: input.orgId, externalId: input.externalId } }, data: { leadId: input.id } });
  }
  async partnerCampaignIds(context: TransactionContext, projectId: string, membershipId: string) {
    const links = await this.tx(context).partnerCampaign.findMany({
      where: { membershipId, campaign: { projectId } },
      select: { campaign: { select: { id: true, name: true } } },
    });
    return links.map((link) => link.campaign).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)).map((campaign) => campaign.id);
  }
  async campaignByTag(context: TransactionContext, projectId: string, tag: string, among?: readonly string[]) {
    const tx = this.tx(context);
    const scope = among ? { id: { in: [...among] } } : {};
    const byId = await tx.campaign.findFirst({ where: { projectId, externalId: tag.trim(), ...scope }, select: { id: true } });
    if (byId) return byId.id;
    const named = await tx.campaign.findMany({ where: { projectId, ...scope, name: { equals: tag.trim(), mode: 'insensitive' } }, select: { id: true, name: true } });
    const matches = named.filter((campaign) => sameCampaignName(campaign.name, tag));
    return matches.length === 1 ? matches[0].id : null;
  }
  async createWebsite(context: TransactionContext, input: WebsiteLeadInput) {
    const tx = this.tx(context);
    const { lead } = input;
    const { clientId } = await tx.project.findUniqueOrThrow({ where: { id: input.projectId }, select: { clientId: true } });
    const name = leadNameOf(lead);
    const companyId = await this.organization(context, input.orgId, clientId, lead.company);
    const personId = await this.contact(context, { orgId: input.orgId, name, email: lead.email, phone: lead.phone }, clientId, companyId);
    await tx.lead.create({ data: {
      id: input.id, orgId: input.orgId, projectId: input.projectId, campaignId: input.campaignId,
      origin: 'WEBSITE', stage: 'NEW', position: 0, name, personId, companyId,
      webSource: { create: {
        utmSource: lead.utmSource, utmMedium: lead.utmMedium, utmCampaign: lead.utmCampaign, utmContent: lead.utmContent, utmTerm: lead.utmTerm,
        pageUrl: lead.pageUrl, referrer: lead.referrer, submittedAt: input.submittedAt, answers: lead.answers as unknown as Prisma.InputJsonValue,
      } },
    } });
    await tx.metaLead.update({ where: { orgId_externalId: { orgId: input.orgId, externalId: `site:${input.projectId}:${lead.externalId}` } }, data: { leadId: input.id } });
  }
  async linkAttribution(context: TransactionContext, projectId: string) {
    const tx = this.tx(context);
    const campaigns = await tx.$queryRaw<Array<{ org_id: string }>>`
      UPDATE lead SET campaign_id = campaign.id, updated_at = now()
      FROM lead_meta_source source, campaign
      WHERE source.lead_id = lead.id AND lead.project_id = ${projectId} AND lead.origin = 'META' AND lead.campaign_id IS NULL
        AND campaign.project_id = ${projectId} AND campaign.channel = 'META' AND campaign.external_id = source.campaign_external_id
      RETURNING lead.org_id`;
    const ads = await tx.$queryRaw<Array<{ org_id: string }>>`
      UPDATE lead SET ad_id = ad.id, updated_at = now()
      FROM lead_meta_source source, ad, ad_set, campaign
      WHERE source.lead_id = lead.id AND lead.project_id = ${projectId} AND lead.origin = 'META' AND lead.ad_id IS NULL
        AND ad.external_id = source.ad_external_id AND ad.ad_set_id = ad_set.id AND ad_set.campaign_id = campaign.id
        AND campaign.project_id = ${projectId} AND campaign.channel = 'META'
      RETURNING lead.org_id`;
    const tagged = await linkTaggedAds(tx, projectId);
    const orgIds = new Set([...campaigns, ...ads].map((row) => row.org_id).concat(tagged));
    return [...orgIds].map((orgId) => ({ orgId, projectId }));
  }
  async linkTaggedAds(context: TransactionContext, projectId: string): Promise<void> {
    await linkTaggedAds(this.tx(context), projectId);
  }
}
