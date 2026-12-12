## Why

A project's CRM board has the four fixed stages, renamed per project, and the project's own columns. Gealan, for one, has Новый, Квалифицированный, Opportunity, Quote Sent and Closed Won. A media buyer cannot see how many leads each of these columns holds next to the ad spend of a campaign. The campaign table offers only three fixed stages under generic names, and leads in the project's own columns are counted nowhere.

## What Changes

- The column chooser of a project's campaign table, and of the ad set and ad tables under it, offers one column per CRM board column of the project: the four fixed stages and every custom column.
- Each column carries the name the project's board gives it, so Gealan sees Opportunity and Quote Sent where other projects see Целевой and КП.
- A cell shows how many leads attributed to that row arrived in the selected period and now sit in that column.
- The board stage counts of the API also report the leads of custom columns, and the fixed stage NEW stays among them.
- The CRM columns stay hidden until a member turns them on. A saved layout that names a column the board no longer has keeps working.

## Capabilities

### New Capabilities

### Modified Capabilities

- `lead-crm`: the period counts per campaign, ad set and ad cover custom columns as well as the fixed stages.
- `performance-table-columns`: the campaign, ad set and ad tables offer one column per CRM board column of the project, under the board's names.

## Impact

- `apps/api/src/modules/leads`: the board stage counts query, its domain fold and its OpenAPI description.
- `apps/web/src/entities/lead`: the board stage counts type.
- `apps/web/src/widgets/performance-table`: the CRM column definitions and figures.
- `apps/web/src/pages/project` and `apps/web/src/pages/campaign`: the columns and cells built from the board's columns and names.
- No Prisma schema change and no migration.
