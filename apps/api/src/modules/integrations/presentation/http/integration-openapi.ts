import { z } from "zod";
import type { RouteDoc } from "#shared/presentation/openapi.js";
export const metadata = z
  .object({
    id: z.uuid(),
    provider: z.enum(["META", "GOOGLE", "YANDEX"]),
    accountId: z.string(),
    currency: z.string(),
    timezone: z.string(),
    status: z.enum(["QUEUED", "RUNNING", "SUCCESS", "ERROR", "AUTH_REQUIRED"]),
    lastSuccessAt: z.iso.datetime().nullable(),
    lastError: z.string().nullable(),
    nextDailyAt: z.iso.datetime(),
    leadsEnabled: z.boolean(),
    leads: z.object({
      status: z.enum(["WAITING", "OK", "ACCESS_REQUIRED", "ERROR"]),
      lastSuccessAt: z.iso.datetime().nullable(),
      lastError: z.string().nullable(),
    }),
    health: z.object({
      state: z.enum(["GREEN", "YELLOW", "RED"]),
      reason: z
        .enum(["TOKEN", "ACCESS", "ERROR", "STALE", "LEADS_STALE", "NO_LEADS"])
        .nullable(),
    }),
  })
  .nullable();
const credentials = z.object({
  accountId: z.string().regex(/^(act_)?[0-9]{1,30}$/),
  token: z.string().min(1).max(8192).meta({ writeOnly: true }),
});
export const integrationDoc: RouteDoc = {
  tag: "Meta integration",
  tagDescription:
    "Project editors connect one or more Meta accounts, import the last 30 completed account-local days, and refresh at 08:00 Europe/Warsaw. Tokens are write-only.",
  operations: [
    {
      method: "get",
      path: "/:id/integrations",
      summary: "List the project's connections and their import status",
      success: {
        status: 200,
        description: "Safe connection metadata, oldest first",
        schema: z.array(metadata),
      },
      errors: [401, 403, 404],
    },
    {
      method: "get",
      path: "/:id/source-names",
      summary: "List the names given to the project's ad accounts",
      description: "Open to everyone who reaches the project. A name belongs to a provider and account number and outlives the connection.",
      success: {
        status: 200,
        description: "The names",
        schema: z.array(z.object({ provider: z.enum(["META", "GOOGLE", "YANDEX"]), accountId: z.string(), name: z.string() })),
      },
      errors: [401, 404],
    },
    {
      method: "put",
      path: "/:id/source-names/:provider/:accountId",
      summary: "Name an ad account of the project, connected or not",
      description: "A name is at most 60 characters; an empty name or null removes it. Needs the right to update integrations. The change is written to the project's history.",
      body: z.object({ name: z.string().max(60).nullable() }),
      success: { status: 204, description: "Saved" },
      errors: [400, 401, 403, 404],
    },
    {
      method: "post",
      path: "/:id/integrations/meta",
      summary: "Verify and add a Meta connection; queue its initial import",
      body: credentials.extend({ leadsEnabled: z.boolean().optional() }),
      success: {
        status: 201,
        description: "Saved connection; token is never returned",
        schema: metadata,
      },
      errors: [400, 401, 403, 404, 409],
    },
    {
      method: "put",
      path: "/:id/integrations/:integrationId",
      summary: "Verify and replace a connection's credentials; queue an import",
      body: credentials,
      success: {
        status: 200,
        description: "Saved connection; token is never returned",
        schema: metadata,
      },
      errors: [400, 401, 403, 404, 409],
    },
    {
      method: "patch",
      path: "/:id/integrations/:integrationId",
      summary: "Switch a connection's lead import on or off",
      body: z.object({ leadsEnabled: z.boolean() }),
      success: {
        status: 200,
        description: "Updated connection",
        schema: metadata,
      },
      errors: [400, 401, 403, 404],
    },
    {
      method: "delete",
      path: "/:id/integrations/:integrationId",
      summary:
        "Erase one connection and cancel its work while preserving imported data",
      success: { status: 204, description: "Disconnected" },
      errors: [401, 403, 404],
    },
    {
      method: "post",
      path: "/:id/integrations/:integrationId/sync",
      summary:
        "Queue a manual refresh of one connection, coalescing concurrent requests",
      success: {
        status: 202,
        description: "Current import status",
        schema: metadata,
      },
      errors: [401, 403, 404],
    },
  ],
};
export const adPreviewDoc: RouteDoc = {
  tag: "Meta integration",
  operations: [
    {
      method: "get",
      path: "/:id/creatives",
      summary: "Fetch and store one ad's creatives on first view",
      success: {
        status: 200,
        description:
          "Stored creative metadata, without storage or provider URLs",
        schema: z.array(
          z.object({
            id: z.uuid(),
            position: z.int(),
            kind: z.enum(["IMAGE", "VIDEO", "TEXT"]),
            title: z.string().nullable(),
            body: z.string().nullable(),
            hasFile: z.boolean(),
            hasPoster: z.boolean(),
            sourceUrl: z.string().nullable(),
          }),
        ),
      },
      errors: [401, 404],
    },
    {
      method: "get",
      path: "/:id/preview",
      summary: "Read the provider's rendered preview of one ad",
      success: {
        status: 200,
        description: "A short-lived frame address rendering the ad",
        schema: z.object({ url: z.url() }),
      },
      errors: [401, 404],
    },
  ],
};

const customerId = z.string().regex(/^\d{1,20}$/);
const yandexLogin = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9.-]{0,62}$/);

function signInDoc(slug: "google" | "yandex", network: string, product: string, accountId: z.ZodType<string>, tagDescription: string): RouteDoc {
  return {
    tag: `${product} integration`,
    tagDescription,
    operations: [
      { method: "post", path: `/:id/integrations/${slug}/authorize`, summary: `Start ${network} sign-in for a new connection, or for renewing an existing one`, body: z.object({ integrationId: z.uuid().optional() }), bodyRequired: false, success: { status: 200, description: `The ${network} consent address to send the member to`, schema: z.object({ url: z.url() }) }, errors: [400, 401, 403, 404] },
      { method: "get", path: `/:id/integrations/${slug}/accounts`, summary: `List the ${product} accounts a completed sign-in reaches and the project does not yet hold`, query: z.object({ authorization: z.uuid() }), success: { status: 200, description: "Accounts to choose from; empty while renewing an existing connection", schema: z.object({ renewing: z.boolean(), accounts: z.array(z.object({ accountId, name: z.string(), currency: z.string(), timezone: z.string(), loginCustomerId: accountId.nullable() })) }) }, errors: [400, 401, 403, 404] },
      { method: "post", path: `/:id/integrations/${slug}`, summary: "Connect the chosen account, or renew the credential of the connection the sign-in was started for; queue an import", body: z.object({ authorization: z.uuid(), accountId: accountId.optional(), loginCustomerId: accountId.nullish() }), success: { status: 201, description: "Saved connection; no credential is returned. 200 when an existing connection was renewed", schema: metadata }, errors: [400, 401, 403, 404, 409] },
    ],
  };
}

function callbackDoc(slug: "google" | "yandex", network: string, product: string): RouteDoc {
  return {
    tag: `${product} integration`,
    operations: [
      { method: "get", path: "/callback", summary: `Receive ${network}'s answer to a sign-in and send the browser back to the project`, open: true, query: z.object({ state: z.string().optional(), code: z.string().optional() }), success: { status: 302, description: `Redirect to the project with the finished sign-in in the query, or ${slug}=failed` } },
    ],
  };
}

export const googleIntegrationDoc = signInDoc("google", "Google", "Google Ads", customerId, "Project editors connect Google Ads accounts by signing in with Google on the project. Each connection keeps its own credential, which is write-only.");
export const googleCallbackDoc = callbackDoc("google", "Google", "Google Ads");
export const yandexIntegrationDoc = signInDoc("yandex", "Yandex", "Yandex Direct", yandexLogin, "Project editors connect Yandex Direct accounts, an advertiser's own or an agency's client, by signing in with a Yandex ID on the project. Each connection keeps its own credential, which is write-only.");
export const yandexCallbackDoc = callbackDoc("yandex", "Yandex", "Yandex Direct");
