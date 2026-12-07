## Why

The tariff sits behind a gauge icon in the header and opens a dialog, away from the account it belongs to. The user menu already shows who is signed in, so it is the natural place to show the plan, and settings is the natural place for the detail.

## What Changes

- The user menu shows the tariff name as a small badge next to the member's name, for organization administrators.
- Remove the gauge button and the tariff dialog from the header.
- Profile settings gain a «Тариф» tab, for organization administrators, holding what the dialog held: name, price, audience, the end of the trial, usage against limits and the note on changing the plan.
- The trial countdown in the header stays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `account-tariffs`: the tariff view is a tab in profile settings, and the plan name shows in the user menu.
- `profile-preferences`: profile settings gain a Tariff tab for administrators.

## Impact

- `apps/web`: `UserMenu`, `AppHeader`, `ProfileSettingsDialog`, the `tariff-status` feature (the dialog becomes a tab panel), copy in `ru.ts` and `en.ts`.
- No API change.
