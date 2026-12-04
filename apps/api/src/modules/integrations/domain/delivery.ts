import type { ImportedEntity, ImportedStatus } from "./snapshot.js";

const RUNNING: ReadonlySet<ImportedStatus> = new Set(["ACTIVE", "LEARNING"]);

const runs = (entity: ImportedEntity) => RUNNING.has(entity.status);

function pausedWithout(parents: readonly ImportedEntity[], children: readonly ImportedEntity[]): ImportedEntity[] {
  const fed = new Set(children.filter(runs).map((child) => child.parentId));
  return parents.map((parent) => (runs(parent) && !fed.has(parent.id) ? { ...parent, status: "PAUSED" } : parent));
}

export function deliveredByAds<T extends { campaigns: ImportedEntity[]; adSets: ImportedEntity[]; ads: ImportedEntity[] }>(hierarchy: T): T {
  const adSets = pausedWithout(hierarchy.adSets, hierarchy.ads);
  return { ...hierarchy, adSets, campaigns: pausedWithout(hierarchy.campaigns, adSets) };
}
