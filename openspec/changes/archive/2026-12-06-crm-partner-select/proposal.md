## Why

In a project with CRM по кампаниям, an agency or client member often needs to see the leads a
particular partner works on. Today they have to remember which campaigns were given to that
partner and check them one by one in the campaign select.

## What Changes

- When the selected board's project has CRM по кампаниям on and has partners, the CRM menu column
  shows a partner select under the board picker, above the campaign select.
- Choosing a partner checks exactly that partner's campaigns of the project in the campaign
  select, so the board, the table and the tasks view show their leads at once.
- Picking Все партнёры clears the campaign choice. Checking campaigns by hand shows the partner
  whose campaigns match the choice exactly, or Все партнёры.
- The select appears for members who may list the client's people: the agency admin, the client
  admin and managers. Partners, clients and guests do not see it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `crm-navigation`: a new requirement for scoping the CRM to the campaigns of a partner.

## Impact

- Web: the CRM menu column and its Russian and English copy.
- No API or data changes: the client's member list already names each partner's campaigns.
