## 1. Web

- [x] 1.1 Add the `stages` group after `sales` with its name in both dictionaries, move the board count columns into it and build `crm-cost-<STAGE>` and `crm-cost-column-<id>` cost columns for every board column, with the cost label in both dictionaries
- [x] 1.2 Give `crmBoardFigures` the row's spend and return the costs beside the counts, and pass the spend from the campaign table of `ProjectOverview`, its total row and the ad set and ad tables of `CampaignPage`
- [x] 1.3 Test the cost figures and columns: a cost from spend and count, — for a count of 0 or no spend, the total row, ids and names, every board column offered, the group of the board columns, and a saved choice naming a column the board lost

## 2. Check

- [x] 2.1 Run `npm test` and `npm run test:web`, then open Gealan's campaign table locally and turn on a count and a cost under Этапы CRM
