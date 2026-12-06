## 1. Store the language on the account

- [x] 1.1 Add the `Language` enum (`ru`, `en`) and a nullable `language` column on `app_user` in the Prisma schema, with its migration
- [x] 1.2 Carry the language on `IdentityUser`, add `setLanguage` to the user repository and a `setLanguage` use case, and expose the language list from the identity module
- [x] 1.3 Add `PUT /api/user/language` with a body schema accepting `ru` or `en`, answering 204, and document it in OpenAPI
- [x] 1.4 Name the account's language as `user.language` in the session that `GET /api/auth/me` describes, and document it in the `Session` schema
- [x] 1.5 Cover saving each language, refusing other values and unauthenticated calls, and the session describing `null` and a saved language, in the API tests

## 2. Apply the account's language in the web

- [x] 2.1 Add `language` to the session user and an `authApi.saveLanguage` call
- [x] 2.2 Read the browser's explicit choice, and store an account language in the browser only when it reads back
- [x] 2.3 Save the language to the account before storing it in the browser and reloading from profile settings; keep the dialog open with an error when the account refuses
- [x] 2.4 In the signed-in area, switch to a differing account language behind the loading state, and save the browser's explicit choice to an account that has none
- [x] 2.5 Cover the settings save and refusal, switching to the account's language, keeping a matching language, and handing a browser choice to an account without one, in the web tests

## 3. Close

- [x] 3.1 Run `npm test`, the web tests and the type-check until green; `openspec validate account-language --strict`
