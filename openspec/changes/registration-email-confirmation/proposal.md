## Why

An invitation registration creates an account on the spot, so anyone holding a link can register with an address they do not own. The trial signup already proves the mailbox, but the invitation flow does not. Telegram is optional on every form, yet the team reaches members through it, so most accounts have no handle. The two emails the product sends today are bare paragraphs with a link and look like spam.

## What Changes

- Registration by invitation becomes two steps. `POST /api/auth/register` validates the invitation and the input, stores a pending registration, mails a confirmation link and answers 202 without creating an account. Following the link creates the account, redeems the invitation and signs the member in.
- Add `GET /api/auth/register/confirm/:token` to check a link and `POST /api/auth/register/confirm/:token` to redeem it, and a web page `/registration/confirm/:token`.
- The three registration forms (employee, client, joining a client) and the trial form show a required Telegram field. The API refuses a registration or a trial request without a Telegram handle. The trial signup stores the handle on the first administrator's account.
- Replace the password recovery and trial confirmation emails with one branded HTML layout (header, heading, button, fallback link, expiry note, footer) and a matching plain-text part, and use it for the new registration confirmation email too.
- **BREAKING**: `POST /api/auth/register` answers 202 with no tokens instead of 201 with a session, and `telegram` becomes required in it and in `POST /api/trial-signups`.

## Capabilities

### New Capabilities
- `registration-email-confirmation`: an invitation registration waits for the mailbox to be confirmed before the account exists.
- `transactional-email`: the shared layout and rules every product email follows.

### Modified Capabilities
- `registration-invitations`: forms require Telegram and end on a «check your mail» state instead of signing in.
- `trial-self-registration`: the form and the request require Telegram, and the confirmation email uses the shared layout.
- `password-recovery`: the reset email uses the shared layout.

## Impact

- `apps/api`: `identity` gains a pending-registration table, repository, use cases and routes; `registerSchema` and the trial schema make `telegram` required; a shared email layout in `shared/infrastructure` replaces the inline strings in `reset-link-mailer.ts` and `trial-link-mailer.ts`; OpenAPI entries change.
- `apps/web`: the three registration forms, the trial form and a new confirmation page; copy in `ru.ts` and `en.ts`.
- Existing accounts without a Telegram handle keep working; the requirement applies to new registrations only.
- Any API client of `POST /api/auth/register` must handle 202.
