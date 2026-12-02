import { Prisma, type PrismaClient } from '@prisma/client';
import type { ActorContext, TransactionContext } from '#shared/application/index.js';
import type { PrismaUnitOfWork } from '#shared/infrastructure/prisma-unit-of-work.js';
import type { LeadRepository } from '../application/ports.js';
import { boardColumns, DEFAULT_Q_COLUMN, emptyStageCounts, foldBoardStageCounts, placementOf, stageNamesOf, type ArrivalWindow, type LeadAnswer, type LeadColumnRecord, type LeadRecord, type LeadStage, type ProjectCrmFigures, type ProjectStageCounts } from '../domain/lead.js';
import { customValuesOf, isOptionColor } from '../domain/lead-field.js';
import { visibleLeads } from '#shared/infrastructure/partner-reach.js';
import { reachableProjects } from '#shared/infrastructure/project-reach.js';

const leadInclude = {
  ad:{select:{id:true,name:true,externalId:true}},
  project:{select:{id:true,clientId:true,name:true}},
  assignee:{select:{id:true,user:{select:{name:true,image:true}}}},
  metaSource:true,
  webSource:true,
  person:{select:{id:true,name:true,phone:true,email:true,telegram:true,messenger:true}},
  company:{select:{id:true,name:true,website:true}},
} satisfies Prisma.LeadInclude;
type LeadRow = Prisma.LeadGetPayload<{include:typeof leadInclude}>;
const columnInclude = {project:{select:{clientId:true}}} satisfies Prisma.LeadColumnInclude;
const arrivedIn = ({start, end}: ArrivalWindow): Prisma.LeadWhereInput => ({
  OR:[{metaSource:{is:{submittedAt:{gte:start, lt:end}}}}, {webSource:{is:{submittedAt:{gte:start, lt:end}}}}, {metaSource:{is:null}, webSource:{is:null}, createdAt:{gte:start, lt:end}}],
});
type ColumnRow = Prisma.LeadColumnGetPayload<{include:typeof columnInclude}>;
const toColumnRecord = ({project, color, ...column}: ColumnRow): LeadColumnRecord => ({...column, color:isOptionColor(color) ? color : 'gray', clientId:project.clientId});

function toLeadRecord({metaSource, webSource, columnId, assignee, amount, customValues, ...lead}: LeadRow): LeadRecord {
  return {...lead, customValues:customValuesOf(customValues), amount:amount === null ? null : amount.toFixed(4), assignee:assignee&&{id:assignee.id,name:assignee.user.name,image:assignee.user.image}, stage: lead.stage ?? columnId ?? 'NEW', metaSource: metaSource && {
    accountId:metaSource.accountId, formId:metaSource.formId,
    campaign:{externalId:metaSource.campaignExternalId, name:metaSource.campaignName},
    adSet:{externalId:metaSource.adSetExternalId, name:metaSource.adSetName},
    ad:{externalId:metaSource.adExternalId, name:metaSource.adName},
    submittedAt:metaSource.submittedAt, answers:metaSource.answers as unknown as LeadAnswer[], answersOmitted:metaSource.answersOmitted,
  }, webSource: webSource && {
    utmSource:webSource.utmSource, utmMedium:webSource.utmMedium, utmCampaign:webSource.utmCampaign, utmContent:webSource.utmContent, utmTerm:webSource.utmTerm,
    pageUrl:webSource.pageUrl, referrer:webSource.referrer, submittedAt:webSource.submittedAt, answers:webSource.answers as unknown as LeadAnswer[],
  }};
}

export class PrismaLeadRepository implements LeadRepository {
  constructor(private readonly prisma: PrismaClient, private readonly uow: PrismaUnitOfWork<Prisma.TransactionClient>) {}
  async boards(actor: ActorContext) {
    const projects = await this.prisma.project.findMany({
      where:reachableProjects(actor),
      select:{id:true, name:true, clientId:true, campaignCrm:true, qColumn:true, client:{select:{name:true}}},
      orderBy:[{client:{name:'asc'}}, {clientId:'asc'}, {position:'asc'}, {id:'asc'}],
    });
    return projects.map(project => ({key:project.id, label:project.name, clientId:project.clientId, clientName:project.client.name, campaignCrm:project.campaignCrm, qColumn:project.qColumn ?? DEFAULT_Q_COLUMN}));
  }
  async reaches(actor: ActorContext, board: string) {
    return (await this.prisma.project.count({where:{AND:[{id:board}, reachableProjects(actor)]}})) > 0;
  }
  async clientOf(board: string) {
    return (await this.prisma.project.findUniqueOrThrow({where:{id:board}, select:{clientId:true}})).clientId;
  }
  async campaignInProject(campaignId: string, projectId: string) {
    return (await this.prisma.campaign.count({where:{id:campaignId, projectId}})) > 0;
  }
  async assignees(actor: ActorContext, board: string) {
    const rows = await this.prisma.membership.findMany({
      where: { orgId: actor.orgId, status: 'ACTIVE', role: 'PARTNER', partnerCampaigns: { some: { campaignId: { in: [...(actor.partner?.campaignIds ?? [])] }, campaign: { projectId: board } } } },
      select: { id: true, user: { select: { name: true, image: true } } }, orderBy: { createdAt: 'asc' },
    });
    return rows.map(({id, user}) => ({id, ...user, status:'ACTIVE' as const}));
  }
  async assigneeReachesBoard(actor: ActorContext, membershipId: string, board: string) {
    const access = {OR:[{projectId:board},{projectId:null, client:{projects:{some:{id:board}}}}]};
    return (await this.prisma.membership.count({where:{id:membershipId,orgId:actor.orgId,status:'ACTIVE',...(actor.role==='PARTNER' ? {role:'PARTNER',partnerCampaigns:{some:{campaignId:{in:[...(actor.partner?.campaignIds ?? [])]}}}} : {OR:[{access:{some:access}},{role:'PARTNER',partnerCampaigns:{some:{campaign:{projectId:board}}}}]})}})) > 0;
  }
  async list(actor: ActorContext, board: string, context?: TransactionContext) {
    const rows = await (context ? this.uow.clientFor<Prisma.TransactionClient>(context) : this.prisma).lead.findMany({where:{...visibleLeads(actor), projectId:board},include:leadInclude,orderBy:[{stage:{sort:'asc',nulls:'last'}},{column:{position:'asc'}},{position:'asc'},{id:'asc'}]});
    return rows.map(toLeadRecord);
  }
  async lock(context: TransactionContext, actor: ActorContext, board: string) {
    await this.uow.clientFor<Prisma.TransactionClient>(context).$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${actor.orgId + ':' + board}, 0))`;
  }
  async create(context: TransactionContext, {stage, ...input}: Parameters<LeadRepository['create']>[1]) {
    return toLeadRecord(await this.uow.clientFor<Prisma.TransactionClient>(context).lead.create({data:{...input,...placementOf(stage)},include:leadInclude}));
  }
  async update(context: TransactionContext, id: string, {stage, ...input}: Parameters<LeadRepository['update']>[2]) {
    return toLeadRecord(await this.uow.clientFor<Prisma.TransactionClient>(context).lead.update({where:{id},data:{...input,...(stage === undefined ? {} : placementOf(stage))},include:leadInclude}));
  }
  async dependents(context: TransactionContext, id: string) {
    const tx = this.uow.clientFor<Prisma.TransactionClient>(context);
    const where = {leadId:id};
    const [tasks, notes, files] = await Promise.all([tx.task.count({where}), tx.leadNote.count({where}), tx.leadFile.count({where})]);
    return {tasks, notes, files};
  }
  async delete(context: TransactionContext, id: string) {
    const tx = this.uow.clientFor<Prisma.TransactionClient>(context);
    const files = await tx.leadFile.findMany({where:{leadId:id}, select:{storageKey:true}});
    await tx.lead.delete({where:{id}});
    return files.map(file => file.storageKey);
  }
  async history(orgId: string, leadId: string) {
    const [rows, source] = await Promise.all([
      this.prisma.auditEvent.findMany({
        where:{orgId, entityType:'lead', entityId:leadId},
        select:{id:true, action:true, actorName:true, createdAt:true, changes:true},
        orderBy:[{createdAt:'asc'}, {id:'asc'}],
      }),
      this.prisma.leadMetaSource.findUnique({where:{leadId}, select:{submittedAt:true}}),
    ]);
    const events = rows.flatMap(({action, ...event}) =>
      action === 'CREATE' || action === 'UPDATE' || action === 'DELETE' ? [{...event, action}] : []);
    return {events, importedAt:source?.submittedAt ?? null};
  }
  async campaignNames(ids: readonly string[]) {
    if (ids.length === 0) return new Map<string, string>();
    const campaigns = await this.prisma.campaign.findMany({where:{id:{in:[...ids]}}, select:{id:true, name:true}});
    return new Map(campaigns.map(campaign => [campaign.id, campaign.name]));
  }
  async leadOnBoard(actor: ActorContext, board: string, id: string) {
    const lead = await this.prisma.lead.findFirst({where:{id, ...visibleLeads(actor), projectId:board}, select:{id:true, name:true, projectId:true, project:{select:{clientId:true}}}});
    return lead && {id:lead.id, name:lead.name, projectId:lead.projectId, clientId:lead.project.clientId};
  }
  async columns(actor: ActorContext, board: string, context?: TransactionContext) {
    const rows = await (context ? this.uow.clientFor<Prisma.TransactionClient>(context) : this.prisma).leadColumn.findMany({where:{orgId:actor.orgId, projectId:board},include:columnInclude,orderBy:[{afterStage:{sort:'asc',nulls:'first'}},{position:'asc'},{id:'asc'}]});
    return rows.map(toColumnRecord);
  }
  async createColumn(context: TransactionContext, input: Parameters<LeadRepository['createColumn']>[1]) {
    return toColumnRecord(await this.uow.clientFor<Prisma.TransactionClient>(context).leadColumn.create({data:input,include:columnInclude}));
  }
  async updateColumn(context: TransactionContext, id: string, input: Parameters<LeadRepository['updateColumn']>[2]) {
    return toColumnRecord(await this.uow.clientFor<Prisma.TransactionClient>(context).leadColumn.update({where:{id},data:input,include:columnInclude}));
  }
  async deleteColumn(context: TransactionContext, id: string) {
    await this.uow.clientFor<Prisma.TransactionClient>(context).leadColumn.delete({where:{id}});
  }
  async stageNaming(board: string, context?: TransactionContext) {
    const project = await (context ? this.uow.clientFor<Prisma.TransactionClient>(context) : this.prisma).project.findUniqueOrThrow({where:{id:board}, select:{clientId:true, stageNames:{select:{stage:true, name:true}}}});
    return {clientId:project.clientId, names:stageNamesOf(project.stageNames)};
  }
  async setCampaignCrm(context: TransactionContext, board: string, enabled: boolean) {
    const projects = this.uow.clientFor<Prisma.TransactionClient>(context).project;
    const before = await projects.findUniqueOrThrow({where:{id:board}, select:{clientId:true, campaignCrm:true}});
    await projects.update({where:{id:board}, data:{campaignCrm:enabled}});
    return before;
  }
  async nameStage(context: TransactionContext, board: string, stage: LeadStage, name: string | null) {
    const names = this.uow.clientFor<Prisma.TransactionClient>(context).leadStageName;
    if (name === null) await names.deleteMany({where:{projectId:board, stage}});
    else await names.upsert({where:{projectId_stage:{projectId:board, stage}}, create:{projectId:board, stage, name}, update:{name}});
  }
  async projectStageCounts(actor: ActorContext, window: ArrivalWindow) {
    const groups = await this.prisma.lead.groupBy({
      by:['projectId','stage'],
      where:{...visibleLeads(actor), stage:{not:null}, AND:[arrivedIn(window)]},
      _count:{_all:true},
    });
    const projects = new Map<string, ProjectStageCounts>();
    for (const group of groups) {
      if (!group.stage) continue;
      const row = projects.get(group.projectId) ?? {projectId:group.projectId, ...emptyStageCounts()};
      row[group.stage] = group._count._all;
      projects.set(group.projectId, row);
    }
    return [...projects.values()].sort((a, b) => a.projectId.localeCompare(b.projectId));
  }
  async projectCrmFigures(actor: ActorContext, window: ArrivalWindow) {
    const [projects, columns, groups] = await Promise.all([
      this.prisma.project.findMany({where:reachableProjects(actor), select:{id:true, qColumn:true}}),
      this.prisma.leadColumn.findMany({where:{project:reachableProjects(actor)}, include:columnInclude}),
      this.prisma.lead.groupBy({
        by:['projectId','campaignId','stage','columnId'],
        where:{...visibleLeads(actor), AND:[arrivedIn(window)]},
        _count:{_all:true},
        _sum:{amount:true},
      }),
    ]);
    const zero = () => new Prisma.Decimal(0);
    const reached = new Map(projects.map(project => {
      const custom = columns.filter(column => column.projectId === project.id).map(toColumnRecord);
      const order = boardColumns(custom).map(column => column.id);
      const from = order.indexOf(project.qColumn ?? DEFAULT_Q_COLUMN);
      return [project.id, {q:new Set(order.slice(from === -1 ? order.indexOf(DEFAULT_Q_COLUMN) : from)), success:new Set(custom.filter(column => column.success).map(column => column.id))}] as const;
    }));
    type Sum = {qLeads:number; clients:number; sales:Prisma.Decimal};
    const rows = new Map<string, Sum & {campaigns:Map<string, Sum>}>();
    for (const [id, {success}] of reached) if (success.size > 0) rows.set(id, {qLeads:0, clients:0, sales:zero(), campaigns:new Map()});
    for (const group of groups) {
      const rule = reached.get(group.projectId);
      if (!rule) continue;
      const key = group.stage ?? group.columnId;
      const isQ = key !== null && rule.q.has(key);
      const isClient = group.columnId !== null && rule.success.has(group.columnId);
      if (!isQ && !isClient) continue;
      const count = group._count._all;
      const sales = isClient ? group._sum.amount ?? zero() : zero();
      const row = rows.get(group.projectId) ?? {qLeads:0, clients:0, sales:zero(), campaigns:new Map()};
      rows.set(group.projectId, row);
      const add = (target: Sum) => { if (isQ) target.qLeads += count; if (isClient) { target.clients += count; target.sales = target.sales.plus(sales); } };
      add(row);
      if (group.campaignId) {
        const campaign = row.campaigns.get(group.campaignId) ?? {qLeads:0, clients:0, sales:zero()};
        row.campaigns.set(group.campaignId, campaign);
        add(campaign);
      }
    }
    const shown = (figures: Sum) => ({qLeads:figures.qLeads, clients:figures.clients, sales:figures.sales.toFixed(4)});
    return [...rows].map(([projectId, row]): ProjectCrmFigures => ({
      projectId, ...shown(row), hasSuccessColumn:(reached.get(projectId)?.success.size ?? 0) > 0,
      campaigns:[...row.campaigns].map(([campaignId, figures]) => ({campaignId, ...shown(figures)})),
    })).sort((a, b) => a.projectId.localeCompare(b.projectId));
  }
  async setQColumn(context: TransactionContext, board: string, column: string) {
    const projects = this.uow.clientFor<Prisma.TransactionClient>(context).project;
    const before = await projects.findUniqueOrThrow({where:{id:board}, select:{clientId:true, qColumn:true}});
    await projects.update({where:{id:board}, data:{qColumn:column}});
    return {clientId:before.clientId, qColumn:before.qColumn ?? DEFAULT_Q_COLUMN};
  }
  async boardStageCounts(actor: ActorContext, board: string, window: ArrivalWindow) {
    const groups = await this.prisma.lead.groupBy({
      by:['campaignId','adId','stage'],
      where:{...visibleLeads(actor), projectId:board, stage:{not:null}, AND:[arrivedIn(window)]},
      _count:{_all:true},
    });
    const counted = groups.flatMap(({campaignId, adId, stage, _count}) => stage ? [{campaignId, adId, stage, count:_count._all}] : []);
    const adIds = [...new Set(counted.flatMap(({adId}) => adId ? [adId] : []))];
    const ads = adIds.length === 0 ? [] : await this.prisma.ad.findMany({where:{id:{in:adIds}}, select:{id:true, adSetId:true}});
    return foldBoardStageCounts(counted, new Map(ads.map(ad => [ad.id, ad.adSetId])));
  }
}
