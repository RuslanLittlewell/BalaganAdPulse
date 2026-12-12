## Context

`project-crm-column-metrics` adds one count column per CRM board column to the project's tables, built by `crmBoardColumns` and filled by `crmBoardFigures`, all in the `quality` group. Column groups are a closed list in `figureColumns.ts`, drawn in that order, each with a dictionary name `table.group.<id>`. A row's figures are plain numbers keyed by column id, and a column's `format` turns one into text, with `null` drawing as —. The pages already hold each row's spend and the total row's spend, as they do for CPQL and CAC.

## Goals / Non-Goals

**Goals:**
- A cost for every board column of the project, beside its count.
- A group of their own for the board's columns.
- Saved layouts keep working.

**Non-Goals:**
- Changing Q лиды, CPQL, Клиенты, CAC, Продажи or ROAS.
- The dashboard's project table.
- Any API change.

## Decisions

A new group `stages` joins `COLUMN_GROUPS` after `sales`, named Этапы CRM, and the board columns, counts and costs, belong to it. Counts keep their ids, so `visibleColumnIds` and the saved width and order, which are keyed by id, still find them. Order saved per group is read by id within each group, so a count whose group changed lands at the end of its new group, in the board's order, unless the member had moved it. The spec says an order saved before applies within each group, which is the rule `orderedColumnIds` already follows.

A cost column's id is `crm-cost-<STAGE>` for a fixed stage and `crm-cost-column-<id>` for a custom column. The figure is spend divided by the count of that column, and `null` when the count is 0 or the spend is 0 or missing. `crmBoardFigures` takes the row's spend as a third argument and returns counts and costs together, so the pages pass the spend they already pass to `crmFigures`. The total row passes the total spend with the summed counts, which equals the quotient of the sums the spec asks for.

The cost columns reuse the CPQL formatter, `formatRatio` with the currency, so a cost reads like the other prices in the table.

The chooser offers every board column's cost whatever its count column shows, because the cost figure is computed from the counts the page already fetches for every board column. No count column has to be shown for it to work.

The fallback that `crmBoardColumns` keeps while the board's list is unknown, the four fixed stages under the dictionary names, gets the same cost columns.

The dictionary gains `table.group.stages` and a cost label with a placeholder for the column name, in `ru.ts` and `en.ts`.

## Risks / Trade-offs

- A count saved under Качество · CRM moves to a new group, so a member who arranged it beside Q лиды sees it elsewhere. The column and its width stay, and the member can move it within the group.
- A board with twenty custom columns offers forty columns in Этапы CRM. The chooser has a search field, and they are hidden by default.
- Spend is in the project's currency while the count has no unit, so the quotient has the same meaning as CPQL. A campaign with spend in another currency than the project's budget currency reads as the other price columns do.

## Migration Plan

No Prisma schema change, no API change and no stored data to migrate. Saved column choices, orders and widths are keyed by ids that do not change. The change ships after `project-crm-column-metrics`, whose count columns it moves.
