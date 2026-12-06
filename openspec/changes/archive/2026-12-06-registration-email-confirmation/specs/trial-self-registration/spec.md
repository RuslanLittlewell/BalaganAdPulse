## ADDED Requirements

### Requirement: The trial signup requires Telegram

The trial form SHALL show a required Telegram field, SHALL refuse to submit without it, and `POST /api/trial-signups` SHALL refuse a request without a non-empty `telegram`. The handle SHALL be stored with the pending signup and set on the first administrator's account when the link is confirmed.

#### Scenario: A request without Telegram

- **WHEN** a visitor submits the trial form with Telegram empty
- **THEN** the form says it is required and sends no request, and the API answers 400 to such a request

#### Scenario: Confirming

- **WHEN** a visitor confirms a trial link
- **THEN** the new administrator's account carries the Telegram handle given in the form

### Requirement: The trial confirmation email uses the shared layout

The trial confirmation email SHALL be built from the shared email layout, with the button «Подтвердить регистрацию» and a note that the link lives 24 hours and that ignoring the email creates nothing.

#### Scenario: The email

- **WHEN** a trial request is accepted
- **THEN** the email follows the shared layout and names no organization or person typed by the visitor
