import { Router, type RequestHandler } from "express";
import type { OptionalModule } from "@adpulse/access-policy";
import { config } from "#shared/infrastructure/config.js";
import { requestContext } from "#shared/presentation/request-context.js";
import { createAuditRouter } from "#modules/audit/index.js";
import { createTrialGuard } from "#modules/tariffs/index.js";
import type { SupportRouter } from "#modules/support/index.js";
import type { SessionPrincipal } from "#modules/identity/index.js";
import type { createImportWorker } from "#modules/integrations/application/import-worker.js";
import type { createLeadPollWorker } from "#modules/integrations/application/lead-poll-worker.js";
import type { createSeoWorker } from "#modules/seo/index.js";
import type { PresenceRegistry } from "#modules/presence/index.js";
import type { Connection, ConnectionRegistry } from "#modules/realtime/index.js";
import type { DueSoonWorker } from "#modules/notifications/index.js";
import type { DoneArchiveWorker } from "#modules/tasks/index.js";
import type { ShareLinkUseCases } from "#modules/share-links/index.js";
import { apiDocument, createDocumentationRouter } from "./openapi.js";
import { wireCampaignsAndIntegrations } from "./wiring/campaigns-integrations.js";
import { wireClientAccounts } from "./wiring/client-accounts.js";
import { wireClientsAndProjects } from "./wiring/clients-projects.js";
import { wireIdentity } from "./wiring/identity.js";
import { wireInvites } from "./wiring/invites.js";
import { createKernel } from "./wiring/kernel.js";
import { wireLeads } from "./wiring/leads.js";
import { wireMembersAndPresence } from "./wiring/members-presence.js";
import { wireNotifications } from "./wiring/notifications.js";
import { wirePlatform } from "./wiring/platform.js";
import { wireSupport, type SupportPoller } from "./wiring/support.js";
import { wireOnboarding } from "./wiring/onboarding.js";
import { wireReportsAndKpi } from "./wiring/reports-kpi.js";
import { wireSummaryTiles } from "./wiring/summary-tiles.js";
import { wireSeo } from "./wiring/seo.js";
import { wireShareLinks } from "./wiring/share-links.js";
import { wireProjectDocuments } from "./wiring/project-documents.js";
import { wireTrialSignups } from "./wiring/trial-signups.js";
import { wireBitrix24 } from "./wiring/bitrix24.js";
import { wireTwoFactor } from "./wiring/two-factor.js";
import type { SessionIssuer } from "#modules/two-factor/index.js";
import type { Bitrix24Worker } from "#modules/bitrix24/index.js";
import { wireTasks } from "./wiring/tasks.js";
import { wireTelegramBot, wireTelegramNotifications, type TelegramPoller } from "./wiring/telegram-bot.js";

export interface ApiContainer {
  readonly integrationRouter: Router;
  readonly seoRouter: Router;
  readonly shareLinkRouter: Router;
  readonly websiteKeyRouter: Router;
  readonly websiteIntakeRouter: Router;
  readonly shareLinks: ShareLinkUseCases;
  readonly seoWorker: ReturnType<typeof createSeoWorker>;
  readonly googleCallbackRouter: Router;
  readonly yandexCallbackRouter: Router;
  readonly importWorker: ReturnType<typeof createImportWorker>;
  readonly leadPollWorker: ReturnType<typeof createLeadPollWorker>;
  readonly bitrix24Worker: Bitrix24Worker;
  readonly bitrix24Router: Router;
  readonly bitrix24WebhookRouter: Router;
  readonly twoFactorRouter: Router;
  readonly twoFactorSignInRouter: Router;
  readonly organizationTwoFactorRouter: Router;
  readonly platformTwoFactorRouter: Router;
  readonly twoFactorGate: RequestHandler;
  readonly kpiRouter: Router;
  readonly summaryTileRouter: Router;
  readonly projectDocumentRouter: Router;
  readonly reportRouter: Router;
  readonly reportIndexRouter: Router;
  readonly leadRouter: Router;
  readonly leadImportRouter: Router;
  readonly documentationRouter: Router;
  readonly authRouter: Router;
  readonly authentication: RequestHandler;
  readonly actorResolution: RequestHandler;
  readonly requestContext: RequestHandler;
  readonly trialGuard: RequestHandler;
  readonly supportRouter: SupportRouter;
  readonly onboardingRouter: Router;
  readonly sessionRouter: Router;
  readonly platformRouter: Router;
  readonly userRouter: Router;
  readonly inviteRouter: Router;
  readonly registrationResolverRouter: Router;
  readonly trialSignupRouter: Router;
  readonly memberRouter: Router;
  readonly auditRouter: Router;
  readonly projectMetricRouter: Router;
  readonly projectRouter: Router;
  readonly projectLayoutRouter: Router;
  readonly adPreviewRouter: Router;
  readonly projectGroupRouter: Router;
  readonly clientRouter: Router;
  readonly clientAccountRouter: Router;
  readonly campaignRouter: Router;
  readonly adSetRouter: Router;
  readonly adCreativeRouter: Router;
  readonly summaryRouter: Router;
  readonly taskRouter: Router;
  readonly taskImageRouter: Router;
  readonly taskDocumentRouter: Router;
  readonly notificationRouter: Router;
  readonly closeNotificationStreams: () => void;
  readonly dueSoonWorker: DueSoonWorker;
  readonly doneArchiveWorker: DoneArchiveWorker;
  readonly telegramRouter: Router;
  readonly telegramPoller: TelegramPoller;
  readonly supportPoller: SupportPoller;
  readonly supportWorker: SupportPoller;
  readonly onboardingWorker: SupportPoller;
  readonly receiveFrame: (connection: Connection, frame: unknown) => void;
  readonly connections: ConnectionRegistry;
  readonly presence: PresenceRegistry;
  readonly presenceTouch: RequestHandler;
  readonly requireModule: (module: OptionalModule) => RequestHandler;
  readonly greetPresence: (connection: Connection) => void;
  readonly sweepPresence: () => void;
  readonly flushPresence: () => Promise<void>;
  readonly authenticate: (accessToken: string) => Promise<SessionPrincipal>;
}

export function createContainer(): ApiContainer {
  const kernel = createKernel();
  const notices = wireNotifications(kernel, wireTelegramNotifications());
  const catalog = wireClientsAndProjects(kernel, notices);
  const invites = wireInvites(kernel, catalog);
  const cabinets = wireClientAccounts(kernel, catalog);
  const people = wireMembersAndPresence(kernel, catalog);
  let issuer: SessionIssuer | null = null;
  const twoFactor = wireTwoFactor(kernel, {
    completeSecondFactor: (userId, verify) => issuer!.completeSecondFactor(userId, verify),
    endSessions: (userId) => issuer!.endSessions(userId),
  });
  const identity = wireIdentity(kernel, { redeem: invites.redeem, check: invites.check, signedOut: people.leave, secondFactor: twoFactor.gate });
  issuer = identity.sessions;
  const leads = wireLeads(kernel, people, catalog);
  const advertising = wireCampaignsAndIntegrations(kernel, {
    projectRepository: catalog.projectRepository,
    leadIntake: leads.leadIntake,
  }, notices);
  const bitrix24 = wireBitrix24(kernel, leads);
  const tasks = wireTasks(kernel, people, notices);
  const telegram = wireTelegramBot(kernel, {
    tasks: tasks.taskUseCases,
    summaries: {
      projects: catalog.projectRepository,
      clients: catalog.clientRepository,
      campaigns: advertising.campaignUseCases,
    },
  });
  const reporting = wireReportsAndKpi(kernel, {
    projectRepository: catalog.projectRepository,
    campaignRepository: advertising.campaignRepository,
  }, notices);
  const summaries = wireSummaryTiles(kernel, { projectRepository: catalog.projectRepository });
  const seo = wireSeo(kernel, { projectRepository: catalog.projectRepository });
  const sharing = wireShareLinks(kernel, catalog, people.members);
  const notebook = wireProjectDocuments(kernel, { projectRepository: catalog.projectRepository }, notices);
  const platform = wirePlatform(kernel, { presence: people.presence });
  const trials = wireTrialSignups(kernel, {
    openAccount: identity.openAccount,
    openTrialOrganization: platform.openTrialOrganization,
  });
  const support = wireSupport(kernel, {
    notices: notices.supportNotices,
    actors: people.members,
    telegram: { relay: telegram.supportRelay },
  });
  telegram.supportDesk.desk = support.supportChat;
  const onboarding = wireOnboarding(kernel, { telegram: telegram.telegramLinks, reminders: telegram.reminderChannel });

  return {
    documentationRouter: config.documentation ? createDocumentationRouter(apiDocument()) : Router(),
    requestContext,
    trialGuard: createTrialGuard(kernel.tariffs),
    supportRouter: support.supportRouter,
    supportPoller: support.supportPoller,
    supportWorker: support.supportWorker,
    onboardingWorker: onboarding.onboardingWorker,
    receiveFrame: support.receiveFrame,
    onboardingRouter: onboarding.onboardingRouter,
    auditRouter: createAuditRouter(kernel.auditReader),
    connections: kernel.connections,

    authRouter: identity.authRouter,
    userRouter: identity.userRouter,
    authentication: identity.authentication,
    authenticate: identity.authenticate,

    actorResolution: people.actorResolution,
    sessionRouter: people.sessionRouter,
    memberRouter: people.memberRouter,
    presence: people.presence,
    presenceTouch: people.presenceTouch,
    requireModule: people.requireModule,
    greetPresence: people.greetPresence,
    sweepPresence: people.sweepPresence,
    flushPresence: people.flushPresence,

    platformRouter: platform.platformRouter,

    inviteRouter: invites.inviteRouter,
    registrationResolverRouter: invites.registrationResolverRouter,
    trialSignupRouter: trials.trialSignupRouter,

    clientRouter: catalog.clientRouter,
    clientAccountRouter: cabinets.clientAccountRouter,
    projectRouter: catalog.projectRouter,
    projectLayoutRouter: catalog.projectLayoutRouter,
    projectGroupRouter: catalog.projectGroupRouter,

    campaignRouter: advertising.campaignRouter,
    adSetRouter: advertising.adSetRouter,
    adCreativeRouter: advertising.adCreativeRouter,
    projectMetricRouter: advertising.projectMetricRouter,
    summaryRouter: advertising.summaryRouter,
    integrationRouter: advertising.integrationRouter,
    seoRouter: seo.seoRouter,
    seoWorker: seo.seoWorker,
    shareLinkRouter: sharing.shareLinkRouter,
    websiteKeyRouter: leads.websiteKeyRouter,
    websiteIntakeRouter: leads.websiteIntakeRouter,
    shareLinks: sharing.shareLinks,
    googleCallbackRouter: advertising.googleCallbackRouter,
    yandexCallbackRouter: advertising.yandexCallbackRouter,
    adPreviewRouter: advertising.adPreviewRouter,
    importWorker: advertising.importWorker,
    leadPollWorker: advertising.leadPollWorker,

    bitrix24Worker: bitrix24.bitrix24Worker,
    bitrix24Router: bitrix24.bitrix24Router,
    bitrix24WebhookRouter: bitrix24.bitrix24WebhookRouter,

    twoFactorRouter: twoFactor.twoFactorRouter,
    twoFactorSignInRouter: twoFactor.twoFactorSignInRouter,
    organizationTwoFactorRouter: twoFactor.organizationTwoFactorRouter,
    platformTwoFactorRouter: twoFactor.platformTwoFactorRouter,
    twoFactorGate: twoFactor.twoFactorGate,

    taskRouter: tasks.taskRouter,
    taskImageRouter: tasks.taskImageRouter,
    taskDocumentRouter: tasks.taskDocumentRouter,
    doneArchiveWorker: tasks.doneArchiveWorker,

    notificationRouter: notices.notificationRouter,
    closeNotificationStreams: notices.closeNotificationStreams,
    dueSoonWorker: notices.dueSoonWorker,

    telegramRouter: telegram.telegramRouter,
    telegramPoller: telegram.telegramPoller,

    leadRouter: leads.leadRouter,
    leadImportRouter: leads.leadImportRouter,

    reportRouter: reporting.reportRouter,
    reportIndexRouter: reporting.reportIndexRouter,
    kpiRouter: reporting.kpiRouter,

    summaryTileRouter: summaries.summaryTileRouter,
    projectDocumentRouter: notebook.projectDocumentRouter,
  };
}
