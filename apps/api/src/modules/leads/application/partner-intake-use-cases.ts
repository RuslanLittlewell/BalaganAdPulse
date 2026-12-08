import { can, type Action } from '@adpulse/access-policy';
import { AppError } from '#shared/domain/index.js';
import type { ActorContext, IdGenerator, TransactionContext, UnitOfWork } from '#shared/application/index.js';
import type { AuditWriter } from '#modules/audit/index.js';
import { WEBSITE_SITE_LIMIT, hostOf, type PartnerWebsiteKey, type WebsiteKey } from '../domain/website-intake.js';
import type { WebsiteKeySource, WebsiteProjectReach } from './website-intake-use-cases.js';

export interface PartnerKeyRepository {
  listPartners(orgId: string, projectId: string): Promise<PartnerWebsiteKey[]>;
  partnerName(orgId: string, projectId: string, membershipId: string): Promise<string | null>;
  find(membershipId: string, context?: TransactionContext): Promise<WebsiteKey | null>;
  create(context: TransactionContext, input: { id: string; membershipId: string; key: string }): Promise<WebsiteKey>;
  rotate(context: TransactionContext, membershipId: string, key: string): Promise<WebsiteKey>;
  setSites(context: TransactionContext, membershipId: string, sites: string[]): Promise<WebsiteKey>;
  remove(context: TransactionContext, membershipId: string): Promise<void>;
}

export function createPartnerIntakeUseCases(d: {
  keys: PartnerKeyRepository;
  projects: WebsiteProjectReach;
  tokens: WebsiteKeySource;
  ids: IdGenerator;
  audit: AuditWriter;
  unitOfWork: UnitOfWork;
}) {
  const partnerOf = async (actor: ActorContext, projectId: string, membershipId: string, action: Action) => {
    const project = await d.projects.findReachable(actor, projectId);
    if (!project || !can(actor, action, 'partner')) throw new AppError('not-found', 'Partner not found');
    const name = await d.keys.partnerName(actor.orgId, project.id, membershipId);
    if (name === null) throw new AppError('not-found', 'Partner not found');
    return { project, name };
  };
  const record = (context: TransactionContext, actor: ActorContext, target: { project: { id: string; clientId: string }; name: string }, summary: string, change: string) =>
    d.audit.append(context, { action: 'UPDATE', entityType: 'project', entityId: target.project.id, clientId: target.project.clientId, projectId: target.project.id, summary, changes: { partnerWebsiteKey: change } }, actor);

  return {
    async list(actor: ActorContext, projectId: string): Promise<PartnerWebsiteKey[]> {
      const project = await d.projects.findReachable(actor, projectId);
      if (!project || !can(actor, 'read', 'partner')) throw new AppError('not-found', 'Project not found');
      return d.keys.listPartners(actor.orgId, project.id);
    },

    async create(actor: ActorContext, projectId: string, membershipId: string): Promise<{ key: WebsiteKey; created: boolean }> {
      const target = await partnerOf(actor, projectId, membershipId, 'create');
      return d.unitOfWork.run(async (context) => {
        const existing = await d.keys.find(membershipId, context);
        if (existing) return { key: existing, created: false };
        const key = await d.keys.create(context, { id: d.ids.generate(), membershipId, key: d.tokens.issue() });
        await record(context, actor, target, `Created a website key for partner “${target.name}”`, 'created');
        return { key, created: true };
      });
    },

    async rotate(actor: ActorContext, projectId: string, membershipId: string): Promise<WebsiteKey> {
      const target = await partnerOf(actor, projectId, membershipId, 'update');
      return d.unitOfWork.run(async (context) => {
        if (!(await d.keys.find(membershipId, context))) throw new AppError('not-found', 'Website key not found');
        const rotated = await d.keys.rotate(context, membershipId, d.tokens.issue());
        await record(context, actor, target, `Replaced the website key of partner “${target.name}”`, 'replaced');
        return rotated;
      });
    },

    async allowSites(actor: ActorContext, projectId: string, membershipId: string, sites: readonly string[]): Promise<WebsiteKey> {
      const target = await partnerOf(actor, projectId, membershipId, 'update');
      const hosts = [...new Set(sites.map((site) => hostOf(site)))];
      if (hosts.includes(null)) throw new AppError('validation', 'A site must be a valid host name');
      if (hosts.length > WEBSITE_SITE_LIMIT) throw new AppError('validation', `A key allows at most ${WEBSITE_SITE_LIMIT} sites`);
      return d.unitOfWork.run(async (context) => {
        if (!(await d.keys.find(membershipId, context))) throw new AppError('not-found', 'Website key not found');
        const updated = await d.keys.setSites(context, membershipId, hosts as string[]);
        await record(context, actor, target, `Changed the sites allowed to send leads for partner “${target.name}”`, 'sites');
        return updated;
      });
    },

    async remove(actor: ActorContext, projectId: string, membershipId: string): Promise<void> {
      const target = await partnerOf(actor, projectId, membershipId, 'delete');
      await d.unitOfWork.run(async (context) => {
        if (!(await d.keys.find(membershipId, context))) throw new AppError('not-found', 'Website key not found');
        await d.keys.remove(context, membershipId);
        await record(context, actor, target, `Removed the website key of partner “${target.name}”`, 'removed');
      });
    },
  };
}

export type PartnerIntakeUseCases = ReturnType<typeof createPartnerIntakeUseCases>;
