## ADDED Requirements

### Requirement: The last activity of a person is stored

The system SHALL store, per person, the moment of their last authenticated request, and
the stored moment SHALL outlive a restart of the server. It SHALL be stored when the
person comes online, when they leave the roster (by signing out or by their activity
window expiring, with the moment of their last request) and when the server stops
gracefully for each person still online. An authenticated request made while the person
is already online SHALL NOT write to the database. A failure to store the moment SHALL
NOT fail the request. An unauthenticated request SHALL NOT change it.

#### Scenario: A person comes online
- **WHEN** a person makes an authenticated request and was not online
- **THEN** their stored moment becomes the time of that request

#### Scenario: A working session
- **WHEN** an online person makes many requests
- **THEN** the database is not written for them until they leave

#### Scenario: The window expires
- **WHEN** a person's last request was at 10:00 and five minutes pass without another
- **THEN** their stored moment is 10:00

#### Scenario: Signing out
- **WHEN** an online person signs out
- **THEN** their stored moment is the time of their last request

#### Scenario: Graceful stop
- **WHEN** the server stops while a person is online
- **THEN** their stored moment is the time of their last request before the stop

#### Scenario: Anonymous traffic
- **WHEN** a request arrives without valid credentials
- **THEN** no stored moment changes
