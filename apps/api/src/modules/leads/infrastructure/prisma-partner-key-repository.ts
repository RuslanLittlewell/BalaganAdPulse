import type { Prisma, PrismaClient } from '@prisma/client';
import type { TransactionContext } from '#shared/application/index.js';
import type { PrismaUnitOfWork } from '#shared/infrastructure/prisma-unit-of-work.js';
import type { PartnerKeyRepository } from '../application/partner-intake-use-cases.js';
import type { PartnerWebsiteKey, WebsiteKey } from '../domain/website-intake.js';

const SHOWN = { key: true, allowedSites: true, createdAt: true, rotatedAt: true } as const;

export class PrismaPartnerKeyRepository implements PartnerKeyRepository {
  constructor(private readonly prisma: PrismaClient, private readonly unitOfWork: PrismaUnitOfWork<Prisma.TransactionClient>) {}

  private client(context?: TransactionContext): Prisma.TransactionClient | PrismaClient {
    return context ? this.unitOfWork.clientFor<Prisma.TransactionClient>(context) : this.prisma;
  }

  async listPartners(orgId: string, projectId: string): Promise<PartnerWebsiteKey[]> {
    const rows = await this.prisma.membership.findMany({
      where: { orgId, role: 'PARTNER', status: 'ACTIVE', partnerCampaigns: { some: { campaign: { projectId } } } },
      select: { id: true, user: { select: { name: true } }, partnerIntakeKey: { select: SHOWN } },
    });
    return rows
      .map((row) => ({ membershipId: row.id, name: row.user.name, key: row.partnerIntakeKey }))
      .sort((a, b) => a.name.localeCompare(b.name) || a.membershipId.localeCompare(b.membershipId));
  }

  async partnerName(orgId: string, projectId: string, membershipId: string): Promise<string | null> {
    const row = await this.prisma.membership.findFirst({
      where: { id: membershipId, orgId, role: 'PARTNER', status: 'ACTIVE', partnerCampaigns: { some: { campaign: { projectId } } } },
      select: { user: { select: { name: true } } },
    });
    return row?.user.name ?? null;
  }

  find(membershipId: string, context?: TransactionContext): Promise<WebsiteKey | null> {
    return this.client(context).partnerIntakeKey.findUnique({ where: { membershipId }, select: SHOWN });
  }

  create(context: TransactionContext, input: { id: string; membershipId: string; key: string }): Promise<WebsiteKey> {
    return this.client(context).partnerIntakeKey.create({ data: input, select: SHOWN });
  }

  rotate(context: TransactionContext, membershipId: string, key: string): Promise<WebsiteKey> {
    return this.client(context).partnerIntakeKey.update({ where: { membershipId }, data: { key, rotatedAt: new Date() }, select: SHOWN });
  }

  setSites(context: TransactionContext, membershipId: string, sites: string[]): Promise<WebsiteKey> {
    return this.client(context).partnerIntakeKey.update({ where: { membershipId }, data: { allowedSites: sites }, select: SHOWN });
  }

  async remove(context: TransactionContext, membershipId: string): Promise<void> {
    await this.client(context).partnerIntakeKey.delete({ where: { membershipId } });
  }
}
