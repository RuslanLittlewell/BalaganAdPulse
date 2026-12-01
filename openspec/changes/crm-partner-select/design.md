## Context

The CRM menu column (`CrmNav`) shows the campaign multi-select when the board's project has CRM
by campaign on. The checked campaigns live in the address as `campaign` parameters, and every
view reads them through `useCampaignScope`. `GET /api/members?clientId=&projectId=` lists the
client's people, including each partner bound to a campaign of the project, with all the
campaigns that partner is bound to. The API lets the admin and the client admin call it, and
managers as an exception. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- Let a member scope the CRM to one partner's campaigns in one step.

**Non-Goals:**

- Showing the board exactly as the partner sees it, including the leads without a campaign that
  partners also see.
- A partner select for projects without CRM by campaign.

## Decisions

- The partner choice is not stored. The checked campaigns stay the only scope, and the partner
  select shows the partner whose campaigns of the project equal the checked set. A `partner`
  parameter in the address was rejected: it would have to be kept in step with the campaign
  parameters and released whenever they change, with the same result on screen.
- The partners come from the existing `useClientMembers(clientId, projectId)` query, kept to the
  role `PARTNER` and to their campaigns of this project, sorted by name. Partners with no campaign
  of the project are left out.
- The select appears for the roles the API lets list a client's people, `ADMIN` and
  `CLIENT_ADMIN` through the `member` read permission and `MANAGER` by name, as the API does.
  The query is not sent for other roles, so it cannot fail for them.
- When two partners have the same campaigns of the project, the select shows the first of them by
  name. Both stand for the same scope.
- The control is the searchable single select already used for the board picker, with Все
  партнёры pinned on top.

## Risks / Trade-offs

- [A partner's campaign is removed while it is checked] → The campaign scope already drops
  campaigns the project no longer has, and the select then shows the partner only if the
  remaining set still matches.
