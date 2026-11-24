import { Router } from "express";
import { z } from "zod";
import type { createAdSignInUseCases, SignInOutcome } from "#modules/integrations/application/ad-sign-in-use-cases.js";

export const googleCustomerId = z.string().trim().regex(/^\d{1,20}$/);
export const yandexLogin = z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9.-]{0,62}$/);

const startSchema = z.object({ integrationId: z.uuid().optional() });
const accountsQuery = z.object({ authorization: z.uuid() });
const callbackQuery = z.object({
  state: z.string().max(200).optional(),
  code: z.string().max(4096).optional(),
});

type SignInService = ReturnType<typeof createAdSignInUseCases>;

export function addAdSignInRoutes(router: Router, slug: "google" | "yandex", service: SignInService, accountId: z.ZodType<string>): void {
  const connectSchema = z.object({
    authorization: z.uuid(),
    accountId: accountId.optional(),
    loginCustomerId: accountId.nullish(),
  });
  router.post(`/:id/integrations/${slug}/authorize`, async (req, res) => {
    const { integrationId } = startSchema.parse(req.body ?? {});
    res.json(await service.start(req.actor!, req.params.id, integrationId ?? null));
  });
  router.get(`/:id/integrations/${slug}/accounts`, async (req, res) => {
    const { authorization } = accountsQuery.parse(req.query);
    res.json(await service.accounts(req.actor!, req.params.id, authorization));
  });
  router.post(`/:id/integrations/${slug}`, async (req, res) => {
    const input = connectSchema.parse(req.body);
    const { renewed, integration } = await service.connect(req.actor!, req.params.id, input);
    res.status(renewed ? 200 : 201).json(integration);
  });
}

export function createSignInCallbackRouter(service: SignInService, appUrl: string | null, returnKey: (outcome: SignInOutcome) => string) {
  const router = Router();
  router.get("/callback", async (req, res) => {
    const { state, code } = callbackQuery.parse(req.query);
    const outcome: SignInOutcome = state ? await service.complete({ state, code: code ?? null }) : { projectId: null, authorization: null, purpose: "ADS" };
    const base = appUrl ?? "";
    const target = outcome.projectId ? `${base}/projects/${outcome.projectId}` : `${base}/projects`;
    res.redirect(302, `${target}?${returnKey(outcome)}=${outcome.authorization ?? "failed"}`);
  });
  return router;
}

export const googleReturnKey = (outcome: SignInOutcome) =>
  outcome.purpose === "SEARCH_CONSOLE" ? "searchConsole" : outcome.purpose === "SITE_ANALYTICS" ? "analytics" : "google";

export const yandexReturnKey = () => "yandex";
