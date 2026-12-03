## MODIFIED Requirements

### Requirement: A registration form never asks for an email the invitation fixes

Whichever form a link opens — employee, client or joining — an invitation bound to an
address SHALL have that address shown as the account's email and used to register, with
no email field to fill in. The client form SHALL also use it as the new client's contact
email. An invitation bound to no address SHALL keep asking for one. The address SHALL be
confirmed by mail like any other before the account exists.

#### Scenario: A client invitation bound to an address

- **WHEN** a visitor completes the client form of an invitation bound to `owner@acme.com`
- **THEN** the confirmation email goes to `owner@acme.com`, and once confirmed the account and the client's contact both carry it, and no email was asked for

#### Scenario: An unbound invitation

- **WHEN** a visitor opens the link of an invitation bound to no address
- **THEN** the form asks for an email as before

## ADDED Requirements

### Requirement: Registration forms require Telegram

The employee, client and joining forms SHALL show a Telegram field marked as required, SHALL refuse to submit while it is empty, and the API SHALL refuse a registration without a non-empty `telegram`, and a client registration without `client.telegram`. A handle SHALL be accepted with or without a leading `@`.

#### Scenario: An empty field

- **WHEN** a visitor submits a registration form with Telegram empty
- **THEN** the form shows that Telegram is required and sends no request

#### Scenario: The API refuses it too

- **WHEN** a registration is sent without `telegram`
- **THEN** the API responds 400 and stores nothing

#### Scenario: Existing accounts

- **WHEN** a member registered before this rule signs in
- **THEN** they are not asked for a Telegram handle
