import { PeriodControl, compareRange, usePeriod } from "@/features/period/index.js";
import { useAgencySummary } from "@/entities/campaign/index.js";
import { crmTotalsOf, useProjectCrmFigures } from "@/entities/lead/index.js";
import { useChooseSummaryTiles, useSummaryTiles } from "@/entities/summary-tiles/index.js";
import {
  ChannelPanel, KpiOverview, PerformanceSummary, ProjectPerformanceTable,
} from "@/widgets/agency-overview/index.js";
import { t } from "@/shared/config/index.js";
import { useAlerts } from "@/shared/ui/index.js";
import { useCan } from "@/features/permissions/index.js";
import { useAuth, useModuleEnabled } from "@/features/auth/index.js";

const DASHBOARD = { kind: "dashboard" } as const;

export function DashboardPage() {
  const { range } = usePeriod();
  const agency = useAgencySummary(range);
  const compared = compareRange(range);
  const previousAgency = useAgencySummary(compared ?? range);
  const crmEnabled = useModuleEnabled("CRM");
  const crmFigures = useProjectCrmFigures(range, { enabled: crmEnabled });
  const previousCrmFigures = useProjectCrmFigures(compared ?? range, { enabled: crmEnabled });
  const managesAgencyKpi = useCan("update", "organization");
  const tiles = useSummaryTiles(DASHBOARD);
  const chooseTiles = useChooseSummaryTiles(DASHBOARD);
  const { raise } = useAlerts();
  const hasTasks = useAuth().modules.includes("TASKS");

  return (
    <div className="flex min-h-0 flex-col gap-5 pb-5">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold text-foreground">{t("nav.dashboard")}</h1>
        <PeriodControl />
      </header>

      <PerformanceSummary
        tiles={tiles.data?.tiles ?? []}
        onTilesChange={tiles.data
          ? (next) => chooseTiles.mutate({ tiles: next }, { onError: () => raise(t("summary.notSaved")) })
          : undefined}
        range={range}
        currencyPerformances={agency.data}
        previousCurrencyPerformances={compared ? previousAgency.data : undefined}
        crmEnabled={crmEnabled}
        crm={crmTotalsOf(crmFigures.data)}
        previousCrm={compared ? crmTotalsOf(previousCrmFigures.data) : undefined}
        currency={null}
        kpi={managesAgencyKpi ? { scope: { kind: "organization" }, canEdit: true } : undefined}
      />

      <div className={`grid gap-5 md:grid-cols-2 ${hasTasks ? "xl:grid-cols-4" : "xl:grid-cols-3"}`}>
        <KpiOverview />
        <ChannelPanel range={range} />
      </div>

      <ProjectPerformanceTable range={range} />
    </div>
  );
}
