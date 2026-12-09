## Why

A member who leaves a first step undone gets no further nudge, and the platform administrator cannot tell a step the member finished with the hints from one that was finished without them, or whether anyone reminded the member.

## What Changes

- The task bot reminds a member every two days about each first step still open, at most three times per step, and tells them to write to support if something is hard.
- The service records when a member opens a step from the first-steps list.
- The platform administrator's onboarding bar uses four colors: red for a Telegram bot not connected, green for a step done through the hints, orange for a step done without them, gray for a step the member skipped.
- The bar's tooltip says for each step whether and when the member was reminded.

## Capabilities

### Modified Capabilities

- `first-login-onboarding`: opening a step is recorded, and open steps are reminded through the bot.
- `platform-administration`: the colors of the onboarding bar and the reminder facts in its tooltip.

## Impact

- `apps/api/prisma`: tables `onboarding_step_open` and `onboarding_reminder`.
- `apps/api/src/modules/onboarding`: an endpoint that records an opened step, reminder use cases and a worker.
- `apps/api/src/modules/platform`: the step list of an organization carries `opened`, `remindedAt` and `reminders`.
- `apps/web`: the first-steps dialog records the open, the organization table colors and tooltip.
