## Why

The platform administrator sees an organization as one row and cannot tell who works in it without signing in as one of them.

## What Changes

- A row of the organizations table expands, like a row of the campaigns table, to list the organization's people.
- Each person shows name, login or email, role, status, whether the Telegram bot is linked, and the last visit.
- `GET /platform/organizations/:id/members` returns that list to the platform administrator.

## Capabilities

### Modified Capabilities

- `platform-administration`: the people of an organization are listed on demand.

## Impact

- `apps/api/src/modules/platform`: a members read in the registry, the use case and the router.
- `apps/web`: the organization table's expandable row and its query.
