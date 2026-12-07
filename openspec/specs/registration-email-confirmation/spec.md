# registration-email-confirmation Specification

## Purpose
TBD - created by archiving change registration-email-confirmation. Update Purpose after archive.

## Requirements

### Requirement: A registration waits for a confirmed mailbox

Submitting an invitation registration SHALL check the invitation and the input as it does today, SHALL store the request as pending with the password hashed, SHALL mail a confirmation link to the registration email and SHALL answer 202 without creating an account, redeeming the invitation or issuing a session. A new pending request for the same email SHALL replace the older one. The pending request SHALL NOT occupy the invitation: until the link is followed, the invitation stays redeemable by others.

#### Scenario: A valid registration

- **WHEN** a visitor submits a complete registration for a valid invitation
- **THEN** the API responds 202, no user exists for the email, the invitation is unchanged and a confirmation email is sent

#### Scenario: A registration that would fail today

- **WHEN** the invitation cannot be redeemed, or the input is invalid
- **THEN** the API refuses it with the same status as before and sends no email

#### Scenario: A second request for the same email

- **WHEN** a visitor submits again before confirming
- **THEN** the first link stops working and the second works

#### Scenario: Mail is not configured in production

- **WHEN** the API runs in production without mail
- **THEN** a registration is refused with 503 and nothing is stored

### Requirement: A confirmation link creates the account once, within 24 hours

A confirmation link SHALL carry an unguessable token of which the system keeps only a hash. Redeeming it SHALL, in one transaction, delete the pending request, create the account, redeem the invitation as a registration does today and sign the member in. A link SHALL stop working after 24 hours, after use and after a newer request for the same email. A link that does not work SHALL be refused with one answer whatever the reason. Redeeming SHALL be a `POST`, so a mail scanner that only fetches the address redeems nothing. If the email or the invitation is no longer available at redemption, the link SHALL fail like any dead link and create nothing.

#### Scenario: Following a working link

- **WHEN** a visitor confirms a link sent less than 24 hours ago
- **THEN** the account exists with the stored name, phone and Telegram, the invitation is redeemed, the client and project of a client registration are created, and the visitor is signed in

#### Scenario: A used or expired link

- **WHEN** a visitor opens a link that was used or is older than 24 hours
- **THEN** the page says the link is invalid or expired and the API answers that token with 404

#### Scenario: The invitation was used meanwhile

- **WHEN** another member redeems the invitation before this link is followed
- **THEN** confirming fails like a dead link and no account is created

#### Scenario: Two confirmations at once

- **WHEN** the same link is redeemed twice concurrently
- **THEN** exactly one account is created

### Requirement: The member is told to check their mail

After a registration is accepted the form SHALL give way to a message that a link was sent to the address and that the account is created when it is followed, with a way back to sign-in. The confirmation page SHALL redeem the link on opening, then sign the member in and take them into the app, and show the dead-link message with a way to sign in otherwise.

#### Scenario: After submitting

- **WHEN** the API answers 202 to a registration form
- **THEN** the form is replaced by the «check your mail» message

#### Scenario: After confirming

- **WHEN** a visitor opens a working link
- **THEN** they are signed in and land in the app

### Requirement: Registering limits abuse

Registration requests SHALL be limited in rate like signing in, and per email address, so one address cannot be sent many messages.

#### Scenario: Too many requests

- **WHEN** one address is registered more often than the limit allows
- **THEN** the API responds 429 and sends no further email
