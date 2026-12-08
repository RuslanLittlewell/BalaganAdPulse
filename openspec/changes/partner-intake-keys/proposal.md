## Why

A client's partners work their own campaigns and run their own Marquiz quizzes and sites. Today a project has one website key, and every lead that arrives through it reaches a campaign only by its UTM tags. A partner's form cannot hand its leads to that partner, so the agency matches them by hand.

## What Changes

- A partner gets its own intake key. A request with that key creates leads on the partner's campaign, and the leads show on the partner's board.
- The same key works for a Marquiz webhook and for the website script and API, as the project key does.
- The organization's `ADMIN` and the client's `CLIENT_ADMIN` create, rotate, restrict and remove a partner's key from the partner's card in the contact book.
- The project's own key keeps its behavior. Its leads still reach a campaign by UTM tags.
- The Marquiz tab and the website tab of the CRM integrations window show the project key and, below it, one block per partner of the project.

## Capabilities

### New Capabilities

- `partner-intake-keys`: a key per partner, how it assigns leads to the partner's campaigns, who manages it and where it is shown.

### Modified Capabilities

- `website-lead-intake`: a project has one project key and may also have partner keys; a Marquiz address carries the key of a project or of a partner.

## Impact

- `apps/api/prisma`: a table of partner keys, one row per partner membership, with its own allowed sites.
- `apps/api/src/modules/leads`: key lookup resolves a key to a project or to a partner, and intake stamps the partner's campaign.
- `apps/api/src/modules/members`: removing a partner or the end of its last campaign access removes its key.
- `apps/web/src/features/website-leads`: the Marquiz and website panels list the partners' keys.
- `packages/access-policy`: no new resource, the existing `partner` resource decides who manages keys.
