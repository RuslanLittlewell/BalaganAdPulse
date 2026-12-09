import { AppError } from "#shared/domain/index.js";
import type { ActorContext } from "#shared/application/index.js";
import type { IntegrationDependencies } from "./ports.js";
import { publicIntegration } from "../domain/integration.js";
import type {
  CreativeView,
  ImportedCreative,
  StoredCreative,
} from "../domain/snapshot.js";
import { nextMorning } from "./schedule.js";
import { auditConnection, ensureConnectable, explained, reachableProject } from "./connection-rules.js";

const PROVIDER_LABEL: Readonly<Record<string, string>> = { META: "Meta", GOOGLE: "Google", YANDEX: "Яндекс" };

export function createIntegrationUseCases(d: IntegrationDependencies) {
  const creativeLoads = new Map<string, Promise<CreativeView[]>>();

  const reach = (actor: ActorContext, id: string) => reachableProject(d.projects, actor, id);
  const connection = async (
    actor: ActorContext,
    projectId: string,
    id: string,
  ) => {
    const project = await reach(actor, projectId);
    const found = await d.repository.read(projectId, id);
    if (!found) throw new AppError("not-found", "Integration not found");
    return { project, found };
  };

  const verified = async (
    project: { id: string; budgetCurrency: string | null },
    input: { accountId: string; token: string },
    replacing?: string,
  ) => {
    const account = await d.provider.account(input.accountId, input.token);
    await ensureConnectable(d.repository, project, account, replacing);
    return account;
  };

  const connectionData = (
    projectId: string,
    account: Awaited<ReturnType<typeof verified>>,
    encryptedToken: string,
  ) => ({
    ...account,
    projectId,
    encryptedToken,
    queuedAt: d.clock.now(),
    nextDailyAt: nextMorning(d.clock.now()),
  });

  const audited = (
    actor: ActorContext,
    project: { id: string; clientId: string },
    summary: string,
  ) => auditConnection(d.audit, actor, project, summary);

  const integrationOf = async (found: {
    projectId: string;
    accountId: string | null;
  }) => {
    const connections = await d.repository.list(found.projectId);
    if (found.accountId === null)
      return connections.length === 1 ? connections[0] : null;
    return (
      connections.find(
        (candidate) => candidate.accountId === found.accountId,
      ) ?? null
    );
  };

  const presentRead = async (projectId: string, id: string) => {
    const now = d.clock.now();
    const row = await d.repository.read(projectId, id);
    if (!row) return null;
    return publicIntegration(row, (await d.repository.activity(projectId, now)).get(row.accountId), now);
  };

  return {
    list: async (actor: ActorContext, projectId: string) => {
      await reach(actor, projectId);
      const now = d.clock.now();
      const [rows, activity] = await Promise.all([d.repository.list(projectId), d.repository.activity(projectId, now)]);
      return rows.map((row) => publicIntegration(row, activity.get(row.accountId), now)!);
    },

    connect: async (
      actor: ActorContext,
      projectId: string,
      input: { accountId: string; token: string; leadsEnabled?: boolean },
    ) => {
      const project = await reach(actor, projectId);
      await d.tariffs.assertCanAdd(actor.orgId, "adAccounts");
      return explained(async () => {
        const encryptedToken = d.cipher.encrypt(input.token, projectId);
        const account = await verified(project, input);
        return d.unitOfWork.run(async (context) => {
          await d.repository.adoptCurrency(
            context,
            projectId,
            account.currency,
          );
          const row = await d.repository.add(
            context,
            {
              ...connectionData(projectId, account, encryptedToken),
              leadsEnabled: input.leadsEnabled ?? false,
            },
            d.clock.now(),
          );
          await audited(
            actor,
            project,
            "Connected Meta advertising account",
          )(context);
          return publicIntegration(row);
        });
      });
    },

    replace: async (
      actor: ActorContext,
      projectId: string,
      id: string,
      input: { accountId: string; token: string },
    ) => {
      const { project, found } = await connection(actor, projectId, id);
      if (found.provider !== "META")
        throw new AppError("validation", "This connection is renewed by signing in again");
      return explained(async () => {
        const encryptedToken = d.cipher.encrypt(input.token, projectId);
        const account = await verified(project, input, id);
        return d.unitOfWork.run(async (context) => {
          await d.repository.adoptCurrency(
            context,
            projectId,
            account.currency,
          );
          const row = await d.repository.replace(
            context,
            id,
            connectionData(projectId, account, encryptedToken),
            d.clock.now(),
          );
          await audited(
            actor,
            project,
            "Replaced Meta advertising account credentials",
          )(context);
          return publicIntegration(row);
        });
      });
    },

    sourceNames: async (actor: ActorContext, projectId: string) => {
      if (actor.role === "PARTNER" || !(await d.projects.findReachable(actor, projectId))) {
        throw new AppError("not-found", "Project not found");
      }
      return d.repository.sourceNames(projectId);
    },

    renameSource: async (
      actor: ActorContext,
      projectId: string,
      provider: string,
      accountId: string,
      name: string | null,
    ) => {
      const project = await reach(actor, projectId);
      const names = await d.repository.sourceNames(projectId);
      const label = (value: string | null) => value ?? `${PROVIDER_LABEL[provider] ?? provider} · ${accountId}`;
      const previous = names.find((entry) => entry.provider === provider && entry.accountId === accountId)?.name ?? null;
      await d.unitOfWork.run(async (context) => {
        await d.repository.setSourceName(context, projectId, provider, accountId, name);
        await audited(actor, project, `Renamed advertising account “${label(previous)}” to “${label(name)}”`)(context);
      });
    },

    setLeadsEnabled: async (
      actor: ActorContext,
      projectId: string,
      id: string,
      enabled: boolean,
    ) => {
      const { found } = await connection(actor, projectId, id);
      if (found.provider !== "META")
        throw new AppError("validation", "Lead import is available for Meta only");
      await d.repository.setLeadsEnabled(id, enabled, d.clock.now());
      return presentRead(projectId, id);
    },

    disconnect: async (actor: ActorContext, projectId: string, id: string) => {
      const { project, found } = await connection(actor, projectId, id);
      await d.unitOfWork.run(async (context) => {
        await d.repository.remove(context, id);
        await audited(
          actor,
          project,
          found.provider === "GOOGLE"
            ? "Disconnected Google Ads account"
            : found.provider === "YANDEX"
              ? "Disconnected Yandex Direct account"
              : "Disconnected Meta advertising account",
        )(context);
      });
    },

    adCreatives: async (
      actor: ActorContext,
      adId: string,
    ): Promise<CreativeView[]> => {
      const found = await d.ads.locate(actor, adId);
      if (!found) throw new AppError("not-found", "Ad not found");

      const stored = await d.creatives.list(adId);
      if (found.externalId === null) return stored;
      if (stored.length > 0 && !(await d.creatives.outdated(adId)))
        return stored;

      const active = creativeLoads.get(adId);
      if (active) return active;

      const ad = found;
      const refreshed = async () => {
        const integration = await integrationOf(ad);
        if (!integration) return stored;
        const reads = integration.provider === "META" || (integration.provider === "GOOGLE" && d.googleCreatives !== undefined);
        if (!reads) return stored;

        const token = d.cipher.decrypt(
          integration.encryptedToken,
          ad.projectId,
        );
        let read: readonly ImportedCreative[];
        if (integration.provider === "META") {
          read = await d.provider.adCreatives(
            ad.externalId!,
            token,
            integration.accountId,
          );
        } else {
          read = await d.googleCreatives!.adCreatives(
            ad.externalId!,
            { accountId: integration.accountId, loginCustomerId: integration.loginCustomerId },
            token,
          );
        }
        if (read.length === 0) return stored;

        const attempt = async (url: string | undefined, kind: ImportedCreative["kind"]) => {
          if (!url) return { file: null, failed: false };
          try {
            return { file: await d.files.copy(url, kind), failed: false };
          } catch {
            return { file: null, failed: true };
          }
        };
        const copied = await Promise.all(
          (read as ImportedCreative[]).map(
            async ({
              fileUrl,
              posterUrl,
              ...creative
            }): Promise<StoredCreative> => {
              const [file, poster] = await Promise.all([
                attempt(fileUrl, creative.kind),
                attempt(posterUrl, "IMAGE"),
              ]);
              return {
                ...creative,
                fileKey: file.file?.key,
                contentType: file.file?.contentType,
                bytes: file.file?.bytes,
                posterKey: poster.file?.key,
                posterContentType: poster.file?.contentType,
                complete: !file.failed && !poster.failed,
              };
            },
          ),
        );
        if (stored.length > 0 && copied.some((creative) => !creative.complete)) return stored;
        return d.creatives.save(adId, copied);
      };
      const loading = (async () => {
        try {
          return await refreshed();
        } catch (error) {
          if (stored.length > 0) return stored;
          throw error;
        }
      })();
      creativeLoads.set(adId, loading);
      try {
        return await loading;
      } finally {
        if (creativeLoads.get(adId) === loading) creativeLoads.delete(adId);
      }
    },

    adPreview: async (
      actor: ActorContext,
      adId: string,
    ): Promise<{ url: string }> => {
      const found = await d.ads.locate(actor, adId);
      if (!found?.externalId) throw new AppError("not-found", "Ad not found");
      const integration = await integrationOf(found);
      if (!integration || integration.provider !== "META")
        throw new AppError("not-found", "Ad preview not found");
      const token = d.cipher.decrypt(
        integration.encryptedToken,
        found.projectId,
      );
      const url = await d.provider.preview(found.externalId, token);
      if (!url) throw new AppError("not-found", "Ad preview not found");
      return { url };
    },

    sync: async (actor: ActorContext, projectId: string, id: string) => {
      await connection(actor, projectId, id);
      await d.repository.queue(id, d.clock.now());
      return presentRead(projectId, id);
    },
  };
}
