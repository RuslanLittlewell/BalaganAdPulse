## ADDED Requirements

### Requirement: The help dialog offers the chat when it is available

When `GET /api/support/contacts` reports `chat: true`, the help dialog SHALL offer the chat beside the feedback form, with the chat chosen when the dialog opens. When it reports `chat: false`, the dialog SHALL show only the feedback form, as before. A member SHALL be able to switch between the two without losing the text typed in the form.

#### Scenario: Chat available
- **WHEN** a member opens the dialog and the chat is available
- **THEN** the chat is shown first and the feedback form is one switch away

#### Scenario: Chat unavailable
- **WHEN** the chat is not available
- **THEN** the dialog shows the feedback form only

#### Scenario: Switching keeps the form
- **WHEN** a member types in the form, switches to the chat and back
- **THEN** the typed text is still there
