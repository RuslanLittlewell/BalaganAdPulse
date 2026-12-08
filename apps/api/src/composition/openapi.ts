import { adPreviewDoc, googleCallbackDoc, googleIntegrationDoc, integrationDoc, yandexCallbackDoc, yandexIntegrationDoc } from "#modules/integrations/presentation/http/integration-openapi.js";
import { createRequire } from "node:module";
import path from "node:path";
import express, { Router } from "express";
import {
  buildOpenApiDocument,
  mergeComponents,
  type OpenApiDocument,
  type RouteDoc,
  type RouteGroupDoc,
} from "#shared/presentation/openapi.js";
import { authDoc, identityComponents, userDoc } from "#modules/identity/presentation/http/identity-openapi.js";
import { memberComponents, memberDoc, sessionDoc } from "#modules/members/presentation/http/member-openapi.js";
import { inviteComponents, inviteDoc, registrationResolverDoc } from "#modules/invites/presentation/http/invite-openapi.js";
import { auditComponents, auditDoc } from "#modules/audit/presentation/http/audit-openapi.js";
import { clientComponents, clientDoc } from "#modules/clients/presentation/http/client-openapi.js";
import { clientAccountComponents, clientAccountDoc } from "#modules/client-accounts/index.js";
import { projectComponents, projectDoc } from "#modules/projects/presentation/http/project-openapi.js";
import { projectGroupDoc, projectLayoutDoc } from "#modules/project-layout/presentation/http/layout-openapi.js";
import {
  adCreativeDoc,
  adSetDoc,
  campaignComponents,
  campaignDoc,
  projectMetricDoc,
  summaryDoc,
} from "#modules/campaigns/presentation/http/campaign-openapi.js";
import { taskComponents, taskDoc, taskDocumentDoc, taskImageDoc } from "#modules/tasks/presentation/http/task-openapi.js";
import { mountPath } from "./create-routes.js";
import { sharedReadDoc } from "./shared-openapi.js";
import { leadDoc, leadComponents } from '#modules/leads/presentation/http/lead-openapi.js';
import { kpiDoc } from '#modules/kpi/index.js';
import { summaryTileDoc } from "#modules/summary-tiles/index.js";
import { projectDocumentComponents, projectDocumentDoc } from "#modules/project-documents/index.js";
import { reportDoc, reportIndexDoc } from '#modules/reports/index.js';
import { trialSignupDoc } from "#modules/trial-signups/index.js";
import { bitrix24Doc, bitrix24WebhookDoc } from "#modules/bitrix24/index.js";
import { organizationTwoFactorDoc, platformTwoFactorDoc, twoFactorDoc, twoFactorSignInDoc } from "#modules/two-factor/index.js";
import { platformComponents, platformDoc } from "#modules/platform/index.js";
import { supportComponents, supportDoc } from "#modules/support/index.js";
import { onboardingComponents, onboardingDoc } from "#modules/onboarding/index.js";
import { notificationDoc } from "#modules/notifications/index.js";
import { telegramDoc } from "#modules/telegram-bot/index.js";
import { seoAuditDoc, seoConnectionDoc, seoReadDoc } from "#modules/seo/index.js";
import { partnerKeyDoc, websiteIntakeDoc, websiteKeyDoc } from "#modules/leads/presentation/http/website-intake-openapi.js";
import { leadImportDoc } from "#modules/leads/presentation/http/lead-import-openapi.js";
import { shareLinkDoc } from "#modules/share-links/index.js";
import { createHash } from "node:crypto";
import { config } from "#shared/infrastructure/config.js";
import { contentSecurityPolicy } from "#shared/presentation/protective-headers.js";

const require = createRequire(import.meta.url);

const { version } = require("../../package.json") as { version: string };

const DOCS_PATH = "/docs";
const DOCUMENT_PATH = "/openapi.json";

const documentationDoc: RouteDoc = {
  tag: "Documentation",
  tagDescription: "This description of the API, and the page that renders it",
  operations: [
    {
      method: "get",
      path: DOCUMENT_PATH,
      summary: "Read this document",
      open: true,
      success: { status: 200, description: "The OpenAPI description of this API", schema: { type: "object" } },
    },
    {
      method: "get",
      path: DOCS_PATH,
      summary: "Browse this document",
      open: true,
      success: {
        status: 200,
        description: "A page rendering the description",
        contentType: "text/html",
        schema: { type: "string" },
      },
    },
  ],
};

export function apiDocument(): OpenApiDocument {
  const groups: RouteGroupDoc[] = [
    { mount: mountPath("docs"), ...documentationDoc },
    { mount: mountPath("open-auth"), ...authDoc },
    { mount: mountPath("two-factor-sign-in"), ...twoFactorSignInDoc },
    { mount: mountPath("two-factor"), ...twoFactorDoc },
    { mount: mountPath("platform-two-factor"), ...platformTwoFactorDoc },
    { mount: mountPath("organization-two-factor"), ...organizationTwoFactorDoc },
    { mount: mountPath("registration-resolver"), ...registrationResolverDoc },
    { mount: mountPath("trial-signups"), ...trialSignupDoc },
    { mount: mountPath("session"), ...sessionDoc },
    { mount: mountPath("platform"), ...platformDoc },
    { mount: mountPath("support"), ...supportDoc },
    { mount: mountPath("onboarding"), ...onboardingDoc },
    { mount: mountPath("user"), ...userDoc },
    { mount: mountPath("invites"), ...inviteDoc },
    { mount: mountPath("members"), ...memberDoc },
    { mount: mountPath("audit"), ...auditDoc },
    { mount: mountPath("project-metrics"), ...projectMetricDoc },
    { mount: mountPath("reports"), ...reportDoc },
    { mount: mountPath("report-index"), ...reportIndexDoc },
    { mount: mountPath("integrations"), ...integrationDoc },
    { mount: mountPath("integrations"), ...googleIntegrationDoc },
    { mount: mountPath("integrations"), ...yandexIntegrationDoc },
    { mount: mountPath("seo"), ...seoConnectionDoc },
    { mount: mountPath("seo"), ...seoReadDoc },
    { mount: mountPath("seo"), ...seoAuditDoc },
    { mount: mountPath("share-links"), ...shareLinkDoc },
    { mount: mountPath("website-keys"), ...websiteKeyDoc },
    { mount: mountPath("website-keys"), ...partnerKeyDoc },
    { mount: mountPath("website-intake"), ...websiteIntakeDoc },
    { mount: mountPath("google-callback"), ...googleCallbackDoc },
    { mount: mountPath("yandex-callback"), ...yandexCallbackDoc },
    { mount: mountPath("bitrix24-webhook"), ...bitrix24WebhookDoc },
    { mount: mountPath("bitrix24"), ...bitrix24Doc },
    { mount: mountPath("ad-previews"), ...adPreviewDoc },
    { mount: mountPath("projects"), ...projectDoc },
    { mount: mountPath("project-layout"), ...projectLayoutDoc },
    { mount: mountPath("project-groups"), ...projectGroupDoc },
    { mount: mountPath("client-accounts"), ...clientAccountDoc },
    { mount: mountPath("clients"), ...clientDoc },
    { mount: mountPath("campaigns"), ...campaignDoc },
    { mount: mountPath("ad-sets"), ...adSetDoc },
    { mount: mountPath("ad-creatives"), ...adCreativeDoc },
    { mount: mountPath("summary"), ...summaryDoc },
    { mount: mountPath("tasks"), ...taskDoc },
    { mount: mountPath("lead-imports"), ...leadImportDoc },
    { mount: mountPath("leads"), ...leadDoc },
    { mount: mountPath("task-images"), ...taskImageDoc },
    { mount: mountPath("task-documents"), ...taskDocumentDoc },
    { mount: mountPath("kpi"), ...kpiDoc },
    { mount: mountPath("summary-tiles"), ...summaryTileDoc },
    { mount: mountPath("project-documents"), ...projectDocumentDoc },
    { mount: mountPath("notifications"), ...notificationDoc },
    { mount: mountPath("telegram"), ...telegramDoc },
  ];
  return buildOpenApiDocument({
    info: {
      title: "AdPulse API",
      version,
      description: [
        "The media buyer's dashboard behind adpulse.",
        "",
        "Every endpoint but registering, logging in, refreshing, logging out, resolving a",
        "registration code and the reads under a project's share link needs a session: either",
        "the `adpulse_access` cookie the login endpoints set, or the same token as a bearer header.",
        "",
        "A record the actor may not reach answers 404 rather than 403, so a response never",
        "confirms that it exists.",
      ].join("\n"),
    },
    groups: [...groups, sharedReadDoc(groups)],
    components: mergeComponents(
      identityComponents,
      leadComponents,
      memberComponents,
      inviteComponents,
      auditComponents,
      clientComponents,
      clientAccountComponents,
      projectComponents,
      campaignComponents,
      taskComponents,
      projectDocumentComponents,
      platformComponents,
      supportComponents,
      onboardingComponents,
    ),
  });
}

const swaggerUiAssets = () =>
  path.dirname(require.resolve("swagger-ui-dist/package.json"));

const PAGE_SCRIPT = `
      window.ui = SwaggerUIBundle({
        url: "/api${DOCUMENT_PATH}",
        dom_id: "#swagger-ui",
        withCredentials: true,
        persistAuthorization: true,
        docExpansion: "list",
        defaultModelsExpandDepth: 0,
      });
    `;

const PAGE_SCRIPT_SOURCE = ` 'sha256-${createHash("sha256").update(PAGE_SCRIPT).digest("base64")}'`;

const page = (title: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title}</title>
    <link rel="stylesheet" href="/api${DOCS_PATH}/swagger-ui.css" />
    <link rel="icon" href="/api${DOCS_PATH}/favicon-32x32.png" sizes="32x32" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/api${DOCS_PATH}/swagger-ui-bundle.js"></script>
    <script>${PAGE_SCRIPT}</script>
  </body>
</html>
`;

export function createDocumentationRouter(document: OpenApiDocument): Router {
  const router = Router();
  const html = page(document.info.title);
  router.get(DOCUMENT_PATH, (_request, response) => {
    response.json(document);
  });
  router.get(DOCS_PATH, (_request, response) => {
    response.setHeader("Content-Security-Policy", contentSecurityPolicy(config.appUrl, PAGE_SCRIPT_SOURCE));
    response.type("html").send(html);
  });
  router.use(DOCS_PATH, express.static(swaggerUiAssets(), { index: false }));
  return router;
}
