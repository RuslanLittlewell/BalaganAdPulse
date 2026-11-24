import { AppError } from "#shared/domain/index.js";
import type { ActorContext } from "#shared/application/index.js";
import { ProviderError, publicIntegration, type Account, type AccountChoice } from "../domain/integration.js";
import type { IntegrationDependencies } from "./ports.js";
import type { SignInPurpose, SignIns } from "./sign-ins.js";
import { auditConnection, ensureConnectable, explained, reachableProject } from "./connection-rules.js";
import { nextMorning } from "./schedule.js";

const SIGN_IN_MS = 10 * 60_000;
const CHOICE_MS = 30 * 60_000;

export interface AdNetwork {
  readonly provider: "GOOGLE" | "YANDEX";
  readonly name: string;
  readonly product: string;
}

export const GOOGLE_ADS: AdNetwork = { provider: "GOOGLE", name: "Google", product: "Google Ads" };
export const YANDEX_DIRECT: AdNetwork = { provider: "YANDEX", name: "Yandex", product: "Yandex Direct" };

export interface AdAccountAccess {
  authorizeUrl(state: string): string;
  redeem(code: string): Promise<string>;
  accounts(credential: string): Promise<AccountChoice[]>;
  account(accountId: string, loginCustomerId: string | null, credential: string): Promise<Account>;
}

export interface AdSignInDependencies extends Pick<IntegrationDependencies, "repository" | "cipher" | "projects" | "clock" | "unitOfWork" | "audit" | "tariffs"> {
  access: AdAccountAccess | null;
  signIns: SignIns;
}

export interface SignInOutcome {
  readonly projectId: string | null;
  readonly authorization: string | null;
  readonly purpose: SignInPurpose;
}

export function createAdSignInUseCases(network: AdNetwork, d: AdSignInDependencies) {
  const configured = (): AdAccountAccess => {
    if (!d.access) throw new AppError("validation", `${network.name} integration: CONFIGURATION`, [{ code: "CONFIGURATION" }]);
    return d.access;
  };

  const owned = async (actor: ActorContext, projectId: string, id: string) => {
    const found = await d.signIns.read(id, d.clock.now());
    if (!found || found.purpose !== "ADS" || found.projectId !== projectId || found.userId !== actor.userId || found.encryptedCredential === null) {
      throw new AppError("not-found", `${network.name} sign-in not found`);
    }
    return { ...found, encryptedCredential: found.encryptedCredential };
  };

  const ownConnection = async (projectId: string, id: string) => {
    const found = await d.repository.read(projectId, id);
    if (!found || found.provider !== network.provider) throw new AppError("not-found", "Integration not found");
    return found;
  };

  const data = (projectId: string, account: Account, encryptedToken: string, loginCustomerId: string | null) => ({
    ...account,
    projectId,
    provider: network.provider,
    loginCustomerId,
    encryptedToken,
    queuedAt: d.clock.now(),
    nextDailyAt: nextMorning(d.clock.now()),
  });

  return {
    start: async (actor: ActorContext, projectId: string, integrationId: string | null): Promise<{ url: string }> => {
      const access = configured();
      await reachableProject(d.projects, actor, projectId);
      if (integrationId) await ownConnection(projectId, integrationId);
      const now = d.clock.now();
      const opened = await d.signIns.open(
        { projectId, userId: actor.userId, integrationId, purpose: "ADS" },
        now,
        new Date(now.getTime() + SIGN_IN_MS),
      );
      return { url: access.authorizeUrl(opened.id) };
    },

    complete: async (input: { state: string; code: string | null }): Promise<SignInOutcome> => {
      const now = d.clock.now();
      const pending = await d.signIns.read(input.state, now);
      if (!pending || pending.encryptedCredential !== null) {
        return { projectId: pending?.projectId ?? null, authorization: null, purpose: pending?.purpose ?? "ADS" };
      }
      const failed = async () => {
        await d.signIns.close(pending.id);
        return { projectId: pending.projectId, authorization: null, purpose: pending.purpose };
      };
      if (!input.code || !d.access) return failed();
      try {
        const credential = await d.access.redeem(input.code);
        const granted = await d.signIns.grant(
          pending.id,
          d.cipher.encrypt(credential, pending.projectId),
          now,
          new Date(now.getTime() + CHOICE_MS),
        );
        return granted ? { projectId: pending.projectId, authorization: pending.id, purpose: pending.purpose } : failed();
      } catch (error) {
        if (error instanceof ProviderError) return failed();
        throw error;
      }
    },

    accounts: async (actor: ActorContext, projectId: string, signInId: string) => {
      await reachableProject(d.projects, actor, projectId);
      const access = configured();
      const signIn = await owned(actor, projectId, signInId);
      if (signIn.integrationId) return { renewing: true, accounts: [] };
      const credential = d.cipher.decrypt(signIn.encryptedCredential, projectId);
      const choices = await explained(() => access.accounts(credential));
      const taken = new Set((await d.repository.list(projectId)).map((row) => row.accountId));
      return {
        renewing: false,
        accounts: choices
          .filter((choice) => !taken.has(choice.accountId))
          .map(({ accountId, name, currency, timezone, loginCustomerId }) => ({ accountId, name, currency, timezone, loginCustomerId })),
      };
    },

    connect: async (
      actor: ActorContext,
      projectId: string,
      input: { authorization: string; accountId?: string; loginCustomerId?: string | null },
    ) => {
      const access = configured();
      const project = await reachableProject(d.projects, actor, projectId);
      const signIn = await owned(actor, projectId, input.authorization);
      const credential = d.cipher.decrypt(signIn.encryptedCredential, projectId);
      const existing = signIn.integrationId ? await ownConnection(projectId, signIn.integrationId) : null;
      if (!existing && !input.accountId) throw new AppError("validation", "accountId is required");
      if (!existing) await d.tariffs.assertCanAdd(actor.orgId, "adAccounts");
      const accountId = existing?.accountId ?? input.accountId!;
      const loginCustomerId = existing ? existing.loginCustomerId : (input.loginCustomerId ?? null);

      const row = await explained(async () => {
        const account = await access.account(accountId, loginCustomerId, credential);
        await ensureConnectable(d.repository, project, account, existing?.id);
        return d.unitOfWork.run(async (context) => {
          await d.repository.adoptCurrency(context, projectId, account.currency);
          const saved = existing
            ? await d.repository.replace(context, existing.id, data(projectId, account, signIn.encryptedCredential, loginCustomerId), d.clock.now())
            : await d.repository.add(context, data(projectId, account, signIn.encryptedCredential, loginCustomerId), d.clock.now());
          await auditConnection(
            d.audit,
            actor,
            project,
            existing ? `Renewed ${network.product} sign-in` : `Connected ${network.product} account`,
          )(context);
          return saved;
        });
      });
      await d.signIns.close(signIn.id);
      return { renewed: existing !== null, integration: publicIntegration(row)! };
    },
  };
}
