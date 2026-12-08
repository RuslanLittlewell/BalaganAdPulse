## Context

See proposal.md for the motivation. A project key lives in `lead_intake_key`, one row per project, and `findLive` resolves a key to a project and its organization. A partner is a `PARTNER` membership bound to campaigns through `partner_campaign`. A partner sees the leads of its campaigns and the project's leads that name no campaign.

## Goals / Non-Goals

Goals: a key per partner that works on every existing intake entry point (Marquiz webhook, script, lead API) without a second endpoint family.

Non-goals: a key per campaign, a key the partner manages, a second Marquiz URL shape, changes to how the project key links leads.

## Decisions

A new table `partner_intake_key` holds one row per partner membership: `membership_id` unique, `key` unique, `allowed_sites`, `created_at`, `rotated_at`. It cascades with the membership, so deleting a partner's membership deletes the key. Key lookup also requires an active `PARTNER` membership with at least one campaign, so a partner who loses every campaign or is deactivated stops receiving leads without any cleanup code in the member use cases. Alternative: add a nullable `membership_id` to `lead_intake_key` and drop the unique constraint on `project_id`. Rejected, because every project-key query would then have to exclude partner rows.

Both tables share the `bk_` key format, so existing route validation and rate limiting stay as they are. `findLive` looks in `lead_intake_key` first, then in `partner_intake_key`, and returns the project, the organization, the allowed sites and, for a partner key, the partner's membership id. Alternative: a distinct prefix for partner keys. Rejected, because a prefix would force a second validation path for no gain; collisions across two 192-bit random values are not a practical risk, and each table keeps its own unique index.

Intake resolves the campaign for a partner key before it hands the lead to `deliverWebsite`. The lead intake gets an optional `partnerCampaignIds` list. Linking by `utm_campaign` runs inside that list only. When nothing matches, the first campaign of the list by name is used. Ad linking is unchanged and runs after the campaign is known. Alternative: link by UTM across the project and fall back to the partner's campaign. Rejected, because a tag naming another partner's campaign would then give that partner the lead.

The partner's campaign list is read from `partner_campaign` at delivery time, so a campaign added or removed later takes effect on the next lead.

Management endpoints sit under the project, next to the project key: `GET /projects/:id/partner-keys` lists the project's partners with their key or none, and `PUT`, `POST …/rotate`, `PUT …/sites` and `DELETE` on `/projects/:id/partners/:membershipId/website-key` change one key. They reuse the `partner` resource of the access policy, which already allows `ADMIN` and `CLIENT_ADMIN`, and the reach rules that keep a `CLIENT_ADMIN` inside its own clients. A partner outside reach answers 404. Each change writes an audit entry on the project, as the project key does.

The web panels read the partner list with one query and render a block per partner under the project block. The block reuses the existing snippet and sites components, so a partner block is the project block with a name heading. A reader without the `partner` right gets an empty list from the endpoint's gate and renders the project block alone.

## Risks / Trade-offs

A lead whose tag matches nothing lands on the partner's first campaign by name, which may be wrong for a partner with several campaigns → the card still shows the tags and a member can move the lead by hand.

A partner who holds campaigns in more than one project is not possible today (`partnerForMembership` takes one project) → the key is tied to the membership, and the project follows from its campaigns; the design assumes that rule stays.

## Migration Plan

One additive migration creates `partner_intake_key`. Nothing existing changes, so rollback is dropping the table and the code that reads it. No data is migrated.
