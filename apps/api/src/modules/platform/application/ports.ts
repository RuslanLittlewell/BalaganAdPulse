import type { Tariff } from "@adpulse/access-policy";
import type { Clock, IdGenerator, TransactionContext, UnitOfWork } from "#shared/application/index.js";
import type { OrganizationRecord, OrganizationStatus } from "../domain/organization.js";

export interface NewOrganization {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly tariff: Tariff;
  readonly trialEndsAt: Date | null;
}

export interface OrganizationChange {
  readonly name?: string;
  readonly tariff?: Tariff;
  readonly trialEndsAt?: Date | null;
  readonly status?: OrganizationStatus;
}

export interface OrganizationMember {
  readonly membershipId: string;
  readonly name: string;
  readonly email: string | null;
  readonly login: string | null;
  readonly role: string;
  readonly status: string;
  readonly telegramLinked: boolean;
  readonly lastActiveAt: Date | null;
}

export interface OrganizationRegistry {
  membersOf(id: string): Promise<OrganizationMember[]>;
  list(now: Date): Promise<OrganizationRecord[]>;
  findById(id: string, now: Date): Promise<OrganizationRecord | null>;
  slugsStartingWith(base: string): Promise<string[]>;
  create(context: TransactionContext, input: NewOrganization): Promise<void>;
  update(context: TransactionContext, id: string, change: OrganizationChange): Promise<void>;
  delete(context: TransactionContext, id: string): Promise<void>;
}

export interface PlatformAdministrators {
  isPlatformAdmin(userId: string): Promise<boolean>;
}

export interface RegisteredAccounts {
  isRegistered(email: string): Promise<boolean>;
}

export interface FirstAdminInvitations {
  issue(context: TransactionContext, value: { orgId: string; email: string }): Promise<{ code: string }>;
}

export interface PlatformActivity {
  latestByOrganization(): ReadonlyMap<string, Date>;
}

export interface PlatformDependencies {
  readonly activity: PlatformActivity;
  readonly telegramOffered: boolean;
  readonly organizations: OrganizationRegistry;
  readonly administrators: PlatformAdministrators;
  readonly accounts: RegisteredAccounts;
  readonly invitations: FirstAdminInvitations;
  readonly ids: IdGenerator;
  readonly clock: Clock;
  readonly unitOfWork: UnitOfWork;
}
