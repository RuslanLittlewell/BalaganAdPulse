import { Prisma, type PrismaClient } from "@prisma/client";
import { AppError } from "#shared/domain/index.js";
import type { TransactionContext } from "#shared/application/index.js";
import type { PrismaUnitOfWork } from "#shared/infrastructure/prisma-unit-of-work.js";
import type { StepFacts } from "#modules/onboarding/index.js";
import type { OrganizationMember } from "../application/ports.js";
import type { OrganizationRecord, StepTrail } from "../domain/organization.js";
import type { NewOrganization, OrganizationChange, OrganizationRegistry } from "../application/ports.js";

const summary = {
  id: true,
  name: true,
  slug: true,
  status: true,
  tariff: true,
  trialEndsAt: true,
  createdAt: true,
  kpiTarget: true,
  _count: { select: { members: { where: { status: "ACTIVE" } } } },
  invites: {
    where: { registrationType: "EMPLOYEE", role: "ADMIN", createdById: null },
    orderBy: { createdAt: "asc" },
    take: 1,
    select: { email: true, code: true, usedAt: true, revokedAt: true, expiresAt: true },
  },
} satisfies Prisma.OrganizationSelect;

type SummaryRow = Prisma.OrganizationGetPayload<{ select: typeof summary }>;

const STAFF_ROLES = ["ADMIN", "MANAGER", "GUEST"] as const;

interface Measures {
  readonly clients: ReadonlyMap<string, number>;
  readonly projects: ReadonlyMap<string, { projects: number; adAccounts: number }>;
  readonly invites: ReadonlyMap<string, number>;
  readonly staff: ReadonlyMap<string, number>;
  readonly telegramAdmins: ReadonlySet<string>;
  readonly skippedSteps: ReadonlyMap<string, ReadonlySet<string>>;
  readonly stepTrails: ReadonlyMap<string, ReadonlyMap<string, StepTrail>>;
  readonly lastActive: ReadonlyMap<string, Date>;
}

function toRecord(row: SummaryRow, measures: Measures): OrganizationRecord {
  const facts: StepFacts = {
    clients: measures.clients.get(row.id) ?? 0,
    projects: measures.projects.get(row.id)?.projects ?? 0,
    adAccounts: measures.projects.get(row.id)?.adAccounts ?? 0,
    otherStaff: Math.max((measures.staff.get(row.id) ?? 0) - 1, 0),
    pendingEmployeeInvites: measures.invites.get(row.id) ?? 0,
    kpiTarget: row.kpiTarget !== null,
    telegramLinked: measures.telegramAdmins.has(row.id),
    profileFilled: false,
  };
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    status: row.status,
    tariff: row.tariff,
    trialEndsAt: row.trialEndsAt,
    activeMembers: row._count.members,
    createdAt: row.createdAt,
    firstAdminInvitation: row.invites[0] ?? null,
    onboardingFacts: facts,
    skippedSteps: measures.skippedSteps.get(row.id) ?? new Set(),
    stepTrails: measures.stepTrails.get(row.id) ?? new Map(),
    lastActiveAt: measures.lastActive.get(row.id) ?? null,
  };
}

export class PrismaOrganizationRegistry implements OrganizationRegistry {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly unitOfWork: PrismaUnitOfWork<Prisma.TransactionClient>,
  ) {}

  private client(context: TransactionContext): Prisma.TransactionClient {
    return this.unitOfWork.clientFor<Prisma.TransactionClient>(context);
  }

  private async measure(ids: readonly string[], now: Date): Promise<Measures> {
    const [clients, projectRows, invites, members, skips, opens, reminders] = await Promise.all([
      this.prisma.client.groupBy({ by: ["orgId"], where: { orgId: { in: [...ids] } }, _count: { _all: true } }),
      this.prisma.$queryRaw<{ orgId: string; projects: number; adAccounts: number }[]>`
        SELECT c."org_id" AS "orgId",
               COUNT(DISTINCT p."id")::int AS "projects",
               COUNT(pi."id")::int AS "adAccounts"
        FROM "client" c
        JOIN "project" p ON p."client_id" = c."id"
        LEFT JOIN "project_integration" pi ON pi."project_id" = p."id"
        WHERE c."org_id" IN (${Prisma.join([...ids])})
        GROUP BY c."org_id"`,
      this.prisma.invite.groupBy({
        by: ["orgId"],
        where: {
          orgId: { in: [...ids] },
          registrationType: "EMPLOYEE",
          usedAt: null,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        _count: { _all: true },
      }),
      this.prisma.membership.findMany({
        where: { orgId: { in: [...ids] }, status: "ACTIVE" },
        select: {
          orgId: true,
          role: true,
          user: { select: { lastActiveAt: true } },
          telegramLink: { select: { membershipId: true } },
        },
      }),
      this.prisma.onboardingSkip.findMany({
        where: { membership: { orgId: { in: [...ids] }, role: "ADMIN", status: "ACTIVE" } },
        select: { step: true, membership: { select: { orgId: true } } },
      }),
      this.prisma.onboardingStepOpen.findMany({
        where: { membership: { orgId: { in: [...ids] }, role: "ADMIN", status: "ACTIVE" } },
        select: { step: true, membership: { select: { orgId: true } } },
      }),
      this.prisma.onboardingReminder.findMany({
        where: { membership: { orgId: { in: [...ids] }, role: "ADMIN", status: "ACTIVE" } },
        select: { step: true, lastSentAt: true, sentCount: true, membership: { select: { orgId: true } } },
      }),
    ]);
    const stepTrails = new Map<string, Map<string, StepTrail>>();
    const trailOf = (orgId: string, step: string): StepTrail =>
      stepTrails.get(orgId)?.get(step) ?? { opened: false, remindedAt: null, reminders: 0 };
    const setTrail = (orgId: string, step: string, trail: StepTrail) => {
      const steps = stepTrails.get(orgId) ?? new Map<string, StepTrail>();
      steps.set(step, trail);
      stepTrails.set(orgId, steps);
    };
    for (const open of opens) {
      setTrail(open.membership.orgId, open.step, { ...trailOf(open.membership.orgId, open.step), opened: true });
    }
    for (const reminder of reminders) {
      const orgId = reminder.membership.orgId;
      const known = trailOf(orgId, reminder.step);
      setTrail(orgId, reminder.step, {
        ...known,
        remindedAt: known.remindedAt && known.remindedAt > reminder.lastSentAt ? known.remindedAt : reminder.lastSentAt,
        reminders: Math.max(known.reminders, reminder.sentCount),
      });
    }
    const skippedSteps = new Map<string, Set<string>>();
    for (const skip of skips) {
      const steps = skippedSteps.get(skip.membership.orgId) ?? new Set<string>();
      steps.add(skip.step);
      skippedSteps.set(skip.membership.orgId, steps);
    }
    const staff = new Map<string, number>();
    const telegramAdmins = new Set<string>();
    const lastActive = new Map<string, Date>();
    for (const member of members) {
      if ((STAFF_ROLES as readonly string[]).includes(member.role)) staff.set(member.orgId, (staff.get(member.orgId) ?? 0) + 1);
      if (member.role === "ADMIN" && member.telegramLink) telegramAdmins.add(member.orgId);
      const seen = member.user.lastActiveAt;
      const known = lastActive.get(member.orgId);
      if (seen && (!known || seen > known)) lastActive.set(member.orgId, seen);
    }
    return {
      clients: new Map(clients.map((row) => [row.orgId, row._count._all])),
      projects: new Map(projectRows.map((row) => [row.orgId, { projects: row.projects, adAccounts: row.adAccounts }])),
      invites: new Map(invites.map((row) => [row.orgId, row._count._all])),
      staff,
      telegramAdmins,
      skippedSteps,
      stepTrails,
      lastActive,
    };
  }

  private async records(rows: SummaryRow[], now: Date): Promise<OrganizationRecord[]> {
    if (rows.length === 0) return [];
    const measures = await this.measure(rows.map((row) => row.id), now);
    return rows.map((row) => toRecord(row, measures));
  }

  async list(now: Date): Promise<OrganizationRecord[]> {
    const rows = await this.prisma.organization.findMany({ select: summary, orderBy: { createdAt: "asc" } });
    return this.records(rows, now);
  }

  async findById(id: string, now: Date): Promise<OrganizationRecord | null> {
    const row = await this.prisma.organization.findUnique({ where: { id }, select: summary });
    return row ? (await this.records([row], now))[0]! : null;
  }

  async membersOf(id: string): Promise<OrganizationMember[]> {
    const rows = await this.prisma.membership.findMany({
      where: { orgId: id },
      select: {
        id: true,
        role: true,
        status: true,
        user: { select: { name: true, email: true, login: true, lastActiveAt: true } },
        telegramLink: { select: { membershipId: true } },
      },
    });
    return rows
      .map((row) => ({
        membershipId: row.id,
        name: row.user.name,
        email: row.user.email,
        login: row.user.login,
        role: row.role,
        status: row.status,
        telegramLinked: row.telegramLink !== null,
        lastActiveAt: row.user.lastActiveAt,
      }))
      .sort((a, b) => Number(b.role === "ADMIN") - Number(a.role === "ADMIN") || a.name.localeCompare(b.name));
  }

  async slugsStartingWith(base: string): Promise<string[]> {
    const rows = await this.prisma.organization.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    return rows.map(({ slug }) => slug);
  }

  async create(context: TransactionContext, input: NewOrganization): Promise<void> {
    try {
      await this.client(context).organization.create({
        data: {
          id: input.id,
          name: input.name,
          slug: input.slug,
          tariff: input.tariff,
          trialEndsAt: input.trialEndsAt,
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("conflict", "An organization with this address already exists");
      }
      throw error;
    }
  }

  async update(context: TransactionContext, id: string, change: OrganizationChange): Promise<void> {
    await this.client(context).organization.update({
      where: { id },
      data: {
        name: change.name,
        status: change.status,
        tariff: change.tariff,
        trialEndsAt: change.trialEndsAt,
      },
    });
  }

  async delete(context: TransactionContext, id: string): Promise<void> {
    const client = this.client(context);
    const people = await client.user.findMany({
      where: {
        memberships: { some: { orgId: id }, every: { orgId: id } },
        isPlatformAdmin: false,
      },
      select: { id: true },
    });
    await client.organization.delete({ where: { id } });
    await client.user.deleteMany({ where: { id: { in: people.map((person) => person.id) } } });
  }
}
