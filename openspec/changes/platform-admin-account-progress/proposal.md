## Why

The platform administrator sees only who an organization is and whether its first
administrator accepted the invitation. They cannot tell whether a new account got set up
or whether anyone still uses it, so stalled trials and dead accounts stay invisible.

## What Changes

- The organization list in the platform area shows an onboarding tracker for each
  organization: how many of the administrator's first steps are done, and which ones.
- The list shows the date and time of the organization's last activity, which is the
  latest authenticated request of any of its members, tracked the way online presence is.
- The presence registry already records every request in memory. The system now also
  stores that moment in the database when a person comes online and when they leave, so it
  survives a restart. Requests in between write nothing.
- The platform's organization list endpoint returns the tracker and the last activity.
  No other response carries them.

## Capabilities

### New Capabilities

### Modified Capabilities
- `platform-administration`: the organization list carries the onboarding tracker and the last activity time, only for the platform administrator.
- `online-presence`: the moment of a person's last request is stored when they come online and when they leave.

## Impact

- `apps/api`: a nullable `last_active_at` column on `User` with a migration; presence stores it on arrival, departure and graceful stop; the platform organization registry and its schema and OpenAPI entry; the onboarding step rules reused for an organization.
- `apps/web`: the organization table widget, the API types, the `ru.ts` and `en.ts` dictionaries.
- No breaking change: the new response fields are additive.
