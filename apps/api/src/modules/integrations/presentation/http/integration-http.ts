import { Router } from "express";
import { z } from "zod";
import { AppError } from "#shared/domain/index.js";
import type { createIntegrationUseCases } from "#modules/integrations/application/integration-use-cases.js";

const connectionSchema = z.object({
  accountId: z.string().trim().regex(/^(act_)?[0-9]{1,30}$/).transform((value) => value.replace(/^act_/, "")),
  token: z.string().trim().min(1).max(8192).regex(/^\S+$/),
});

const settingsSchema = z.object({ leadsEnabled: z.boolean() });
const sourceNameSchema = z.object({
  name: z.string().trim().max(60).nullable().transform((value) => (value ? value : null)),
});
const sourceParamsSchema = z.object({
  provider: z.enum(["META", "GOOGLE", "YANDEX"]),
  accountId: z.string().trim().min(1).max(64),
});
const newConnectionSchema = connectionSchema.extend({ leadsEnabled: z.boolean().optional() });

export function createIntegrationRouter(service: ReturnType<typeof createIntegrationUseCases>, addSignIns: (router: Router) => void) {
  const router = Router();
  router.use("/:id/integrations", (req, _res, next) => {
    if (!req.actor) return next(new AppError("unauthorized", "Authentication required"));
    next();
  });
  router.use("/:id/source-names", (req, _res, next) => {
    if (!req.actor) return next(new AppError("unauthorized", "Authentication required"));
    next();
  });
  router.get("/:id/source-names", async (req, res) => { res.json(await service.sourceNames(req.actor!, req.params.id)); });
  router.put("/:id/source-names/:provider/:accountId", async (req, res) => {
    const source = sourceParamsSchema.parse(req.params);
    await service.renameSource(req.actor!, req.params.id, source.provider, source.accountId, sourceNameSchema.parse(req.body).name);
    res.status(204).send();
  });
  router.get("/:id/integrations", async (req, res) => { res.json(await service.list(req.actor!, req.params.id)); });
  addSignIns(router);
  router.post("/:id/integrations/meta", async (req, res) => { res.status(201).json(await service.connect(req.actor!, req.params.id, newConnectionSchema.parse(req.body))); });
  router.put("/:id/integrations/:integrationId", async (req, res) => { res.json(await service.replace(req.actor!, req.params.id, req.params.integrationId, connectionSchema.parse(req.body))); });
  router.patch("/:id/integrations/:integrationId", async (req, res) => { res.json(await service.setLeadsEnabled(req.actor!, req.params.id, req.params.integrationId, settingsSchema.parse(req.body).leadsEnabled)); });
  router.delete("/:id/integrations/:integrationId", async (req, res) => { await service.disconnect(req.actor!, req.params.id, req.params.integrationId); res.status(204).send(); });
  router.post("/:id/integrations/:integrationId/sync", async (req, res) => { res.status(202).json(await service.sync(req.actor!, req.params.id, req.params.integrationId)); });
  return router;
}

export function createAdPreviewRouter(service: ReturnType<typeof createIntegrationUseCases>) {
  const router = Router();
  router.use("/:id", (req, _res, next) => {
    next(req.actor ? undefined : new AppError("unauthorized", "Authentication required"));
  });
  router.get("/:id/preview", async (req, res, next) => {
    try {
      res.json(await service.adPreview(req.actor!, req.params.id));
    } catch (error) {
      next(error);
    }
  });
  router.get("/:id/creatives", async (req, res, next) => {
    try {
      res.json(await service.adCreatives(req.actor!, req.params.id));
    } catch (error) {
      next(error);
    }
  });
  return router;
}
