## Context

`POST /api/intake/marquiz/:key` creates a website lead in the key's project. A second route,
`/marquiz/:key/:campaignId`, passes a campaign through the intake, which links the lead to it
before it tries `utm_campaign`. The Marquiz panel has a campaign mode that asks for a campaign
when the project is worked by campaign. The campaign lookup (`campaignInProject`) exists only for
this route. Campaign linking from tags, and ad linking from the ad set and ad name, already run
for every website lead.

## Goals / Non-Goals

**Goals:**
- One Marquiz address per project, with campaigns decided by UTM tags.
- Remove the code and copy that only served the campaign address.

**Non-Goals:**
- New UTM matching rules. The existing rules for `utm_campaign` and for ads stay as they are.
- Redirecting or keeping the removed address alive.
- Relinking leads that arrived through a campaign address.

## Decisions

- **Remove the route instead of ignoring the campaign.** A request to the old address gets 404 from
  the router and creates no lead. Ignoring the segment would keep old quizzes delivering, but
  the member chose to cut them off, so a quiz that still targets a campaign address is visible
  as a failure rather than quietly working under a rule that no longer exists.
- **Delete the campaign parameter through the layers.** `campaignId` leaves the received lead,
  the intake call and `deliverWebsite`, and `campaignInProject` leaves the port and the Prisma
  repository. Nothing else reads them.
- **The panel shows the project address only.** `byCampaign` and `campaignId` leave
  `MarquizPanelProps`, the campaign select and its copy go, and the integrations window stops
  reading the setting for the Marquiz tab.
- **Withdraw `marquiz-campaign-webhooks`.** It is not archived, so archiving it later would
  add the requirement this change forbids. Its directory is deleted; git keeps it.
- **Archive order.** `marquiz-lead-intake` adds the Marquiz requirement to the main spec, and this
  change adds the project-address requirement beside it, so `marquiz-lead-intake` is archived
  first.

## Risks / Trade-offs

- Quizzes already set up with a campaign address stop delivering leads → each needs the project
  address pasted in; the loss shows as a 404 in Marquiz's webhook log.
- A quiz that sends no `utm_campaign` gives leads without a campaign → they stay on the board
  under all campaigns and a member can set the campaign by hand.
