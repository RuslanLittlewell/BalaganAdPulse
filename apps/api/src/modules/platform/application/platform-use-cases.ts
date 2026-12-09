import {
  DEFAULT_TARIFF,
  enabledModules,
  tariffModules,
  trialEndsAtFrom,
  type Tariff,
} from "@adpulse/access-policy";
import { organizationSteps } from "#modules/onboarding/index.js";
import { AppError } from "#shared/domain/index.js";
import type { TransactionContext } from "#shared/application/index.js";
import type { SessionPrincipal } from "#modules/identity/index.js";
import { InvitationCodeConflictError } from "#modules/invites/index.js";
import {
  firstAdminState,
  slugBase,
  uniqueSlug,
  type OrganizationRecord,
} from "../domain/organization.js";
import type { OrganizationChange, PlatformDependencies } from "./ports.js";

const MAX_CODE_ATTEMPTS = 5;

export interface CreateOrganizationInput {
  readonly name: string;
  readonly tariff?: Tariff;
  readonly adminEmail: string;
}

const registrationUrlFor = (code: string) => `/registration/${code}`;

export function createPlatformUseCases(dependencies: PlatformDependencies) {
  const view = (record: OrganizationRecord) => {
    const invitation = record.firstAdminInvitation;
    const state = invitation && firstAdminState(invitation, dependencies.clock.now());
    const live = dependencies.activity.latestByOrganization().get(record.id) ?? null;
    const stored = record.lastActiveAt;
    const lastActiveAt = live && (!stored || live > stored) ? live : stored;
    return {
      id: record.id,
      name: record.name,
      slug: record.slug,
      status: record.status,
      tariff: record.tariff,
      trialEndsAt: record.trialEndsAt,
      modules: enabledModules(tariffModules(record.tariff)),
      activeMembers: record.activeMembers,
      createdAt: record.createdAt,
      onboarding: {
        steps: organizationSteps(
          { telegramOffered: dependencies.telegramOffered },
          record.onboardingFacts,
          record.skippedSteps,
        ).map((step) => ({
          ...step,
          opened: record.stepTrails.get(step.key)?.opened ?? false,
          remindedAt: record.stepTrails.get(step.key)?.remindedAt ?? null,
          reminders: record.stepTrails.get(step.key)?.reminders ?? 0,
        })),
      },
      lastActiveAt,
      firstAdmin: invitation && state
        ? {
            email: invitation.email,
            state,
            registrationUrl: state === "PENDING" ? registrationUrlFor(invitation.code) : null,
          }
        : null,
    };
  };

  const membersOf = async (id: string) => {
    const record = await dependencies.organizations.findById(id, dependencies.clock.now());
    if (!record) throw new AppError("not-found", "Organization not found");
    return dependencies.organizations.membersOf(id);
  };

  const existing = async (id: string) => {
    const record = await dependencies.organizations.findById(id, dependencies.clock.now());
    if (!record) throw new AppError("not-found", "Organization not found");
    return record;
  };

  const open = async (context: TransactionContext, name: string, tariff: Tariff): Promise<string> => {
    const base = slugBase(name);
    const slug = uniqueSlug(base, await dependencies.organizations.slugsStartingWith(base));
    const id = dependencies.ids.generate();
    const trialEndsAt = tariff === "TRIAL" ? trialEndsAtFrom(dependencies.clock.now()) : null;
    await dependencies.organizations.create(context, { id, name, slug, tariff, trialEndsAt });
    return id;
  };

  return {
    assertPlatformAdmin: async (principal: SessionPrincipal): Promise<void> => {
      if (!(await dependencies.administrators.isPlatformAdmin(principal.id))) {
        throw new AppError("forbidden", "Only the platform administrator may do this");
      }
    },

    openTrialOrganization: (context: TransactionContext, name: string): Promise<string> =>
      open(context, name, "TRIAL"),

    members: membersOf,

    list: async () => (await dependencies.organizations.list(dependencies.clock.now())).map(view),

    create: async (input: CreateOrganizationInput) => {
      if (await dependencies.accounts.isRegistered(input.adminEmail)) {
        throw new AppError("conflict", "This email is already registered");
      }
      const tariff = input.tariff ?? DEFAULT_TARIFF;
      for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
        try {
          const { id, code } = await dependencies.unitOfWork.run(async (context) => {
            const orgId = await open(context, input.name, tariff);
            const invitation = await dependencies.invitations.issue(context, { orgId, email: input.adminEmail });
            return { id: orgId, code: invitation.code };
          });
          return { organization: view(await existing(id)), registrationUrl: registrationUrlFor(code) };
        } catch (error) {
          if (!(error instanceof InvitationCodeConflictError)) throw error;
        }
      }
      throw new Error("Unable to generate a unique invitation code");
    },

    update: async (id: string, change: OrganizationChange) => {
      const current = await existing(id);
      const tariffChanged = change.tariff !== undefined && change.tariff !== current.tariff;
      const trialEndsAt = !tariffChanged ? undefined
        : change.tariff === "TRIAL" ? trialEndsAtFrom(dependencies.clock.now()) : null;
      await dependencies.unitOfWork.run((context) =>
        dependencies.organizations.update(context, id, { ...change, trialEndsAt }),
      );
      return view(await existing(id));
    },

    delete: async (id: string): Promise<void> => {
      await existing(id);
      await dependencies.unitOfWork.run((context) => dependencies.organizations.delete(context, id));
    },
  };
}

export type PlatformUseCases = ReturnType<typeof createPlatformUseCases>;
