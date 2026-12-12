## 1. API

- [x] 1.1 Count custom column leads in the board stage counts: group by `columnId` too, fold them into a `columns` map on each campaign, ad set and ad entry, and update the `BoardStageCounts` schema and the endpoint's OpenAPI description
- [x] 1.2 Test the board stage counts against the real database: a lead in a custom column, a fixed stage as before, the roll-up to ad sets, a lead without a campaign, the arrival window and an unreachable board

## 2. Web

- [x] 2.1 Add the `columns` map to the `BoardStageCounts` type and rebuild `crmStageColumns` and `crmStageFigures` on the board's column list, with `crm-<STAGE>` and `crm-column-<id>` ids and the board's names
- [x] 2.2 Offer the board columns in the campaign table of `ProjectOverview`, in the ad set and ad tables of `CampaignPage` and in the shared project view, hidden by default and in Качество · CRM, with the total row summing the listed rows
- [x] 2.3 Test the column builder and the figures: names from the board, ids of fixed stages unchanged, custom column ids, zero for a missing entry, a saved id the board no longer has

## 3. Check

- [x] 3.1 Run `npm test` and `npm run test:web`, then open Gealan's campaign table locally and turn on Opportunity, Quote Sent and Closed Won
