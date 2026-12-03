import type { Role } from "@adpulse/access-policy";
import { can } from "@adpulse/access-policy";
import { AppError } from "#shared/domain/index.js";
import type { ActorContext, TransactionContext } from "#shared/application/index.js";
import {
  inviteStatus,
  isRedeemable,
  type Invite,
  type InviteStatus,
  type RegistrationType,
} from "../domain/invite.js";
import {
  InvitationCodeConflictError,
  type ClientRegistrationDetails,
  type InviteDependencies,
} from "./ports.js";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;

export const INVALID_INVITE = "Invalid invite code";

export interface CreateInviteInput {
  readonly registrationType: RegistrationType;
  readonly role?: Role | null;
  readonly projectIds?: readonly string[];
  readonly clientId?: string;
  readonly campaignIds?: readonly string[];
  readonly email?: string | null;
  readonly expiresInDays?: number;
}

export interface InviteView extends Invite {
  readonly status: InviteStatus;
  readonly registrationUrl: string;
}

export function createInviteUseCases(dependencies: InviteDependencies) {
  const view = (invite: Invite): InviteView => ({
    ...invite,
    status: inviteStatus(invite, dependencies.clock.now()),
    registrationUrl: `/registration/${invite.code}`,
  });

  const assertCan = (actor: ActorContext, action: "read" | "create" | "delete") => {
    if (!can(actor, action, "invite")) {
      throw new AppError("forbidden", `Your role may not ${action} a invite`);
    }
  };

  const reaches = async (actor: ActorContext, invite: Invite): Promise<boolean> => {
    if (actor.role === "ADMIN") return true;
    if (!invite.clientId) return false;
    return dependencies.clients.isReachable(actor, invite.clientId);
  };

  const onlyReachable = async (actor: ActorContext, invites: Invite[]): Promise<Invite[]> => {
    if (actor.role === "ADMIN") return invites;
    const verdicts = await Promise.all(invites.map((invite) => reaches(actor, invite)));
    return invites.filter((_invite, index) => verdicts[index]);
  };

  return {
    create: async (actor: ActorContext, input: CreateInviteInput): Promise<InviteView> => {
      assertCan(actor, "create");
      const projectIds = [...new Set(input.projectIds ?? [])];
      let clientId = input.clientId ?? null;
      if (input.registrationType === "PARTNER") {
        if (!can(actor, "create", "partner")) throw new AppError("forbidden", "Your role may not invite partners");
        if (input.role !== undefined && input.role !== null || projectIds.length > 0 || input.clientId) {
          throw new AppError("validation", "A partner invitation carries no role, projects or client");
        }
        const campaignIds = [...new Set(input.campaignIds ?? [])];
        if (campaignIds.length === 0) throw new AppError("validation", "A partner invitation must name a campaign");
        const campaigns = await Promise.all(campaignIds.map((campaignId) => dependencies.campaigns.reachable(actor, campaignId)));
        if (campaigns.some((campaign) => campaign === null)) throw new AppError("not-found", "Campaign not found");
        if (new Set(campaigns.map((campaign) => campaign!.projectId)).size > 1) {
          throw new AppError("validation", "A partner invitation names campaigns of one project");
        }
        clientId = campaigns[0]!.clientId;
      } else if (input.campaignIds?.length) {
        throw new AppError("validation", "Only a partner invitation names a campaign");
      } else if (input.registrationType === "CLIENT_STAFF") {
        if (input.role !== undefined && input.role !== null || projectIds.length > 0) {
          throw new AppError(
            "validation", "An invitation to join a client carries no role or projects",
          );
        }
        if (!input.clientId) {
          throw new AppError("validation", "An invitation to join a client must name one");
        }
        if (!(await dependencies.clients.isReachable(actor, input.clientId))) {
          throw new AppError("not-found", "Client not found");
        }
      } else if (input.clientId) {
        throw new AppError("validation", "Only an invitation to join a client names one");
      } else if (input.registrationType === "CLIENT") {
        if (input.role !== undefined && input.role !== null || projectIds.length > 0) {
          throw new AppError("validation", "Client invitations cannot include role or projects");
        }
      } else {
        if (!input.role || input.role === "CLIENT" || input.role === "PARTNER") {
          throw new AppError("validation", "Employee invitation role is invalid");
        }
        if (input.role === "ADMIN" && actor.role !== "ADMIN") {
          throw new AppError("forbidden", "Only an admin may grant the admin role");
        }
        if (input.role === "ADMIN") {
          if (projectIds.length > 0) {
            throw new AppError("validation", "An admin invitation carries no projects");
          }
        } else {
          if (input.role === "GUEST" && projectIds.length === 0) {
            throw new AppError("validation", "A guest invitation requires at least one project");
          }
          if (
            projectIds.length > 0 &&
            !(await dependencies.projects.allBelongToOrg(actor.orgId, projectIds))
          ) {
            throw new AppError("validation", "One or more invitation projects are invalid");
          }
        }
      }
      await dependencies.tariffs.assertCanAdd(actor.orgId, "users");
      const now = dependencies.clock.now();
      for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt += 1) {
        try {
          return await dependencies.unitOfWork.run(async (context) => {
            const invite = await dependencies.invites.create(context, {
              id: dependencies.ids.generate(),
              orgId: actor.orgId,
              code: dependencies.codes.generate(),
              registrationType: input.registrationType,
              role: input.registrationType === "EMPLOYEE" ? input.role! : null,
              projectIds: input.registrationType === "EMPLOYEE" ? projectIds : [],
              clientId,
              campaignIds: input.registrationType === "PARTNER" ? [...new Set(input.campaignIds)] : [],
              email: input.email ?? null,
              expiresAt: input.expiresInDays
                ? new Date(now.getTime() + input.expiresInDays * MS_PER_DAY)
                : null,
              createdById: actor.membershipId,
            });
            return view(invite);
          });
        } catch (error) {
          if (!(error instanceof InvitationCodeConflictError)) throw error;
        }
      }
      throw new Error("Unable to generate a unique invitation code");
    },

    list: async (actor: ActorContext, registrationType?: RegistrationType): Promise<InviteView[]> => {
      assertCan(actor, "read");
      const invites = await dependencies.invites.listPendingByOrg(
        actor.orgId,
        dependencies.clock.now(),
        registrationType,
      );
      return (await onlyReachable(actor, invites)).map(view);
    },

    resolve: async (code: string): Promise<{ registrationType: RegistrationType; email: string | null }> =>
      dependencies.unitOfWork.run(async (context) => {
        const invite = await dependencies.invites.findByCode(context, code);
        if (!invite || inviteStatus(invite, dependencies.clock.now()) !== "PENDING") {
          throw new AppError("not-found", INVALID_INVITE);
        }
        if (invite.registrationType === "PARTNER" && invite.campaignIds.length === 0) {
          throw new AppError("not-found", INVALID_INVITE);
        }
        if (!(await dependencies.organizations.isActive(invite.orgId))) {
          throw new AppError("not-found", INVALID_INVITE);
        }
        return { registrationType: invite.registrationType, email: invite.email };
      }),

    check: async (code: string, email: string): Promise<void> =>
      dependencies.unitOfWork.run(async (context) => {
        const invite = await dependencies.invites.findByCode(context, code);
        if (!isRedeemable(invite, email, dependencies.clock.now())) throw new AppError("forbidden", INVALID_INVITE);
        if (!(await dependencies.organizations.isActive(invite.orgId))) {
          throw new AppError("forbidden", INVALID_INVITE);
        }
        if (invite.registrationType === "PARTNER" && invite.campaignIds.length === 0) {
          throw new AppError("forbidden", INVALID_INVITE);
        }
      }),

    revoke: async (actor: ActorContext, id: string): Promise<void> => {
      assertCan(actor, "delete");
      const invite = await dependencies.invites.findInOrg(actor.orgId, id);
      if (!invite || !(await reaches(actor, invite))) {
        throw new AppError("not-found", "Invite not found");
      }
      if (invite.usedAt) throw new AppError("conflict", "This invite has already been used");
      await dependencies.unitOfWork.run(async (context) => {
        await dependencies.invites.revoke(context, id, dependencies.clock.now());
        if (invite.revokedAt) return;
        await dependencies.audit.append(context, {
          action: "DELETE",
          entityType: "invite",
          entityId: id,
          clientId: invite.clientId,
          summary: invite.email ? `Revoked the invitation for ${invite.email}` : "Revoked an invitation",
          changes: {
            before: { email: invite.email, role: invite.role, registrationType: invite.registrationType },
          },
        }, actor);
      });
    },

    redeem: async (
      context: TransactionContext,
      code: string,
      email: string,
      userId: string,
      now: Date,
      details?: ClientRegistrationDetails,
    ): Promise<void> => {
      const invite = await dependencies.invites.findByCode(context, code);
      if (!isRedeemable(invite, email, now)) throw new AppError("forbidden", INVALID_INVITE);
      if (!(await dependencies.organizations.isActive(invite.orgId))) {
        throw new AppError("forbidden", INVALID_INVITE);
      }

      if (invite.registrationType === "CLIENT_STAFF") {
        if (details) {
          throw new AppError(
            "validation", "Joining a client carries no contact or project of its own",
          );
        }
        if (!invite.clientId) throw new AppError("forbidden", INVALID_INVITE);
        const membershipId = await dependencies.memberships.enrol(context, {
          userId, orgId: invite.orgId, role: "CLIENT",
        });
        await dependencies.projectAccess.grantClient(context, membershipId, invite.clientId);
        const spent = await dependencies.invites.claim(context, invite.id, userId, now);
        if (!spent) throw new AppError("forbidden", INVALID_INVITE);
        return;
      }

      if (invite.registrationType === "PARTNER") {
        if (details) {
          throw new AppError("validation", "Joining as a partner carries no contact or project of its own");
        }
        if (invite.campaignIds.length === 0) throw new AppError("forbidden", INVALID_INVITE);
        await dependencies.memberships.enrol(context, {
          userId, orgId: invite.orgId, role: "PARTNER", campaignIds: invite.campaignIds,
        });
        const spent = await dependencies.invites.claim(context, invite.id, userId, now);
        if (!spent) throw new AppError("forbidden", INVALID_INVITE);
        return;
      }

      if (invite.registrationType === "CLIENT") {
        if (!details) {
          throw new AppError("validation", "Client registration needs a contact and a project");
        }
        await dependencies.tariffs.assertCanAdd(invite.orgId, "clients");
        await dependencies.tariffs.assertCanAdd(invite.orgId, "projects");
        const clientId = await dependencies.clientDirectory.create(context, {
          ...details.client, orgId: invite.orgId,
        });
        await dependencies.projectDirectory.create(context, {
          ...details.project, clientId,
        });
        const membershipId = await dependencies.memberships.enrol(context, {
          userId, orgId: invite.orgId, role: "CLIENT_ADMIN",
        });
        await dependencies.projectAccess.grantClient(context, membershipId, clientId);
        const spent = await dependencies.invites.claim(context, invite.id, userId, now);
        if (!spent) throw new AppError("forbidden", INVALID_INVITE);
        return;
      }

      if (details) {
        throw new AppError("validation", "An employee registration carries no client details");
      }
      if (!invite.role || invite.role === "CLIENT" || invite.role === "PARTNER") {
        throw new AppError("forbidden", INVALID_INVITE);
      }
      const membershipId = await dependencies.memberships.enrol(context, {
        userId,
        orgId: invite.orgId,
        role: invite.role,
      });
      await dependencies.projectAccess.grant(context, membershipId, invite.projectIds);
      const claimed = await dependencies.invites.claim(context, invite.id, userId, now);
      if (!claimed) throw new AppError("forbidden", INVALID_INVITE);
    },
  };
}

export type InviteUseCases = ReturnType<typeof createInviteUseCases>;
