## 1. Email layout

- [x] 1.1 Add `renderEmail` in `shared/infrastructure/email-layout.ts` returning HTML and text, escaping every value
- [x] 1.2 Move `resetLinkMessage` and `trialLinkMessage` onto it with the new copy
- [x] 1.3 Test the layout: header, button, written-out link, expiry note, footer, text part, no images, escaped names

## 2. Telegram required

- [x] 2.1 Make `telegram` required in `registerSchema`, `client.telegram` and the trial request schema, stripping a leading `@`
- [x] 2.2 Add `TrialSignup.telegram` with a migration, store it on request and set it on the new administrator at confirmation
- [x] 2.3 Update OpenAPI entries and the API tests for 400 without a handle

## 3. Pending registration

- [x] 3.1 Add the `PendingRegistration` model and migration
- [x] 3.2 Add `invitations.check` with the rules of `redeem` and no side effects
- [x] 3.3 Add the repository, the request use case (replace by email, hashed token, 24-hour expiry) and the confirm and check use cases, sharing the creation step with the old `register` body
- [x] 3.4 Add `RegistrationLinkMailer` and wire it, answering 503 in production without mail
- [x] 3.5 Change `POST /api/auth/register` to 202 and add `GET` and `POST /api/auth/register/confirm/:token` with rate limits, per-address limit, cookies and OpenAPI
- [x] 3.6 Test the API: 202 and no user, refusals unchanged, replace by email, expiry, single use, invitation used meanwhile, taken email, rollback, concurrent confirmation, client registration creating client and project, 429, 503

## 4. Web

- [x] 4.1 Add the Telegram rule and validator to the employee, client and joining forms and the trial form, with copy in `ru.ts` and `en.ts`
- [x] 4.2 Replace sign-in-after-submit with the sent state in the three registration forms
- [x] 4.3 Add the `registration-confirm` page, route and API hooks
- [x] 4.4 Test the validator, the request bodies and the confirm hook

## 5. Verify

- [x] 5.1 Run `npm test` and the web suite
- [ ] 5.2 Walk both flows in a browser with mail logged to the server and read the three emails
