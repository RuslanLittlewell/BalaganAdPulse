## Why

A media buyer who counts leads per CRM board column also needs to know what each event costs: what an Opportunity or a Quote Sent costs at this campaign's spend. Today only the price of a Q lead and of a client are calculated, and the board columns sit mixed into the Качество · CRM group beside them.

## What Changes

- The CRM board columns of a project's campaign, ad set and ad tables move out of Качество · CRM into a new group, Этапы CRM, which follows Продажи · CRM.
- Every board column, the four fixed stages and every custom column, offers a second column, «Цена: <column name>», that divides the row's spend by the lead count of that column. It shows — when the count is 0 or the spend is unknown. The total row divides the total spend by the total count.
- The cost columns are hidden until a member turns them on. The count columns keep their ids, so saved choices, orders and widths still apply.
- The same columns appear on a shared project page.
- The dashboard's project table, Q лиды, CPQL, Клиенты, CAC, Продажи and ROAS stay as they are.

## Capabilities

### New Capabilities

### Modified Capabilities

- `performance-table-columns`: the funnel groups gain Этапы CRM, and the tables offer a cost column for each CRM board column.

## Impact

- `apps/web/src/widgets/performance-table`: the group list, the CRM board column builder and its figures.
- `apps/web/src/pages/project` and `apps/web/src/pages/campaign`: the figures take the row's spend.
- `apps/web/src/shared/config`: the group name and the cost label in both dictionaries.
- No API change and no Prisma change. The change builds on `project-crm-column-metrics`, which has to be archived first.
