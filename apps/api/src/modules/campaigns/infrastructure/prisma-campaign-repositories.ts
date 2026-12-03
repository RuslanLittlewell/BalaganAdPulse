import type { PrismaClient } from "@prisma/client";
import type { ActorContext } from "#shared/application/index.js";
import { getObject } from "#shared/infrastructure/storage.js";
import type { Ad, AdSet, Campaign, Channel, KpiTarget, ProjectKpi } from "../domain/hierarchy.js";
import type {
  AdRepository, AdSetRepository, CampaignRepository, CreativeRepository, CreativeStorage, ProjectReach, ReachableProject,
} from "../application/ports.js";
import { reachableCampaigns } from '#shared/infrastructure/partner-reach.js';
import { reachableProjects } from "#shared/infrastructure/project-reach.js";

type StoredKpi = { kpiMetric: string | null; kpiTarget: { toFixed(digits: number): string } | null; kpiResultType: string | null };

function kpiOf({ kpiMetric, kpiTarget, kpiResultType }: StoredKpi): KpiTarget | null {
  if (!kpiMetric || !kpiTarget) return null;
  const kpi = { metric: kpiMetric, target: kpiTarget.toFixed(4) };
  return kpiResultType ? { ...kpi, resultType: kpiResultType } : kpi;
}

type StoredProjectKpi = {
  metric: string;
  target: { toFixed(digits: number): string };
  name: string | null;
  value: { toFixed(digits: number): string } | null;
  enabled: boolean;
  resultType: string | null;
  channel: Channel | null;
  sourceAccountId: string | null;
};

const projectKpiOf = (row: StoredProjectKpi): ProjectKpi | null => {
  const account = row.channel && row.sourceAccountId ? { channel: row.channel, accountId: row.sourceAccountId } : null;
  const kpi = { metric: row.metric, target: row.target.toFixed(4), enabled: row.enabled, account };
  if (kpi.metric !== "MANUAL") return row.resultType ? { ...kpi, resultType: row.resultType } : kpi;
  return row.name != null && row.value ? { ...kpi, name: row.name, value: row.value.toFixed(4) } : null;
};

const toCampaign = (row: StoredKpi & {
  id: string; projectId: string; name: string; channel: string; status: string;
  objective: string | null; externalId: string | null; sourceAccountId: string | null; position: number;
  project?: { budgetCurrency: string | null };
}): Campaign => ({
  currency: row.project?.budgetCurrency ?? null,
  id: row.id,
  projectId: row.projectId,
  name: row.name,
  channel: row.channel as Campaign["channel"],
  status: row.status as Campaign["status"],
  objective: row.objective,
  externalId: row.externalId,
  sourceAccountId: row.sourceAccountId,
  position: row.position,
  kpi: kpiOf(row),
});

export class PrismaCampaignRepository implements CampaignRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findReachable(actor: ActorContext, id: string): Promise<Campaign | null> {
    const row = await this.prisma.campaign.findFirst({
      where: { AND: [{ id }, reachableCampaigns(actor)] },
    });
    return row && { ...toCampaign(row), ...(actor.role === "PARTNER" ? { kpi: null } : {}) };
  }

  async listReachableByProject(actor: ActorContext, projectId: string): Promise<Campaign[]> {
    const rows = await this.prisma.campaign.findMany({
      where: { projectId, ...reachableCampaigns(actor) },
      orderBy: { position: "asc" },
    });
    return rows.map(row => ({ ...toCampaign(row), ...(actor.role === "PARTNER" ? { kpi: null } : {}) }));
  }

  async listReachable(actor: ActorContext): Promise<Campaign[]> {
    const rows = await this.prisma.campaign.findMany({
      where: reachableCampaigns(actor),
      include: { project: { select: { budgetCurrency: true } } },
      orderBy: [{ projectId: "asc" }, { position: "asc" }],
    });
    return rows.map(row => ({ ...toCampaign(row), ...(actor.role === "PARTNER" ? { kpi: null } : {}) }));
  }
}

export class PrismaAdSetRepository implements AdSetRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listByCampaign(campaignId: string): Promise<AdSet[]> {
    const rows = await this.prisma.adSet.findMany({
      where: { campaignId }, orderBy: { position: "asc" },
    });
    return rows.map((row) => ({ ...row, status: row.status as AdSet["status"] }));
  }

  async findById(id: string): Promise<AdSet | null> {
    const row = await this.prisma.adSet.findUnique({ where: { id } });
    return row && { ...row, status: row.status as AdSet["status"] };
  }
}

export class PrismaAdRepository implements AdRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listByAdSet(adSetId: string): Promise<Ad[]> {
    const rows = await this.prisma.ad.findMany({
      where: { adSetId }, orderBy: { position: "asc" },
    });
    return rows.map((row) => ({ ...row, status: row.status as Ad["status"] }));
  }
}

export class PrismaCreativeRepository implements CreativeRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findFile(
    actor: ActorContext,
    id: string,
    part: "file" | "poster",
  ): Promise<{ key: string; contentType: string } | null> {
    const row = await this.prisma.adCreative.findFirst({
      where: { id, ad: { adSet: { campaign: reachableCampaigns(actor) } } },
    });
    if (!row) return null;
    const key = part === "file" ? row.fileKey : row.posterKey;
    if (!key) return null;
    const contentType = part === "file" ? row.contentType : row.posterContentType;
    return { key, contentType: contentType ?? "application/octet-stream" };
  }
}

export class S3CreativeStorage implements CreativeStorage {
  read(key: string) {
    return getObject(key);
  }
}

export class PrismaProjectReach implements ProjectReach {
  constructor(private readonly prisma: PrismaClient) {}

  async isReachable(actor: ActorContext, projectId: string): Promise<boolean> {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, ...reachableProjects(actor) }, select: { id: true },
    });
    return project !== null;
  }

  async listReachable(actor: ActorContext, kpiMonth: Date): Promise<ReachableProject[]> {
    const projects = await this.prisma.project.findMany({
      where: reachableProjects(actor),
      select: {
        id: true,
        kpiTracked: true,
        kpiMonths: {
          where: { month: { lte: kpiMonth } },
          orderBy: { month: "desc" },
          take: 1,
          select: {
            kpis: {
              select: { metric: true, target: true, name: true, value: true, enabled: true, resultType: true, channel: true, sourceAccountId: true },
              orderBy: { position: "asc" },
            },
          },
        },
      },
      orderBy: { position: "asc" },
    });
    return projects.map((project) => ({
      id: project.id,
      kpis: actor.role !== "PARTNER" && project.kpiTracked
        ? (project.kpiMonths[0]?.kpis ?? []).flatMap((kpi) => projectKpiOf(kpi) ?? [])
        : [],
    }));
  }
}
