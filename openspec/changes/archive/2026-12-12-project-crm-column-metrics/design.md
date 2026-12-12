## Context

A lead sits in exactly one place of its board: a fixed stage (`Lead.stage`) or a custom column (`Lead.columnId`), never both. `GET /boards/:boardKey/stage-counts` groups leads by campaign, ad and `stage` and drops every lead whose stage is null, so leads of custom columns vanish. The web turns the result into table columns with `crmStageColumns`, which lists `QUALIFIED`, `TARGET` and `PROPOSAL` under the dictionary names and ignores the names a project gave its stages. `GET /boards/:boardKey/columns` already returns every board column with its id, kind, name and position, fixed stages included, under the board's own names.

## Goals / Non-Goals

**Goals:**
- A table column for every board column of the project, named as the board names it.
- Counts for custom columns at campaign, ad set and ad level.
- Saved layouts keep working.

**Non-Goals:**
- The dashboard project table. It spans projects with different boards, so it keeps its four fixed stage columns.
- Q leads, clients and sales. They keep their rules from `projectCrmFigures`.
- Any change to how leads are placed, moved or attributed.

## Decisions

Counts stay in the existing endpoint and grow additively. Each campaign, ad set and ad entry keeps its four stage counts and gains `columns`, a map from custom column id to count that holds only non-zero entries. Old clients ignore the new key. The query groups by `columnId` as well and folds a group into `stage` or `columns[columnId]` with the existing `placementOf` idea in reverse. A second endpoint would repeat the arrival window, the reachability filter and the roll-up from ads to ad sets.

Table columns come from the board's column list, not from a constant. The page already holds the board's key, so it calls `useLeadColumns` and builds one column per entry with its name and position. Column ids are `crm-<STAGE>` for fixed stages, which equals today's ids for `QUALIFIED`, `TARGET` and `PROPOSAL`, and `crm-column-<uuid>` for custom columns. Keeping the old ids means saved visibility, order and width carry over with no migration of stored layouts. `crm-NEW` is new and starts hidden.

All of these columns join the Качество · CRM group and start hidden. A custom column could be a sale (Closed Won) or a loss, and the board marks only success columns, so a fixed assignment to Продажи · CRM would be wrong for half of them. The member orders them with the existing reorder controls.

A saved layout that names an id the board lacks is filtered when the table builds its column list, as the layout code already does for ids it does not know. The CRM module flag gates the board columns the same way it gates the current stage columns.

The labels follow the board's current names. The column list is cached five minutes by `useLeadColumns`, and the rename mutations already invalidate it, so a rename shows without a reload.

## Risks / Trade-offs

- A board with twenty custom columns adds twenty chooser rows. The chooser has a search field, and the columns stay hidden by default.
- Grouping by `columnId` raises the number of groups the query returns. Leads are already filtered by project and period, and the count of columns per board is capped at 20, so the result stays small.
- A project share link renders the same tables and needs the board's column list, so the list of a board joins the reads a share link may make, under the same CRM module gate as the stage counts. It exposes names, colors and ids of columns only, and no lead data.

## Migration Plan

No Prisma schema change and no migration. The endpoint's response only gains a key, so the API and the web ship in any order. Existing saved layouts keep their ids and apply unchanged.
