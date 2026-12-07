## MODIFIED Requirements

### Requirement: The platform administrator sees every organization

`GET /api/platform/organizations` SHALL return every organization on the instance, newest
last, each with its name, slug, enabled modules, number of active members, creation time
its status (`ACTIVE` or `SUSPENDED`), the state of its first administrator's invitation (`PENDING`, `ACCEPTED`, or
absent for organizations that predate the platform administration), its onboarding
progress and its last activity time.

The onboarding progress SHALL list the first steps of an `ADMIN` that apply to the
organization, each with whether it is done, so that the list can show how many are done
out of how many. A step that does not apply to the organization's tariff SHALL be absent.
The Telegram step SHALL count as done when any active `ADMIN` of the organization has
linked Telegram.

The last activity time SHALL be the latest moment any active member of the organization
made an authenticated request, or absent when none ever did. For a member who is online
at that moment it SHALL be the time of their latest request so far.

The organization table SHALL show the progress as done out of total with the steps
named, and the last activity as a date and time, or a dash when absent.

#### Scenario: The current organization is listed
- **WHEN** the platform administrator lists organizations on the existing instance
- **THEN** Balagan appears with Dashboard, Projects, CRM, Tasks and Reports enabled and
  its active member count

#### Scenario: A suspended organization is listed
- **WHEN** an organization has been suspended
- **THEN** the list shows it with status `SUSPENDED`

#### Scenario: A freshly added organization
- **WHEN** the platform administrator lists organizations right after adding one
- **THEN** it appears with zero active members, a `PENDING` first administrator, no steps done and no last activity

#### Scenario: Progress of a started organization
- **WHEN** an organization has a client and a project but no ad account, team, KPI target or linked Telegram
- **THEN** the list shows 2 of 6 steps done, with client and project marked done

#### Scenario: Single-user tariff
- **WHEN** an organization's tariff allows one user
- **THEN** its progress has no team step and counts out of five

#### Scenario: Last activity across members
- **WHEN** one member was last active yesterday and another an hour ago
- **THEN** the organization's last activity is the moment an hour ago

#### Scenario: A member is online now
- **WHEN** a member is online and made a request seconds ago
- **THEN** the organization's last activity is the time of that request

#### Scenario: Never active
- **WHEN** no member of an organization has made an authenticated request
- **THEN** the table shows a dash for its last activity

## ADDED Requirements

### Requirement: Activity and onboarding progress are visible to the platform administrator only

The last activity time and the onboarding progress of an organization SHALL be returned
only by the platform administrator's organization list. No other response SHALL carry
them, including `GET /api/auth/me`, member and invitation lists, and the organization
and onboarding data a member reads about their own organization. A member SHALL NOT be
able to see when they or anyone else was last active through the API.

#### Scenario: A member reads their own session
- **WHEN** a member calls `GET /api/auth/me`
- **THEN** the response has no last activity time and no onboarding progress of the organization

#### Scenario: A member lists the organization's members
- **WHEN** an `ADMIN` lists the members of their organization
- **THEN** no entry carries a last activity time

#### Scenario: A member reads the platform list
- **WHEN** a member who is not the platform administrator calls `GET /api/platform/organizations`
- **THEN** the request is refused and no organization data is returned
