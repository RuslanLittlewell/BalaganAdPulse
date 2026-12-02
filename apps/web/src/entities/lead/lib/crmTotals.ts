import type { ProjectCrmFigures } from "../api/api.js";

export interface CrmTotals {
  qLeads: number;
  clients: number;
  sales: number;
  hasSuccessColumn: boolean;
}

const EMPTY: CrmTotals = { qLeads: 0, clients: 0, sales: 0, hasSuccessColumn: false };

const add = (total: CrmTotals, part: { qLeads: number; clients: number; sales: string }): CrmTotals => ({
  ...total,
  qLeads: total.qLeads + part.qLeads,
  clients: total.clients + part.clients,
  sales: total.sales + Number(part.sales),
});

export function crmTotalsOf(
  rows: readonly ProjectCrmFigures[] | undefined,
  scope: { projectId?: string | null; campaignId?: string | null } = {},
): CrmTotals | undefined {
  if (rows === undefined) return undefined;
  const inScope = scope.projectId ? rows.filter((row) => row.projectId === scope.projectId) : rows;
  if (scope.campaignId) {
    return inScope.reduce(
      (total, row) => {
        const campaign = row.campaigns.find((entry) => entry.campaignId === scope.campaignId);
        return campaign ? { ...add(total, campaign), hasSuccessColumn: total.hasSuccessColumn || row.hasSuccessColumn } : total;
      },
      EMPTY,
    );
  }
  return inScope.reduce(
    (total, row) => ({ ...add(total, row), hasSuccessColumn: total.hasSuccessColumn || row.hasSuccessColumn }),
    EMPTY,
  );
}
