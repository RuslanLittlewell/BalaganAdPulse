## Why

A project keeps one list of KPIs, and every period is measured against it. When a manager raises the lead target in December, November is suddenly judged against the December target, and nobody can see how last month went against the plan it really had. The KPI tile also shows only the period's figure and the prorated plan, so a reader cannot tell how far the month's goal is.

## What Changes

- A project keeps its KPI list per calendar month. Saving the KPIs changes the current month only; earlier months keep the list they had.
- A period is measured against the KPIs of the month its last day falls in. This applies to the project page, the dashboard gauge, the dashboard project table, the project list markers and the Telegram summary.
- The project KPI dialog edits the current month. A tile of a period that ends in an earlier month shows that month's KPIs without controls to change them.
- The KPI tile shows the actual figure against the monthly goal as «17 из 165», a progress bar coloured by the zones the project list uses, and the prorated plan with the percentage below it.
- A project KPI tile adds a line with the previous month: its figure, its own target and the percentage, when that month held the same KPI.
- `GET /api/projects/:id/kpis` takes an optional `month`. The projects summary returns, for each project, the KPIs of the month its range ends in.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `kpi-targets`: project KPIs are kept per month and periods are measured against the month they end in; the KPI tile shows the monthly goal, zone colours and the previous month.

## Impact

- Prisma: a new `project_kpi_month` table and a `month` column on `project_kpi`; one migration fills both for existing KPIs.
- API: `kpi` module (repository, use cases, schemas, OpenAPI), the campaigns module's project reach that feeds the projects summary, the Telegram summary through that summary.
- Web: `entities/kpi` queries, `features/kpi-target` (`KpiCard`, `KpiTile`, `ProjectKpiDialog`), the project page and the copy in `ru.ts` and `en.ts`.
- Campaign and organization KPIs are unchanged.
