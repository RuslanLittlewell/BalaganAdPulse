## Context

`identity` registers a member in one transaction: it creates the user, redeems the invitation (which may also create a client and a project) and issues tokens. The trial signup already holds the pattern for proving a mailbox first: a pending table, a hashed token, a 24-hour link, replace-by-email, a `POST` to redeem and a mailer that answers 503 in production without mail. Two mailers build their messages from inline strings. See proposal.md.

## Goals / Non-Goals

**Goals:**
- No account exists before its email is confirmed, for invitations as for trials.
- Reuse the trial pattern and the redemption code, so the account is created exactly as today.
- One email layout, used by three messages, testable as a pure function.

**Non-Goals:**
- Confirming email changes made later in the profile.
- Verifying that the Telegram handle exists or belongs to the member. It is only required and stored.
- Asking existing members to fill in Telegram.
- A resend button. Submitting the form again replaces the link.
- Translating emails. They stay Russian.

## Decisions

**A `PendingRegistration` table in `identity`.** Columns: id, email (unique, lowercased), token hash (unique), expires at, created at, and a `payload` JSON holding the `RegisterIdentityInput` minus the password plus the password hash (name, phone, telegram, invite code, optional client and project). Alternative: a table with a column per field. Rejected because the client branch carries a nested contact and project that already has a Zod schema; one JSON validated by that schema on the way in and out avoids a second mapping. The payload is parsed again on redemption so a row written by an older version cannot reach the use case unchecked.

**Registration validates the invitation without consuming it.** The request path calls a new `invitations.check(code, email)` that applies the same rules as `redeem` (exists, pending, not expired, address matches) and stores the row. The invitation is redeemed only at confirmation, inside the transaction that creates the user. The cost is that two people can hold links for one invitation; the second to confirm gets a dead link. That is the right outcome and needs no lock.

**Redemption is the old `register` body.** `confirmRegistration(token)` deletes the row, then runs the existing create-user, redeem-invitation, issue-tokens sequence in the same unit of work. A concurrent second redemption finds no row to delete and fails. `register` keeps its unit-of-work code as a private step so the two cannot drift.

**Routes sit under `/api/auth/register`.** `POST /register` answers 202; `GET /register/confirm/:token` answers 204 or 404; `POST /register/confirm/:token` answers 201 with tokens and sets cookies like `register` did. A scanner that fetches the link with `GET` only checks it.

**Telegram is required by schema.** `registerSchema.telegram` and `client.telegram` become a required trimmed non-empty string; a leading `@` is stripped on the way in so handles compare equally. The trial request schema gains the same field, `TrialSignup` gains a nullable `telegram` column (nullable only so rows written before the migration load; the request path always sets it), and confirmation passes it to the account. The profile update schema stays optional, since existing members may have none.

**The layout is a pure function in `shared/infrastructure/email-layout.ts`.** `renderEmail({ heading, paragraphs, action: { label, url }, expiryNote, footerNote })` returns `{ html, text }`. It is table-based with inline styles, 600 px wide, no images, and escapes every value. The three mailers build `MailMessage` from it, so each keeps only its copy and its link. Alternative: a template engine or MJML. Rejected: a build step and a dependency for three messages.

**One mailer shape for registration.** `RegistrationLinkMailer` sits beside `ResetLinkMailer` in `identity/infrastructure`, builds `${appUrl}/registration/confirm/${token}`, and reports `available` so the request path can answer 503.

**Web.** The three forms drop the sign-in-after-submit step and show the sent state; Telegram uses the existing `TextField` with a required rule and a shared `telegram` validator in `shared/lib`. A `registration-confirm` page mirrors `TrialConfirmPage`, including the ref guard against a double mount.

**The chosen avatar waits in the browser.** The avatar is saved through an authenticated call, and no session exists until the link is followed. The forms keep the choice in `localStorage` (generator options, or an uploaded file as a data URL) and the confirmation page saves it after signing in, then clears it. When the link opens in another browser the avatar is simply not applied and stays editable in the profile. Nothing about it reaches the API at registration.

## Risks / Trade-offs

- Registration breaks for any caller that expects tokens from `POST /api/auth/register` → the only caller is the web app, changed in the same release; the OpenAPI entry changes with it.
- A member loses the mail and the invitation expires meanwhile → they ask the inviter for a new invitation; the sent message names the 24-hour limit.
- Pending rows pile up → replace-by-email and the rate limits bound them; a purge job can follow.
- A mail scanner consumes the link → redemption is a `POST`, so a fetch alone does nothing.
- HTML email renders differently across clients → the layout uses only table markup and inline styles and always carries a written-out link and a text part.

## Migration Plan

Add the `PendingRegistration` table and the `TrialSignup.telegram` column in one Prisma migration. Deploy API and web together, since the register response changed. Pending trial signups created before the deploy confirm without a handle; the account keeps `telegram` empty. Rollback is the reverse; the table and column can stay.
