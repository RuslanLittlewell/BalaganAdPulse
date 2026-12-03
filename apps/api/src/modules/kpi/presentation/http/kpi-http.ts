import { Router, type Request } from 'express';
import { AppError } from '#shared/domain/index.js';
import type { KpiLevel } from '#modules/kpi/domain/kpi.js';
import type { KpiUseCases } from '#modules/kpi/application/kpi-use-cases.js';
import { kpiInputSchema, projectKpiListSchema, projectKpiQuerySchema } from './kpi-schemas.js';

export function createKpiRouter(kpis: KpiUseCases) {
  const router = Router();
  const actor = (req: Request) => {
    if (!req.actor) throw new AppError('unauthorized', 'Authentication required');
    return req.actor;
  };
  const levels: Array<[string, (req: Request<{ id?: string }>) => KpiLevel]> = [
    ['/organization/kpi', () => ({ kind: 'organization' })],
    ['/campaigns/:id/kpi', (req) => ({ kind: 'campaign', id: req.params.id! })],
  ];
  for (const [path, levelOf] of levels) {
    router.get(path, async (req, res) => { res.json(await kpis.read(actor(req), levelOf(req))); });
    router.put(path, async (req, res) => {
      const current = actor(req);
      res.json(await kpis.set(current, levelOf(req), kpiInputSchema.parse(req.body)));
    });
    router.delete(path, async (req, res) => { await kpis.clear(actor(req), levelOf(req)); res.status(204).end(); });
  }
  router.get('/projects/:id/kpis', async (req, res) => {
    res.json(await kpis.listProject(actor(req), req.params.id, projectKpiQuerySchema.parse(req.query).month));
  });
  router.put('/projects/:id/kpis', async (req, res) => {
    res.json(await kpis.replaceProject(actor(req), req.params.id, projectKpiListSchema.parse(req.body)));
  });
  return router;
}
