## Why

Leads from a website, a Marquiz quiz or a table import often carry the Meta ad ID in a UTM tag,
for example `utm_term=120248687922910485`. The same ID is the external ID of an ad the Meta
import brought into the project, and that ad holds the creatives. Today such a lead is never
linked to the ad, so a member cannot see which creative brought it. Only leads from Meta lead
forms are linked to their ad.

## What Changes

- A website, quiz or imported lead is linked to the ad of its project whose external ID appears as
  a whole number in one of its UTM tags. A lead without a campaign also takes the campaign that
  holds the ad.
- The link is made when the lead arrives and again after every advertising import of the
  project, so leads that arrived before their ad was imported are linked later without member
  action. Leads already on boards are linked at their project's next advertising import.
- The Информация tab of such a lead names the linked ad and offers the creative preview that Meta
  leads already have.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lead-crm`: new requirements for linking a lead to the ad its UTM tags name and for showing that
  ad's creative from the lead.

## Impact

- API: the leads module links website and imported leads to ads when they arrive and after each
  advertising import.
- Web: the website and import source section of the lead panel names the ad and opens its
  creative preview.
- No schema change: leads already have `ad_id` and `campaign_id`.
- Partner reach: a lead without a campaign that gets the campaign of its ad moves from the
  unattributed leads to that campaign's leads.
