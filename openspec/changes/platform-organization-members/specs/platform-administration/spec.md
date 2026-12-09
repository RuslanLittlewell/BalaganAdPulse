## ADDED Requirements

### Requirement: The platform administrator sees an organization's people

`GET /platform/organizations/:id/members` SHALL list the memberships of the organization to the platform administrator, admins first and then by name, each with the person's name, email, login, role, status, whether the Telegram bot is linked, and the last activity. It SHALL answer not found for an unknown organization and SHALL be refused to everyone else. The organizations table SHALL expand a row to show these people, fetching them when the row opens.

#### Scenario: Members of an organization
- **WHEN** the platform administrator expands an organization of an admin and a manager
- **THEN** both are listed with their roles, the admin first

#### Scenario: Telegram linked
- **WHEN** a member has linked the bot
- **THEN** the list marks that person as linked

#### Scenario: Unknown organization
- **WHEN** the platform administrator asks for the members of an organization that does not exist
- **THEN** the service answers not found

#### Scenario: Not a platform administrator
- **WHEN** an organization's admin asks for the list
- **THEN** the service refuses
