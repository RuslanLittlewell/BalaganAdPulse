## 1. API

- [x] 1.1 Add the `onboarding_skip` model and its migration, with the relation to `Membership`
- [x] 1.2 Move `telegram` to the front of the admin and manager lists and add a `skipped` flag to the domain steps, with `done` winning over a skip
- [x] 1.2a Give `CLIENT_ADMIN` a list of Telegram and the employee step, show the employee step on every tariff, and read the client principal's facts from their client access and pending `CLIENT_STAFF` invitations
- [x] 1.3 Read the caller's skips in the onboarding reader and expose them in `GET /api/onboarding`
- [x] 1.4 Add `POST /api/onboarding/steps/:step/skip` with its use case, validation against the caller's list and OpenAPI description
- [x] 1.5 Read the skips of active administrators in the platform registry and return `skipped` on each step of an organization

## 2. Interface

- [x] 2.0 Show the first-steps item and open the list from the welcome for a `CLIENT_ADMIN`
- [x] 2.1 Show a skip button on each step that is not done, a skipped state with the go action, and "Пропустить всё" in the footer of the first-steps dialog
- [x] 2.2 End the list and the menu item when every step is done or skipped
- [x] 2.3 Mark skipped steps in red in the organization table, in the bar and in the tooltip
- [x] 2.4 Add the Russian and English copy to `ru.ts` and `en.ts`

## 3. Tests

- [x] 3.1 Domain tests of step order, skipped flag and done winning over a skip
- [x] 3.2 Integration tests of the skip route: recorded, idempotent, outside the list, trial ended, roles
- [x] 3.3 Integration tests of the platform list: skipped by an administrator, ignored for a manager, cleared by doing the step
- [x] 3.4 Logic tests of the web onboarding model and the organization progress helper
