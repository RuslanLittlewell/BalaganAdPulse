## Why

Connecting the Telegram bot is the step that makes the rest of the app useful to a person day to day, yet it comes last in the list of first steps and cannot be passed over. A person who cannot or does not want to do a step is stuck behind it, and the platform administrator cannot tell a stalled organization from one that chose to skip.

## What Changes

- The Telegram step moves to the first place in the list of an `ADMIN` and of a `MANAGER`.
- "Пригласить сотрудника" is shown on every tariff, and a `CLIENT_ADMIN` gets a list of first steps of their own: Telegram, then inviting an employee of their client.
- Every step that is not done can be skipped by the person. A skipped step stops blocking the steps after it, shows as skipped, and can still be done later.
- The first-steps item leaves the menu when every step is done or skipped.
- The platform administrator's organization table marks a step that an administrator of the organization skipped in red, in the bar under the progress and in the step list in the tooltip.
- `GET /api/onboarding` reports whether each step is skipped, and `POST /api/onboarding/steps/:step/skip` records a skip.

## Capabilities

### New Capabilities

### Modified Capabilities

- `first-login-onboarding`: step order, skipping a step, how a skipped step affects the order and the end of the list, and the API.
- `platform-administration`: the onboarding progress of an organization carries a skipped mark per step, shown in red.

## Impact

- `apps/api/prisma`: a table of skipped steps, one row per membership and step.
- `apps/api/src/modules/onboarding`: step order, the skip mark, a new route.
- `apps/api/src/modules/platform`: the registry reads the skips of each organization's administrators.
- `apps/web/src/features/onboarding`: the dialog shows a skip button on each step and a skipped state.
- `apps/web/src/widgets/organization-table`: red marks for skipped steps.
