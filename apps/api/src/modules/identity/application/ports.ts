import type {
  Clock,
  IdGenerator,
  TransactionContext,
  UnitOfWork,
} from "#shared/application/index.js";
import type {
  IdentityUser,
  Language,
  SessionPrincipal,
} from "../domain/identity-user.js";
import type { SignInLockState } from "../domain/sign-in-lock.js";

export interface UserRepository {
  findByEmail(email: string): Promise<IdentityUser | null>;
  findByLogin(login: string): Promise<IdentityUser | null>;
  findById(id: string): Promise<IdentityUser | null>;
  create(
    context: TransactionContext,
    input: {
      name: string; email: string; passwordHash: string;
      phone?: string | null; telegram?: string | null;
    },
  ): Promise<IdentityUser>;
  update(
    context: TransactionContext,
    id: string,
    input: {
      name: string; passwordHash?: string;
      phone?: string | null; telegram?: string | null;
    },
  ): Promise<IdentityUser>;
  setPassword(context: TransactionContext, id: string, passwordHash: string): Promise<IdentityUser>;
  setAvatar(
    context: TransactionContext,
    id: string,
    input: { image: string; avatarPath: string },
  ): Promise<void>;
  setLanguage(context: TransactionContext, id: string, language: Language): Promise<void>;
}

export type ClientRegistration = {
  readonly client: Record<string, unknown> & { readonly name: string };
  readonly project: Record<string, unknown> & { readonly name: string };
};

export interface InvitationRedemption {
  redeem(
    context: TransactionContext,
    code: string,
    email: string,
    userId: string,
    now: Date,
    details?: ClientRegistration,
  ): Promise<void>;
  check(code: string, email: string): Promise<void>;
}

export interface PendingRegistration {
  readonly id: string;
  readonly email: string;
  readonly tokenHash: string;
  readonly payload: unknown;
  readonly expiresAt: Date;
}

export interface PendingRegistrationRepository {
  replace(context: TransactionContext, value: PendingRegistration): Promise<void>;
  find(tokenHash: string): Promise<PendingRegistration | null>;
  consume(context: TransactionContext, tokenHash: string): Promise<boolean>;
}

export interface RegistrationLinkDelivery {
  readonly available: boolean;
  deliver(recipient: { email: string; name: string }, token: string): void;
}

export interface PasswordPort {
  readonly dummyHash: string;
  hash(plain: string): Promise<string>;
  verify(plain: string, hash: string): Promise<boolean>;
}

export interface TokenPort {
  issueAccess(principal: SessionPrincipal): Promise<string>;
  verifyAccess(token: string): Promise<SessionPrincipal>;
  generateRefresh(): string;
  hashRefresh(token: string): string;
  refreshExpiry(now: Date): Date;
  generateReset(): string;
  hashReset(token: string): string;
  resetExpiry(now: Date): Date;
  generateRegistration(): string;
  hashRegistration(token: string): string;
  registrationExpiry(now: Date): Date;
}

export interface RefreshSessionRepository {
  save(
    context: TransactionContext,
    value: { userId: string; tokenHash: string; expiresAt: Date },
  ): Promise<void>;
  find(
    tokenHash: string,
  ): Promise<{ userId: string; expiresAt: Date; user: IdentityUser } | null>;
  revoke(context: TransactionContext, tokenHash: string): Promise<void>;
  revokeAll(context: TransactionContext, userId: string): Promise<void>;
}

export interface PasswordResetRepository {
  replace(
    context: TransactionContext,
    value: { userId: string; tokenHash: string; expiresAt: Date },
  ): Promise<void>;
  find(tokenHash: string): Promise<{ userId: string; expiresAt: Date } | null>;
  consume(context: TransactionContext, tokenHash: string): Promise<boolean>;
}

export type SignInAttempt =
  | { readonly allowed: true; readonly failures: number }
  | { readonly allowed: false; readonly state: SignInLockState | null };

export interface SignInLockRepository {
  reserve(key: string, now: Date, failuresPerRound: number): Promise<SignInAttempt>;
  lock(key: string, now: Date): Promise<SignInLockState>;
  release(key: string): Promise<void>;
  clear(key: string, context?: TransactionContext): Promise<void>;
}

export interface SecondFactorGate {
  needed(userId: string, address: string): Promise<boolean>;
  open(userId: string): Promise<{ challenge: string; expiresAt: Date }>;
}

export interface ResetLinkDelivery {
  readonly available: boolean;
  deliver(recipient: { email: string; name: string }, token: string): void;
}

export interface ProfileStorage {
  readAvatar(userId: string): Promise<string | null>;
  writeAvatar(userId: string, png: Uint8Array): Promise<void>;
}

export interface IdentityDependencies {
  readonly users: UserRepository;
  readonly invitations: InvitationRedemption;
  readonly passwords: PasswordPort;
  readonly tokens: TokenPort;
  readonly sessions: RefreshSessionRepository;
  readonly resets: PasswordResetRepository;
  readonly pendingRegistrations: PendingRegistrationRepository;
  readonly registrationLinks: RegistrationLinkDelivery;
  readonly ids: IdGenerator;
  readonly locks: SignInLockRepository;
  readonly secondFactor: SecondFactorGate;
  readonly resetLinks: ResetLinkDelivery;
  readonly profiles: ProfileStorage;
  readonly clock: Clock;
  readonly unitOfWork: UnitOfWork;
}
