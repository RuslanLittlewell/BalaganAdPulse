## Why

Leads from a website, a Marquiz quiz or a table import carry Meta IDs and names in their UTM
tags. In the production data the leads with an ID carry the ad set ID in `utm_term`, for example
`120248687157100485`, and the ad name in `utm_content`, for example
`1 creo | vid | broad - house | 18.11.26`. The ad set and its ads are in the project, and the ad
holds the creatives. Today such a lead is never linked to the ad, so a member cannot see which
creative brought it. Only leads from Meta lead forms are linked to their ad.

## What Changes

- A website, quiz or imported lead is linked to an ad of its project named by its UTM tags: an
  ad's external ID, or an ad set's external ID together with the name of one of its ads (or the
  set's only ad). A lead without a campaign also takes the campaign that holds the ad.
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
