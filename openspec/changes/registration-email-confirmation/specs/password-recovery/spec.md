## MODIFIED Requirements

### Requirement: The reset email is sent over SMTP

The system SHALL send the reset email over SMTP using the configured account, by default
Google's server over TLS on port 465. The email SHALL be in Russian, built from the shared
email layout, greet the member by name, name the account, carry the link built on the
configured address of the app as a button and written out below it, say that it works for
one hour and once, and say that it can be ignored by someone who did not ask for it. Failing
to send SHALL be logged and SHALL NOT change the answer the visitor gets. Without mail
configured, outside production the link SHALL be written to the server log instead; in
production asking for a link SHALL answer 503, and the page SHALL say that recovery is
unavailable and to contact an administrator.

#### Scenario: The email

- **WHEN** a reset email is sent
- **THEN** it follows the shared layout, is in Russian, names the account, carries the link in its HTML and text parts and says it works for one hour

#### Scenario: Mail is not configured in production

- **WHEN** a visitor asks for a link while the production server has no mail configured
- **THEN** the API responds 503 and the page says recovery is unavailable
