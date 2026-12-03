## Context

`TariffDialog` shows the plan and usage and opens from a gauge button in `AppHeader`. `UserMenu` shows the avatar, name and email. Profile settings already use a `Tabs` control with Account, General and Security.

## Decisions

**The dialog body becomes a tab panel.** `TariffDialog` is split: its content moves to `TariffPanel` in `features/tariff-status`, rendered by `ProfileSettingsDialog` under the Tariff tab. The dialog wrapper and the header button are deleted, along with the header's open state.

**The badge reads the session.** `UserMenu` already reads `useAuth()`; it adds a muted pill with `tariffName(tariff.tariff)` when the role is `ADMIN` and a tariff exists. It sits right of the name, and the email stays under both.

**Visibility follows the old rule.** The gauge showed for `ADMIN` with a tariff; the tab and badge use the same test.

**The trial banner stays.** It is a notice, not tariff detail.

## Risks / Trade-offs

- A narrow viewport hides the name block already (`md:` breakpoint), so the badge hides with it. The Tariff tab stays reachable through settings.
