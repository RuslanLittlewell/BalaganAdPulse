## Why

A Marquiz integration belongs to a project, like the website key it uses. Giving each
campaign a webhook address of its own makes a member paste one address per quiz and choose
a campaign first, while the leads already carry UTM tags that say which campaign and ad
brought them. The campaign should follow from the tags, not from the address.

## What Changes

- The Marquiz webhook has one address per project: `POST /api/intake/marquiz/:key`.
- **BREAKING**: `POST /api/intake/marquiz/:key/:campaignId` is removed. A quiz still posting to
  it gets 404 and creates no lead.
- The Marquiz tab of the CRM integrations window always shows the project address. It no
  longer asks for a campaign, whatever the project's CRM by campaign setting says.
- A lead from the webhook reaches a campaign through its UTM tags, as every website lead
  does: `utm_campaign` for the campaign, and the ad set and ad name tags for the ad and the
  campaign that holds it.
- The unarchived change `marquiz-campaign-webhooks` is withdrawn, because it specifies the
  address this change removes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `website-lead-intake`: the Marquiz integration is per project, with one address, and a lead's
  campaign comes from its UTM tags.

## Impact

- API: the campaign route and the campaign lookup in the intake path are removed, with their
  OpenAPI entry and tests.
- Web: the Marquiz panel loses its campaign mode; the integrations window stops passing it the
  CRM by campaign setting and the menu's campaign; the campaign copy in `ru.ts` and `en.ts`
  is removed.
- No schema change.
- Quizzes already set up with a campaign address stop delivering until their address is
  replaced with the project address.
