## Why

The interface language is kept in the browser. When one person chooses English and another
person signs in to the same account on another device, the second person gets Russian. The
language should belong to the account, so everyone who signs in to it sees the language that was
chosen for it.

## What Changes

- The account stores its interface language, Russian or English. An account that never chose one
  stores none.
- The session that `GET /api/auth/me` describes names the account's language.
- A new `PUT /api/user/language` saves the language of the signed-in account.
- Saving a language in profile settings stores it on the account before the page reloads in it.
- When a session starts or is described again with an account language that differs from the
  browser's, the page switches to the account's language.
- An account with no language takes the choice already kept in the browser, so members who chose
  a language before this change keep it on every device.
- Pages shown before sign-in still use the language last used in the browser.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `profile-preferences`: the language choice is stored on the account instead of only in the
  browser, and applies wherever the account signs in.

## Impact

- Database: a nullable `language` column on `app_user` with a `ru`/`en` enum, and its migration.
- API: the identity module saves the language; the session describes it; OpenAPI documents both.
- Web: profile settings save the language to the account; the signed-in area applies the
  account's language and hands a browser choice to an account that has none.
