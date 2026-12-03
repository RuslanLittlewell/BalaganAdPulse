## 1. KPI history in the API

- [x] 1.1 Add `ProjectKpiMonth` and `month` on `ProjectKpi` in `kpi.prisma` with the `(project_id, month, position)` index, and write the migration that fills it from the project's creation month
- [x] 1.2 Read and replace project KPIs by month in `PrismaProjectKpiRepository`: `list(projectId, month)` returns the latest month at or before it, `replace` writes the current month only
- [x] 1.3 Compute the current month in the application time zone in the KPI use cases, and accept an optional `month` (`YYYY-MM`) on `GET /projects/:id/kpis` with schema and OpenAPI
- [x] 1.4 Return the KPIs of the month of `range.to` from the projects summary through the campaigns module's project reach
- [x] 1.5 Cover with API tests: saving keeps the previous month, a month without changes inherits, a month before the first list is empty, existing KPIs migrate to every month, an invalid month is 400, the projects summary uses the month the range ends in, the KPI-met check uses the current month

## 2. KPI tile and project page

- [x] 2.1 Pass `month` through `useProjectKpis` and the KPI query keys, and derive the period's month on the project page
- [x] 2.2 Rework `KpiCard`: «N из N» for monthly and manual KPIs, zone-coloured progress bar, «План X · Y%» below it
- [x] 2.3 Hide the edit controls on project KPI tiles of a period that ends before the current month, and open the dialog with the current month's list
- [x] 2.4 Add the previous month line to project KPI tiles from the projects summary of the previous month, matching KPIs by metric, result type, account and name
- [x] 2.5 Add the copy to `ru.ts` and `en.ts`
- [x] 2.6 Cover the pure helpers (goal for the period's months, zone of a percentage, matching a previous KPI, previous month range) with web tests

## 3. Wrap up

- [x] 3.1 Run `npm test` and `npm run test:web` green
- [ ] 3.2 On prod, apply the migration with the deploy and check a project's tiles for this month and the last
