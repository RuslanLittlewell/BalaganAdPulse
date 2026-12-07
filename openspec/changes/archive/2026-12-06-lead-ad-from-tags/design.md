## Context

A lead already has `ad_id` and `campaign_id`. Meta form leads set both at intake from the IDs Meta
reports, and `linkAttribution` sets them again after every advertising import for leads whose
campaign or ad was missing; the import worker then announces the board. Website and quiz leads
only take a campaign from `utm_campaign`. Table imports take a campaign, and an ad, only from the
campaign column or `utm_campaign`. All three keep their UTM tags in `lead_web_source`. Creatives
belong to an ad and load through `/api/ads/:id/creatives`, which the lead panel already opens
for Meta leads through `CreativePreviewDialog`. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- Link website, quiz and imported leads to the ad their UTM tags name, at arrival and after each
  advertising import.
- Offer the creative preview from those leads.

**Non-Goals:**

- Reading ad IDs from the page address, the referrer or the form answers.
- Linking leads created by a member, or replacing an ad link a lead already has.
- Changing how a campaign is found from `utm_campaign` or from the campaign column.

## Decisions

- One SQL statement links the tagged leads of a project. It splits the five UTM tags into runs of
  six or more digits. A run names an ad of the project's campaigns when it equals the ad's
  `external_id`, or when it equals the `external_id` of the ad's set and either a tag equals the
  ad's name, ignoring case and surrounding spaces, or the set has only that ad. The statement
  keeps the leads that are named exactly one ad, and sets `ad_id` and, when it is empty,
  `campaign_id`. A lead with a campaign only matches ads of that campaign.
- The ad set rule comes from the production data: all 103 leads that carry an ID name an ad set
  in `utm_term` (Meta's `{{adset.id}}`) and the ad in `utm_content` (`{{ad.name}}`), and none
  carries an ad ID. The ad name and the ad set ID together find exactly one ad for each of them.
  Linking the lead to the ad set alone was rejected: a lead holds an ad, not an ad set, and a set
  with several ads would show creatives that did not bring the lead. Matching the ad name without
  an ID was rejected because ad names repeat across sets. Matching in SQL keeps
  the work to one round trip per project. The digit pattern is the one the table import already
  uses for campaign values, written as `[0-9]{6,}` because a tagged template would drop `\d`.
  Exact equality with a whole tag was rejected because templates often add words around the ID,
  as in `ag:120251497757350251`.
- The statement lives in one infrastructure function that the intake repository and the import
  repository both call inside their transactions. Website and quiz leads are linked right after
  they are created, imported rows right after they are written, and every project after an
  advertising import through the existing `linkAttribution`. No new port reaches across modules.
- A lead without a campaign takes the campaign of its ad, as the table import already does for an
  ad ID in the campaign column. Leaving the campaign empty was rejected: a partner who sees
  unattributed leads would be shown the name of an ad of a campaign they do not work on, and its
  preview would be refused.
- Leads already on boards are not backfilled by a migration. Every connected project has a daily
  advertising import, and the button Обновить runs one at once, so existing leads are linked
  within a day by the same statement. A migration would repeat the statement in a second place.
- The web passes the linked ad to the website source section, which names it and shows the same
  preview button as the Meta source section.

## Risks / Trade-offs

- [A tag holds a number that is also another ad's ID by chance] → Meta IDs are 15 or more digits
  and the ad must belong to the same project, so a false match is unlikely. Several matching ads
  link none.
- [A lead moves between partners] → A lead that had no campaign and gets one through its ad is
  shown to that campaign's partners only. This is the attribution the table import already makes.
- [Existing leads wait for the next import] → At most a day, or at once after Обновить.
