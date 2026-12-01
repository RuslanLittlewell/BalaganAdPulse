## Context

The web keeps the language under `adpulse.language` in `localStorage`. `t()` reads it on every
call, and saving a different language in profile settings reloads the page so that every piece
of copy, including copy built once per module, is drawn again. The API knows nothing about the
language. The web reads `GET /api/auth/me` on every page load, after every sign-in and after
every access token renewal. See proposal.md for the motivation.

## Goals / Non-Goals

**Goals:**

- Store the language on the user record and make it reach every browser that signs in to the
  account.
- Keep the language of members who already chose one in their browser.

**Non-Goals:**

- A language per organization, or a default language an administrator sets for members.
- Server-side copy in the chosen language: API messages, emails and Telegram notifications stay
  as they are.
- Storing the theme or the campaign CRM preference on the account.

## Decisions

- The column is a nullable Prisma enum `Language` with the values `ru` and `en`. The values are
  the language codes the web already uses, so they travel unchanged through the API. A plain text
  column validated only at the API was rejected because the database would not guard it. Uppercase
  enum values were rejected because they would need mapping both ways for no gain.
- An account that never chose a language holds `null`, not `ru`. A default of `ru` would reset
  every member who chose English in their browser on their next sign-in.
- The language is saved through its own `PUT /api/user/language` with `{ language }`, answering
  204. `PATCH /api/user/profile` was rejected: it requires the name and belongs to the Account
  tab, while the language is saved from General. The access token does not carry the language,
  so no new token is issued.
- The session names the language as `user.language`. The web already reads the session at every
  moment the language has to be checked, so no extra request is needed.
- The signed-in area compares the session's language with the browser's. When they differ, it
  stores the account's language in the browser and reloads, and it shows the loading state
  instead of the interface until the reload, so the old language does not flash. A reload is used
  for the same reason the settings dialog uses one: copy built once per module would otherwise
  stay in the old language. The reload happens only if the browser reads the new language back,
  so a browser that cannot store it does not reload in a loop.
- When the session names no language and the browser holds an explicit choice, the signed-in area
  saves that choice to the account and ignores a failure. The next page load tries again.
- Profile settings save to the account first, then to the browser, then reload. A refused save
  leaves the browser and the dialog as they were.

## Risks / Trade-offs

- [A person changes the account's language while another person is working in the same account]
  → The other person's page reloads on its next session read, which can drop an unsaved draft.
  Waiting for the next manual reload was rejected because the interface would then mix languages
  as parts of it re-render. Two people changing the language of one account at once is rare.
- [A browser shared by two accounts] → An account with no language takes the choice the other
  account left in the browser. That person already sees that language today, so nothing changes
  for them, and they can change it in settings.

## Migration Plan

The migration adds a nullable column and its enum, so it is safe to deploy before the web. A web
build without this change ignores `user.language`. Rolling back drops the column; browsers keep
their stored choice.
