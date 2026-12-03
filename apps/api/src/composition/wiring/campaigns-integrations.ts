import { prisma } from "#shared/infrastructure/prisma.js";
import { createCampaignHttpRouters, createCampaignUseCases } from "#modules/campaigns/index.js";
import {
  PrismaAdRepository,
  PrismaAdSetRepository,
  PrismaCampaignRepository,
  PrismaCreativeRepository,
  PrismaProjectReach,
  S3CreativeStorage,
} from "#modules/campaigns/infrastructure/prisma-campaign-repositories.js";
import { PrismaMetricRepository } from "#modules/campaigns/infrastructure/prisma-metric-repository.js";
import { createImportWorker } from "#modules/integrations/application/import-worker.js";
import { createAdSignInUseCases, GOOGLE_ADS, YANDEX_DIRECT } from "#modules/integrations/application/ad-sign-in-use-cases.js";
import { createIntegrationUseCases } from "#modules/integrations/application/integration-use-cases.js";
import { createLeadPollWorker } from "#modules/integrations/application/lead-poll-worker.js";
import { S3CreativeFiles } from "#modules/integrations/infrastructure/creative-files.js";
import { AesCredentialCipher } from "#modules/integrations/infrastructure/credential-cipher.js";
import { GoogleAdsProvider } from "#modules/integrations/infrastructure/google-ads-provider.js";
import { GoogleOAuth } from "#modules/integrations/infrastructure/google-oauth.js";
import { PrismaSignIns } from "#modules/integrations/infrastructure/prisma-sign-ins.js";
import { readCredential, writeCredential } from "#modules/integrations/infrastructure/yandex-credential.js";
import { YandexDirect } from "#modules/integrations/infrastructure/yandex-direct.js";
import { YandexOAuth } from "#modules/integrations/infrastructure/yandex-oauth.js";
import { GraphProvider } from "#modules/integrations/infrastructure/graph-provider.js";
import { PrismaAdLocator } from "#modules/integrations/infrastructure/prisma-ad-locator.js";
import { PrismaCreativeStore } from "#modules/integrations/infrastructure/prisma-creative-store.js";
import { PrismaImportJobs } from "#modules/integrations/infrastructure/prisma-import-jobs.js";
import { PrismaIntegrationRepository } from "#modules/integrations/infrastructure/prisma-integration-repository.js";
import { PrismaLeadPollJobs } from "#modules/integrations/infrastructure/prisma-lead-poll-jobs.js";
import {
  addAdSignInRoutes,
  createSignInCallbackRouter,
  googleCustomerId,
  googleReturnKey,
  yandexLogin,
  yandexReturnKey,
} from "#modules/integrations/presentation/http/ad-sign-in-http.js";
import { createAdPreviewRouter, createIntegrationRouter } from "#modules/integrations/presentation/http/integration-http.js";
import { config } from "#shared/infrastructure/config.js";
import type { ClientsAndProjects } from "./clients-projects.js";
import type { Kernel } from "./kernel.js";
import type { Leads } from "./leads.js";
import type { Notifications } from "./notifications.js";

export function wireCampaignsAndIntegrations(
  { unitOfWork, clock, audit, tariffs }: Kernel,
  { projectRepository, leadIntake }: Pick<ClientsAndProjects, "projectRepository"> & Pick<Leads, "leadIntake">,
  { imports }: Pick<Notifications, "imports">,
) {
  const cipher = new AesCredentialCipher(process.env.INTEGRATION_ENCRYPTION_KEY);
  const provider = new GraphProvider(process.env.META_GRAPH_VERSION ?? "v22.0");
  const campaignRepository = new PrismaCampaignRepository(prisma);
  const integrationRepository = new PrismaIntegrationRepository(prisma, unitOfWork);
  const oauth = config.googleAds ? new GoogleOAuth(config.googleAds) : null;
  const googleAds = config.googleAds && oauth ? new GoogleAdsProvider(oauth, config.googleAds) : null;
  const integrations = createIntegrationUseCases({
    repository: integrationRepository,
    cipher,
    provider,
    projects: projectRepository,
    ads: new PrismaAdLocator(prisma),
    creatives: new PrismaCreativeStore(prisma),
    files: new S3CreativeFiles(),
    ...(googleAds ? { googleCreatives: googleAds } : {}),
    clock,
    unitOfWork,
    audit,
    tariffs,
  });
  const signInBase = {
    repository: integrationRepository,
    cipher,
    projects: projectRepository,
    clock,
    unitOfWork,
    audit,
    tariffs,
  };
  const googleIntegrations = createAdSignInUseCases(GOOGLE_ADS, {
    ...signInBase,
    signIns: new PrismaSignIns(prisma, "GOOGLE"),
    access: oauth && googleAds
      ? {
          authorizeUrl: (state) => oauth.authorizeUrl(state),
          redeem: (code) => oauth.redeem(code),
          accounts: (refreshToken) => googleAds.accounts(refreshToken),
          account: (accountId, login, refreshToken) => googleAds.account(accountId, login, refreshToken),
        }
      : null,
  });
  const yandexOAuth = config.yandexDirect ? new YandexOAuth(config.yandexDirect) : null;
  const yandexDirect = config.yandexDirect ? new YandexDirect(config.yandexDirect.sandbox) : null;
  const yandexIntegrations = createAdSignInUseCases(YANDEX_DIRECT, {
    ...signInBase,
    signIns: new PrismaSignIns(prisma, "YANDEX"),
    access: yandexOAuth && yandexDirect
      ? {
          authorizeUrl: (state) => yandexOAuth.authorizeUrl(state),
          redeem: async (code) => writeCredential(await yandexOAuth.redeem(code, clock.now())),
          accounts: (credential) => yandexDirect.accounts(readCredential(credential).accessToken),
          account: (accountId, agency, credential) => yandexDirect.account(accountId, agency, readCredential(credential).accessToken),
        }
      : null,
  });
  const campaigns = createCampaignUseCases({
    campaigns: campaignRepository,
    adSets: new PrismaAdSetRepository(prisma),
    ads: new PrismaAdRepository(prisma),
    creatives: new PrismaCreativeRepository(prisma),
    creativeFiles: new S3CreativeStorage(),
    projects: new PrismaProjectReach(prisma),
    metrics: new PrismaMetricRepository(prisma),
  });
  return {
    campaignRepository,
    campaignUseCases: campaigns,
    ...createCampaignHttpRouters(campaigns),
    integrationRouter: createIntegrationRouter(integrations, (router) => {
      addAdSignInRoutes(router, "google", googleIntegrations, googleCustomerId);
      addAdSignInRoutes(router, "yandex", yandexIntegrations, yandexLogin);
    }),
    googleCallbackRouter: createSignInCallbackRouter(googleIntegrations, config.appUrl, googleReturnKey),
    yandexCallbackRouter: createSignInCallbackRouter(yandexIntegrations, config.appUrl, yandexReturnKey),
    adPreviewRouter: createAdPreviewRouter(integrations),
    importWorker: createImportWorker({
      jobs: new PrismaImportJobs(prisma),
      cipher,
      providers: {
        ...(googleAds ? { GOOGLE: googleAds } : {}),
        META: { snapshot: (account, token, now, signal) => provider.snapshot(account.accountId, token, account.currency, now, signal) } },
      clock, leads: leadIntake, imports }),
    leadPollWorker: createLeadPollWorker({
      jobs: new PrismaLeadPollJobs(prisma, unitOfWork),
      cipher,
      provider,
      inbox: leadIntake,
      unitOfWork,
      clock,
    }),
  };
}

export type CampaignsAndIntegrations = ReturnType<typeof wireCampaignsAndIntegrations>;
