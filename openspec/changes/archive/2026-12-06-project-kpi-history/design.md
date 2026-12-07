## Context

Project KPIs live in `project_kpi`, one row per KPI with a `position`, read and replaced as a whole list by `PUT /api/projects/:id/kpis`. The projects summary (`projectsSummary` in the campaigns module) attaches each project's current list to its figures, and the web measures every period against it: the project page tiles, the dashboard gauge and table, the project list markers. The Telegram summary reads the same projects summary for the month to date. The KPI-met notification checks the current month after a KPI change.

`KpiCard` renders the figure, then «План X · Y%», then a bar that is emerald when met and amber otherwise.

## Goals / Non-Goals

**Goals:**
- Keep each project's KPI list per month and measure each period against the month it ends in.
- Show the monthly goal, zone colours and the previous month on the KPI tile.

**Non-Goals:**
- History for campaign and organization KPIs.
- Editing a past month's KPIs.
- Blending two months' targets when a period spans them.
- A list of past months or a chart of how the target changed.

## Decisions

### A month table and a `month` column on `project_kpi`

`project_kpi_month` holds one row per project and month for which a list was saved (`month` is a `DATE`, always the first day of the month). Each `project_kpi` row gains `month` and references its month row, cascading on delete. A month's list is the rows of the greatest saved `month` at or below it. Saving upserts the current month's row and replaces its KPI rows, leaving other months alone.

The month row exists so that an emptied month stays empty: with KPI rows alone, clearing every KPI in December would leave no December rows, and December would fall back to November's list.

Alternative: store each month's list as JSON in `project_kpi_month`. Rejected: it would duplicate the row shape, the audit snapshots and the Prisma mapping that already exist, and JSON would lose the enum and decimal types.

Alternative: a change log with `valid_from` per KPI. Rejected: the list is replaced as a whole, so a whole-list snapshot per month is the simpler unit and needs no merging.

The KPI index becomes `(project_id, month, position)`. Reading a month takes the latest month row at or below it with its KPIs in one query; the projects summary does the same for every reachable project through a nested `take: 1`.

### The current month follows the application time zone

The month a save lands in is the month of `clock.now()` in `config.taskTimeZone`, the zone the Telegram summary already uses. A save at 00:30 on 1 December in Moscow lands in December, not in November as UTC would say.

### Migration keeps existing KPIs for all past months

The migration creates a month row for every project that holds KPIs, dated the first day of the month the project was created in (UTC), gives every KPI row that month, and swaps the index and foreign key. Past periods therefore keep measuring against the KPIs they show today, which matches the spec's rule for KPIs held before the change.

### A period uses the month of its last day

`kpiProgress` takes one target. Matching KPIs across two months' lists is undefined when the lists differ, so a period is measured against the list of the month its last day falls in, prorated over all its days as today. The projects summary names that month from `range.to`. On the web, the project page derives the month from the same range and passes it to `useProjectKpis(projectId, month)`.

### The edit control follows the month

`KpiTile` receives whether the period's month is the current month. When it is not, `controls` is false. The dialog always saves the current month and is opened with the current month's list, read with no `month`, so a manager never edits a past list by accident.

### The previous month comes from the projects summary

The previous-month line needs the previous month's list and its whole-month figures for the project and the accounts its KPIs name. `useProjectsSummary(previousMonthRange)` already returns both for every reachable project, and the dashboard reads the same query for the current month, so the cache is often warm. `KpiTile` matches a current KPI to a previous one by metric, result type, account and, for a manual KPI, name, then runs `kpiProgress` on that month's figures against that month's KPI.

Alternative: a dedicated `GET /projects/:id/kpis/previous` with figures. Rejected: it would duplicate the figures code the summary already has.

### The tile's new layout

The figure is followed by «из {goal}» for monthly metrics and manual KPIs, where the goal is the target times the number of whole months the period touches (one for any period inside a month). The bar takes the colour of the project list zones from `--kpi-marker-met`, `--kpi-marker-behind` and `--kpi-marker-danger` by the percentage capped at 100, and keeps the exceeded animation. «План X · Y%» moves below the bar. The previous month line follows in the same muted style.

## Risks / Trade-offs

- [A period crossing a month boundary uses only the later month's KPIs] → Stated in the spec; the default periods (this month, last month, last 7/30 days) mostly sit in one month or end in the current one.
- [Projects summary reads more rows as history grows] → Rows are few (at most a few dozen per project per month changed); the query is filtered to `month <= M` and indexed.
- [A project created long ago gets all its past months judged by today's KPIs] → Same as today's behaviour; the change cannot recover targets that were never stored.
- [The previous month line costs a second projects summary request] → It is cached by react-query and shared with the dashboard; the project page already issues the current one.

## Migration Plan

1. Migration `project_kpi_month`: create the month table, insert a month per project with KPIs from `project.created_at` truncated to the month, add `project_kpi.month` filled the same way and set `NOT NULL`, replace the `(project_id, position)` index with `(project_id, month, position)` and the project foreign key with one to the month row.
2. Existing data survives: every row keeps its values and gets a month.
3. Deploy the API and web together. Rollback: the old code ignores `month` and would read every month's rows as one list, so a rollback after the first save in a new month needs a revert migration that keeps only the latest month per project.
