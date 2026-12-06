## Context

`widgets/performance-table/PerformanceTable.tsx` draws every figure table: the campaign table on a project page, the ad set table on a campaign page and the project table on the dashboard. It builds its columns from `METRIC_COLUMNS` in `entities/campaign` and the `extraColumns` a page passes (result types, CRM stages, the dashboard's KPI percent), keeps widths, order and visibility per table in the persisted `useColumnWidths` store, and opens its column chooser from an ellipsis button in the header's last cell. The CRM figures per project and per campaign (`qLeads`, `clients`, `sales`, `hasSuccessColumn`) already arrive through `useProjectCrmFigures`, which the project page and the dashboard read for their summary cards; `cardChange.valueOf` derives CPQL, CAC and ROAS from them.

## Goals / Non-Goals

**Goals:**
- One grouped header for all three tables, driven by a single description of the groups.
- The chooser outside the table, without passing a button into the table.
- CRM columns computed exactly as the cards compute them.

**Non-Goals:**
- CRM figures per ad set or ad; the campaign page offers no CRM sales columns.
- A total row on the dashboard; its projects use different currencies.
- The colour system and fonts of the redesign (points 1 to 3 of block 6a).

## Decisions

### Groups are a property of a column

Each figure column carries an optional `group` (`reach`, `clicks`, `leads`, `quality`, `sales`); a column without one stands before the groups. The built-in columns get theirs from a map in the widget, an `ExtraColumn` from the page (result types in `leads`, CRM stages and Q лиды in `quality`, sales figures in `sales`, the KPI percent none). One pure function, `layoutColumns`, takes the columns, the saved order and the visible ids and returns the shown columns grouped in group order, the saved order applied inside each group. The header, the rows, the moves and the chooser all read that one result.

Alternative: a fixed list of 17 column ids per table. Rejected: result type and stage columns vary per project and would each need a place in every list.

### Moves stay inside a group

`moveColumn` swaps a column with its shown neighbour only when both are in the same group, and the ungrouped columns offer no moves, so Выполнение KPI always stands before Расход. An order saved before groups keeps its relative order inside each group, so no stored layout needs migrating.

### The chooser is its own component

`PerformanceColumns` renders the «Колонки N» button and the dropdown, reading the same store through a shared hook `useTableColumns(tableKey, extraColumns, inheritFrom)` that also runs the per-account copy of a layout. Each page renders it in the row above its table and passes the same `tableKey`, `inheritFrom` and `extraColumns` it passes to `PerformanceTable`. This keeps the rule that a component renders its own buttons; the table no longer renders a chooser.

Alternative: the table renders a toolbar with the account tabs and the switch. Rejected: the project page shows the same tabs above the SEO overview, and the campaign KPI strip sits between the toolbar and the table.

### New columns appear once

`visibleColumnIds` already shows an extra column marked `shown` the first time it is offered. The same rule now covers the built-in columns: CR в заявку is new, and a layout saved before `offeredColumns` existed counts as having seen the columns that existed then, a frozen list, instead of every current built-in column. The CRM columns are extras marked `shown`.

### ROAS is a CRM column under the old id

ROAS leaves `METRIC_COLUMNS`, and the CRM ROAS column keeps the id `roas`, so a member who had hidden ROAS keeps it hidden and one who showed it sees the CRM figure in its place. Tables without CRM figures do not offer it.

### CR в заявку is derived in the widget

`Performance` carries no CR, so the widget adds a derived built-in column `cr` with its own value function, used for the cell, the total and sorting. The other built-in columns keep reading `Performance` fields.

### CRM figures per row

`crmFigures(crm, spend)` in the widget turns a `CrmTotals` and a row's spend into the six values, `null` where a figure cannot be computed, which the column formats as a dash. The project page sums the CRM figures of the listed campaigns for the total row with `crmTotalsOf` per campaign, so the total matches the rows rather than the whole project.

### The row's KPI and the total count

The tone the table already receives draws a 3 px rounded stripe left of the name instead of a 4 px border, and the page's `note` holds the status alone. `PerformanceTable` takes a `totalsNote`, which the project page fills with the count and the plural form from `Intl.PluralRules`, as the activity log does. The reserved last column shows a chevron on rows that open something.

## Risks / Trade-offs

- [A member who reordered across stages loses that arrangement] → Their order still applies inside each group; grouping is what the redesign asks for.
- [Pixel ROAS disappears for advertisers who track purchase value in Meta] → The user chose this; the ROAS KPI keeps using revenue and is unaffected.
- [Two components must receive the same column props] → The pages build the props once and spread them into both.
