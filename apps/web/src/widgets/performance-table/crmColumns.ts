import type { CrmTotals, ProjectCrmFigures } from "@/entities/lead/index.js";
import { t } from "@/shared/config/index.js";
import { formatCount, formatCurrency, formatMultiple, formatRatio } from "@/shared/lib/index.js";
import type { ExtraColumn } from "./figureColumns.js";

export function crmColumns(): ExtraColumn[] {
  return [
    { id: "qLeads", label: t("metric.qLeads"), group: "quality", format: (value) => formatCount(value), shown: true },
    { id: "cpql", label: t("metric.cpql"), group: "quality", format: (value, currency) => formatRatio(value, currency), shown: true },
    { id: "clients", label: t("metric.clients"), group: "sales", format: (value) => formatCount(value), shown: true },
    { id: "cac", label: t("metric.cac"), group: "sales", format: (value, currency) => formatRatio(value, currency), shown: true },
    { id: "sales", label: t("metric.sales"), group: "sales", format: (value, currency) => formatCurrency(value, currency), shown: true },
    { id: "roas", label: t("metric.roas"), group: "sales", format: (value) => formatMultiple(value), shown: true },
  ];
}

const per = (spend: number, count: number) => (count > 0 ? spend / count : null);

export function crmFigures(crm: CrmTotals | undefined, spend: number): Record<string, number | null> {
  if (crm === undefined) return {};
  const sold = crm.hasSuccessColumn ? crm : null;
  return {
    qLeads: crm.qLeads,
    cpql: per(spend, crm.qLeads),
    clients: sold ? sold.clients : null,
    cac: sold ? per(spend, sold.clients) : null,
    sales: sold ? sold.sales : null,
    roas: sold && spend > 0 ? sold.sales / spend : null,
  };
}

export function sumCrm(parts: readonly (CrmTotals | undefined)[]): CrmTotals | undefined {
  const known = parts.filter((part): part is CrmTotals => part !== undefined);
  if (known.length === 0) return undefined;
  return known.reduce((total, part) => ({
    qLeads: total.qLeads + part.qLeads,
    clients: total.clients + part.clients,
    sales: total.sales + part.sales,
    hasSuccessColumn: total.hasSuccessColumn || part.hasSuccessColumn,
  }));
}

export function campaignCrm(
  rows: readonly ProjectCrmFigures[] | undefined,
  projectId: string,
  campaignId: string,
): CrmTotals | undefined {
  if (rows === undefined) return undefined;
  const project = rows.find((row) => row.projectId === projectId);
  const campaign = project?.campaigns.find((entry) => entry.campaignId === campaignId);
  return {
    qLeads: campaign?.qLeads ?? 0,
    clients: campaign?.clients ?? 0,
    sales: Number(campaign?.sales ?? 0),
    hasSuccessColumn: project?.hasSuccessColumn ?? false,
  };
}
