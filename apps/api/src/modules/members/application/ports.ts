import type { LimitedResource, Role, Tariff, TariffLimits } from "@adpulse/access-policy";
import type {
  ActorContext,
  TransactionContext,
  UnitOfWork,
} from "#shared/application/index.js";
import type { MemberChange, MemberRecord } from "../domain/member.js";
import type { AuditWriter } from "#modules/audit/index.js";
import type { Language } from "#modules/identity/index.js";

export type OrganizationStatus = "ACTIVE" | "SUSPENDED";

export interface ActiveMembership {
  readonly actor: ActorContext;
  readonly organizationStatus: OrganizationStatus;
}

export interface MembershipDirectory {
  findActiveByUserId(userId: string): Promise<ActiveMembership | null>;
}

export interface MemberDependencies {
  readonly memberships: MembershipDirectory;
}

export interface OrganizationDirectory {
  findById(orgId: string): Promise<{
    id: string;
    name: string;
    slug: string;
    status: OrganizationStatus;
    tariff: Tariff;
    trialEndsAt: Date | null;
  } | null>;
}

export interface TariffSummary {
  readonly tariff: Tariff;
  readonly trialEndsAt: Date | null;
  readonly trialExpired: boolean;
  readonly limits: TariffLimits;
  readonly usage: Readonly<Record<LimitedResource, number>>;
}

export interface TariffSummaries {
  describe(orgId: string): Promise<TariffSummary>;
}

export interface SessionUserDirectory {
  findById(userId: string): Promise<{
    id: string;
    name: string;
    email: string | null;
    login: string | null;
    image: string | null;
    language: Language | null;
    platformAdmin: boolean;
  } | null>;
}

export interface ClientReachDirectory {
  reachableClientIds(actor: ActorContext): Promise<string[]>;
}

export interface SessionDependencies {
  readonly memberships: MembershipDirectory;
  readonly organizations: OrganizationDirectory;
  readonly users: SessionUserDirectory;
  readonly clients: ClientReachDirectory;
  readonly tariffs: TariffSummaries;
}

export const MEMBER_KINDS = ["staff"] as const;
export type MemberKind = (typeof MEMBER_KINDS)[number];

export interface MemberDirectory {
  listByOrg(orgId: string, kind?: MemberKind): Promise<MemberRecord[]>;
  listByClient(orgId: string, clientId: string, projectId?: string): Promise<MemberRecord[]>;
  findInOrg(orgId: string, id: string): Promise<MemberRecord | null>;
  update(context: TransactionContext, id: string, change: MemberChange): Promise<MemberRecord>;
  remove(context: TransactionContext, id: string): Promise<void>;
  countOtherActiveAdmins(orgId: string, exceptId: string): Promise<number>;
}

export interface AccessGrant {
  readonly clientId: string;
  readonly projectId: string | null;
}

export interface AccessRepository {
  projectsByClient(orgId: string, clientIds: readonly string[]): Promise<Map<string, readonly string[]>>;
  replace(
    context: TransactionContext,
    membershipId: string,
    grants: readonly AccessGrant[],
  ): Promise<void>;
  listFor(membershipId: string): Promise<Array<AccessGrant & { membershipId: string }>>;
}

export interface MemberAvatarStorage {
  readAvatar(userId: string): Promise<Uint8Array | null>;
}

export interface MemberManagementDependencies {
  readonly directory: MemberDirectory;
  readonly access: AccessRepository;
  readonly avatars: MemberAvatarStorage;
  readonly audit: AuditWriter;
  readonly unitOfWork: UnitOfWork;
}

export type { Role };
