import type { PrismaClient } from "@prisma/client";
import type { ActorContext, Clock } from "#shared/application/index.js";
import type {
  OnboardingMarks,
  OnboardingReader,
  OnboardingSnapshot,
  ReminderCandidate,
  ReminderCandidates,
  ReminderRecords,
} from "../application/ports.js";
import type { ReminderRecord } from "../domain/reminders.js";
import { ONBOARDING_STEPS, type OnboardingStepKey } from "../domain/steps.js";

const STAFF_ROLES = ["ADMIN", "MANAGER", "GUEST"] as const;
const CLIENT_ROLES = ["CLIENT", "CLIENT_ADMIN"] as const;

const isStep = (value: string): value is OnboardingStepKey => (ONBOARDING_STEPS as readonly string[]).includes(value);

const filled = (value: string | null) => value !== null && value.trim() !== "";

export class PrismaOnboardingReader implements OnboardingReader {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly clock: Clock,
  ) {}

  async read(actor: ActorContext): Promise<OnboardingSnapshot | null> {
    const { orgId, membershipId } = actor;
    const ofOrganization = { client: { orgId } };
    const now = this.clock.now();
    const clientIds = actor.role === "CLIENT_ADMIN"
      ? (await this.prisma.clientAccess.findMany({ where: { membershipId }, select: { clientId: true } })).map((row) => row.clientId)
      : null;
    const [membership, clients, projects, firstProject, adAccounts, otherStaff, pendingEmployeeInvites, skips] = await Promise.all([
      this.prisma.membership.findUnique({
        where: { id: membershipId },
        select: {
          welcomedAt: true,
          onboardingHiddenAt: true,
          user: { select: { phone: true, telegram: true } },
          org: { select: { kpiTarget: true } },
        },
      }),
      this.prisma.client.count({ where: { orgId } }),
      this.prisma.project.count({ where: ofOrganization }),
      this.prisma.project.findFirst({ where: ofOrganization, orderBy: { createdAt: "asc" }, select: { id: true } }),
      this.prisma.projectIntegration.count({ where: { project: ofOrganization } }),
      this.prisma.membership.count({
        where: clientIds
          ? { orgId, status: "ACTIVE", role: { in: [...CLIENT_ROLES] }, id: { not: membershipId }, access: { some: { clientId: { in: clientIds } } } }
          : { orgId, status: "ACTIVE", role: { in: [...STAFF_ROLES] }, id: { not: membershipId } },
      }),
      this.prisma.invite.count({
        where: {
          orgId,
          ...(clientIds
            ? { registrationType: "CLIENT_STAFF" as const, clientId: { in: clientIds } }
            : { registrationType: "EMPLOYEE" as const }),
          usedAt: null,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      }),
      this.prisma.onboardingSkip.findMany({ where: { membershipId }, select: { step: true } }),
    ]);
    if (!membership) return null;
    return {
      welcomedAt: membership.welcomedAt,
      hiddenAt: membership.onboardingHiddenAt,
      firstProjectId: firstProject?.id ?? null,
      skipped: new Set(skips.map((row) => row.step).filter(isStep)),
      facts: {
        clients,
        projects,
        adAccounts,
        otherStaff,
        pendingEmployeeInvites,
        kpiTarget: membership.org.kpiTarget !== null,
        profileFilled: filled(membership.user.phone) || filled(membership.user.telegram),
      },
    };
  }
}

export class PrismaReminderCandidates implements ReminderCandidates {
  constructor(private readonly prisma: PrismaClient) {}

  async list(): Promise<readonly ReminderCandidate[]> {
    const links = await this.prisma.telegramLink.findMany({
      where: {
        notifications: true,
        membership: {
          status: "ACTIVE",
          role: { in: ["ADMIN", "MANAGER"] },
          onboardingHiddenAt: null,
          org: { status: "ACTIVE" },
        },
      },
      select: {
        chatId: true,
        linkedAt: true,
        membership: { select: { id: true, userId: true, orgId: true, role: true } },
      },
    });
    return links.map((link) => ({
      actor: {
        userId: link.membership.userId,
        membershipId: link.membership.id,
        orgId: link.membership.orgId,
        role: link.membership.role,
      },
      chatId: Number(link.chatId),
      linkedAt: link.linkedAt,
    }));
  }
}

export class PrismaReminderRecords implements ReminderRecords {
  constructor(private readonly prisma: PrismaClient) {}

  async of(membershipId: string): Promise<ReadonlyMap<string, ReminderRecord>> {
    const rows = await this.prisma.onboardingReminder.findMany({ where: { membershipId } });
    return new Map(rows.map((row) => [row.step, { lastSentAt: row.lastSentAt, sentCount: row.sentCount }]));
  }

  async mark(membershipId: string, steps: readonly OnboardingStepKey[], at: Date): Promise<void> {
    await this.prisma.$transaction(steps.map((step) => this.prisma.onboardingReminder.upsert({
      where: { membershipId_step: { membershipId, step } },
      create: { membershipId, step, lastSentAt: at, sentCount: 1 },
      update: { lastSentAt: at, sentCount: { increment: 1 } },
    })));
  }
}

export class PrismaOnboardingMarks implements OnboardingMarks {
  constructor(private readonly prisma: PrismaClient) {}

  async welcome(membershipId: string, at: Date): Promise<void> {
    await this.prisma.membership.updateMany({ where: { id: membershipId, welcomedAt: null }, data: { welcomedAt: at } });
  }

  async hide(membershipId: string, at: Date): Promise<void> {
    await this.prisma.membership.updateMany({
      where: { id: membershipId, onboardingHiddenAt: null },
      data: { onboardingHiddenAt: at },
    });
  }

  async skip(membershipId: string, step: OnboardingStepKey, at: Date): Promise<void> {
    await this.prisma.onboardingSkip.upsert({
      where: { membershipId_step: { membershipId, step } },
      create: { membershipId, step, createdAt: at },
      update: {},
    });
  }

  async open(membershipId: string, step: OnboardingStepKey, at: Date): Promise<void> {
    await this.prisma.onboardingStepOpen.upsert({
      where: { membershipId_step: { membershipId, step } },
      create: { membershipId, step, openedAt: at },
      update: {},
    });
  }
}
