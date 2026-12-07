## Why

The campaign table on a project page and the project table on the dashboard list their figures as one flat row of columns, so a reader cannot see where reach ends and leads begin, and the CRM figures the summary cards already show (Q лиды, CPQL, Клиенты, CAC, Продажи) are missing from the tables. The redesign of the project page (block 6a, points 13 to 15) groups the columns by funnel stage, adds those figures, moves the column chooser above the table and marks each row with its KPI.

## What Changes

- Figure columns are grouped by funnel stage under a second header row: Охват (Показы, Охват, Частота, CPM), Клики (Клики, CTR, CPC), Лиды (Лиды, CPL, CR в заявку, Результаты, Цена результата and the result type columns), Качество · CRM (Q лиды, CPQL and the CRM stage columns), Продажи · CRM (Клиенты, CAC, Продажи, ROAS). Расход and, on the dashboard, Выполнение KPI stand alone before the groups. A line separates the name column and each group.
- Columns keep the visibility a member chose; a column moves only within its group, and a saved order is kept within each group.
- New columns: CR в заявку (leads per click) in every performance table; Q лиды, CPQL, Клиенты, CAC and Продажи in the project campaign table and the dashboard project table when the CRM module is on, computed as the summary cards compute them. A member who chose columns before sees the new columns once, as with result type columns.
- **BREAKING** ROAS in the tables becomes CRM sales divided by spend, as on the ROAS card, and moves to Продажи · CRM. The ROAS from Meta pixel revenue leaves the tables; a table without CRM figures offers no ROAS.
- The column chooser leaves the table's header for a «Колонки N» button above the table, beside «Только активные», where N counts the shown figure columns. The chooser lists the columns under their group names.
- A row of the project campaign table shows the campaign's KPI as a coloured stripe beside its name and its delivery status below it; the total row reads «Итого · 3 кампании». Each row that opens something ends with a chevron.
- The dashboard project table shows Выполнение KPI before Расход and keeps its sparkline; it has no total row.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `performance-table-columns`: grouped columns, moves within a group, the chooser above the table, the row stripe, the total count and the end chevron.
- `campaign-metrics`: the CR в заявку and CRM columns, ROAS from CRM sales, the total row example that relied on pixel ROAS.
- `kpi-targets`: the dashboard's Выполнение KPI column stands before Расход.

## Impact

- Web only: `widgets/performance-table` (table, column layout store, a new column chooser component, column groups and CRM figures), `entities/campaign` (`METRIC_COLUMNS` loses ROAS), `pages/project/ProjectOverview.tsx`, `widgets/agency-overview/ProjectPerformanceTable.tsx`, `pages/campaign/CampaignPage.tsx`, and the copy in `ru.ts` and `en.ts`.
- No API change: the CRM figures come from the projects CRM figures request the pages already make.
- Saved column layouts in local storage keep working; their order applies within groups.
