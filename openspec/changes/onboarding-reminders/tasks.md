## 1. Data

- [x] 1.1 Add `onboarding_step_open` and `onboarding_reminder` with their migration

## 2. Opens

- [x] 2.1 Add the open mark to the marks port and repository and the use case with the own-list check
- [x] 2.2 Add `POST /onboarding/steps/:step/open` with its OpenAPI description
- [x] 2.3 Record the open from the first-steps dialog

## 3. Reminders

- [x] 3.1 Add the reminder copy and the pure due-step rule
- [x] 3.2 Add the reminder use case, its ports and the Prisma candidates and record
- [x] 3.3 Add the hourly worker and wire it to the bot's API in the composition root and the server lifecycle

## 4. Platform view

- [x] 4.1 Carry `opened`, `remindedAt` and `reminders` in the organization's step list
- [x] 4.2 Color the bar and describe each step in its tooltip in both languages

## 5. Tests

- [x] 5.1 Domain tests for the due rule and API tests for the open endpoint
- [x] 5.2 Use case and integration tests for the reminders and the platform step list
