## MODIFIED Requirements

### Requirement: The platform administrator sees every organization

`GET /api/platform/organizations` SHALL return every organization on the instance, newest
last, each with its name, slug, enabled modules, number of active members, creation time
its status (`ACTIVE` or `SUSPENDED`), the state of its first administrator's invitation (`PENDING`, `ACCEPTED`, or
absent for organizations that predate the platform administration), its onboarding
progress and its last activity time.

The onboarding progress SHALL list the first steps of an `ADMIN` that apply to the
organization, each with whether it is done and whether it is skipped, so that the list can
show how many are done out of how many. The team step SHALL be listed on every tariff. The Telegram step SHALL count as done when any active `ADMIN` of the
organization has linked Telegram. A step SHALL count as skipped when it is not done and any
active `ADMIN` of the organization has skipped it.

The last activity time SHALL be the latest moment any active member of the organization
made an authenticated request, or absent when none ever did. For a member who is online
at that moment it SHALL be the time of their latest request so far.

The organization table SHALL show the progress as done out of total with the steps
named, and the last activity as a date and time, or a dash when absent. A skipped step
SHALL be marked in red, both in the bar of steps under the progress and in the named list
of steps.

#### Scenario: The current organization is listed
- **WHEN** the platform administrator lists organizations on the existing instance
- **THEN** Balagan appears with Dashboard, Projects, CRM, Tasks and Reports enabled and
  its active member count

#### Scenario: A suspended organization is listed
- **WHEN** an organization has been suspended
- **THEN** the list shows it with status `SUSPENDED`

#### Scenario: Confirming in the web app
- **WHEN** the platform administrator chooses to delete an organization
- **THEN** the delete stays unavailable until the organization's exact name is typed

#### Scenario: A skipped step
- **WHEN** an administrator of an organization skips the Telegram step
- **THEN** the platform administrator's table shows that step in red and still counts it as not done

#### Scenario: A skipped step that was done later
- **WHEN** the administrator links Telegram after skipping the step
- **THEN** the table shows the step as done, not in red

#### Scenario: A manager skips a step
- **WHEN** a manager of the organization skips a step
- **THEN** the organization's progress is unchanged

#### Scenario: A freshly added organization
- **WHEN** the platform administrator lists organizations right after adding one
- **THEN** it appears with zero active members, a `PENDING` first administrator, no steps done and no last activity

#### Scenario: Progress of a started organization
- **WHEN** an organization has a client and a project but no ad account, team, KPI target or linked Telegram
- **THEN** the list shows 2 of 6 steps done, with client and project marked done

#### Scenario: Single-user tariff
- **WHEN** an organization's tariff allows one user
- **THEN** its progress still lists the team step and counts out of six

#### Scenario: Last activity across members
- **WHEN** one member was last active yesterday and another an hour ago
- **THEN** the organization's last activity is the moment an hour ago

#### Scenario: A member is online now
- **WHEN** a member is online and made a request seconds ago
- **THEN** the organization's last activity is the time of that request

#### Scenario: Never active
- **WHEN** no member of an organization has made an authenticated request
- **THEN** the table shows a dash for its last activity
