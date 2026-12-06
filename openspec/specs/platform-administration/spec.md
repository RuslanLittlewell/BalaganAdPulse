# platform-administration Specification

## Purpose
The platform administration lets the owner of the instance see every organization using
it and add new ones by hand, ahead of any automated provisioning.

## Requirements

### Requirement: One platform administrator exists

The instance SHALL have at most one platform administrator. It is an ordinary login that
belongs to no organization. The seed command SHALL create it from
`SEED_PLATFORM_ADMIN_EMAIL` and `SEED_PLATFORM_ADMIN_PASSWORD`, SHALL refuse a password
shorter than eight characters, and SHALL be safe to run again without changing an
existing account.

#### Scenario: First seed
- **WHEN** the seed runs with both variables set and no platform administrator exists
- **THEN** the account is created with that email and a hashed password

#### Scenario: Seed run twice
- **WHEN** the seed runs again after the account exists
- **THEN** nothing changes and the command reports that nothing was done

#### Scenario: Variables missing
- **WHEN** the seed runs without the email or the password
- **THEN** it fails naming the missing variable and creates nothing

### Requirement: The platform administrator reaches the platform and nothing else

The platform administrator SHALL be able to use only `/api/platform` and the session
endpoints. Every organization endpoint SHALL refuse them as it refuses any account with
no membership. No organization member, whatever their role, SHALL reach `/api/platform`.

#### Scenario: Platform administrator opens the projects API
- **WHEN** the platform administrator calls `GET /api/projects`
- **THEN** the API responds 403

#### Scenario: Organization admin opens the platform API
- **WHEN** an organization `ADMIN` calls `GET /api/platform/organizations`
- **THEN** the API responds 403

#### Scenario: Unauthenticated request
- **WHEN** a caller without a session calls `GET /api/platform/organizations`
- **THEN** the API responds 401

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

### Requirement: The platform administrator adds an organization

`POST /api/platform/organizations` SHALL take a name, an optional tariff and the email of
the first administrator. The tariff defaults to `TRIAL`. It SHALL create the organization
with that tariff, whose modules follow the tariff, and an `ADMIN` invitation for that
email with no project grants. It SHALL return the organization and the invitation's
registration URL. The slug SHALL be derived from the name and made unique.

The web app SHALL offer this as a form with the name, a tariff selector and the email.
The selector SHALL describe each tariff by its audience, limits and price in text. On
success the registration link SHALL be shown for copying.

#### Scenario: Organization with a tariff
- **WHEN** the platform administrator adds "Acme" on `BUSINESS`
- **THEN** Acme is stored with Dashboard, Projects and CRM, and an `ADMIN` invitation
  for the given email exists

#### Scenario: Default trial
- **WHEN** the platform administrator adds "Acme" without a tariff
- **THEN** Acme is on `TRIAL` with `trialEndsAt` one month ahead

#### Scenario: First administrator registers
- **WHEN** the invited person opens the registration link and completes registration
- **THEN** they become an active `ADMIN` of Acme and of no other organization

#### Scenario: Unknown tariff
- **WHEN** the request names a tariff that does not exist
- **THEN** the API responds 400 and stores nothing

#### Scenario: Unknown module
- **WHEN** the request carries a `modules` list
- **THEN** the API responds 400 and stores nothing

#### Scenario: Same name twice
- **WHEN** an organization with the same name already exists
- **THEN** the second is created with a distinct slug

#### Scenario: Invalid email
- **WHEN** the administrator email is not a valid address
- **THEN** the API responds 400 and stores nothing

### Requirement: The platform administrator edits an organization

`PATCH /api/platform/organizations/:id` SHALL accept any of a new name, a new tariff and
a new status, and apply the ones given. The slug SHALL NOT change with the name. An
unknown organization SHALL answer 404. Every change is limited to the platform
administrator.

The web app SHALL offer an edit dialog with the name and the tariff selector. The
organization list SHALL show each tariff and, for a trial, its end date.

#### Scenario: Renaming
- **WHEN** the platform administrator renames "Acme" to "Acme Ltd"
- **THEN** the table shows the new name and the slug is unchanged

#### Scenario: Adding a module
- **WHEN** the platform administrator moves an organization from `BUSINESS` to `AGENCY`
- **THEN** its members see the Tasks module on their next request

#### Scenario: Removing a module
- **WHEN** the platform administrator moves an organization from `AGENCY` to `SOLO`
- **THEN** its CRM endpoints answer 404 on the next request and its leads remain stored

#### Scenario: Changing the tariff
- **WHEN** the platform administrator moves an organization from `SOLO` to `AGENCY`
- **THEN** its members see CRM, Tasks and Reports on their next request

#### Scenario: Invalid change
- **WHEN** the request names an unknown tariff or status, or gives an empty name
- **THEN** the API responds 400 and changes nothing

#### Scenario: Unknown organization
- **WHEN** the platform administrator patches an id that does not exist
- **THEN** the API responds 404

### Requirement: The platform administrator suspends and reactivates an organization

An organization SHALL be `ACTIVE` or `SUSPENDED`; new organizations are `ACTIVE`. While
`SUSPENDED`, every request by any of its members to an organization endpoint SHALL be
refused with 403 and the message "Organization is suspended", starting with the member's
very next request. Its members' realtime connections SHALL receive no events, and an
invitation to it SHALL NOT be redeemable. Signing in SHALL still work, and
the web app SHALL show a notice that access is suspended instead of the application.
Suspension SHALL NOT delete or alter any of the organization's data. Reactivating SHALL
restore access to everything as it was, including the module set. The platform
administrator SHALL confirm a suspension in the web app before it is sent.

#### Scenario: Suspending
- **WHEN** the platform administrator suspends an organization whose admin holds a valid
  access token
- **THEN** that admin's next request answers 403 "Organization is suspended"

#### Scenario: The notice
- **WHEN** a member of a suspended organization signs in
- **THEN** the app shows that access is suspended and offers nothing else but signing out

#### Scenario: Data survives
- **WHEN** an organization is suspended and later reactivated
- **THEN** its clients, projects, tasks and leads are exactly as they were

#### Scenario: Other organizations unaffected
- **WHEN** one organization is suspended
- **THEN** members of every other organization work as before

#### Scenario: Unredeemed invitation
- **WHEN** someone opens a registration link of a suspended organization
- **THEN** registration is refused and no account is created

#### Scenario: Realtime
- **WHEN** an organization is suspended while its members hold open realtime connections
- **THEN** those connections stop receiving events

### Requirement: The platform administrator lands in the platform area

After signing in, the platform administrator SHALL see a separate shell whose navigation
holds one module, "Организации", and SHALL NOT see the organization modules.

#### Scenario: Signing in
- **WHEN** the platform administrator signs in
- **THEN** the organizations table is shown and the navigation offers only that module

#### Scenario: Opening an organization route
- **WHEN** the platform administrator opens `/projects` directly
- **THEN** they are redirected to the organizations table

### Requirement: The platform administrator deletes an organization

`DELETE /api/platform/organizations/:id` SHALL delete the organization and everything it
holds — its members, clients, projects, campaigns, tasks, leads, reports, documents,
invitations and audit events — together with the accounts of its people that hold no
membership in another organization. It SHALL answer 204, 404 for an unknown organization,
and refuse anyone but the platform administrator. Nothing of any other organization SHALL
change. The web app SHALL ask for the organization's name to be typed before deleting.

#### Scenario: Deleting an organization
- **WHEN** the platform administrator deletes an organization
- **THEN** it no longer appears in the list, and its clients, projects, tasks and leads are
  gone

#### Scenario: Its people's accounts
- **WHEN** an organization is deleted
- **THEN** its people can no longer sign in, and their addresses can be invited again

#### Scenario: Other organizations
- **WHEN** one organization is deleted
- **THEN** every other organization, its people and its data are unchanged

#### Scenario: Unknown organization
- **WHEN** the platform administrator deletes an id that does not exist
- **THEN** the API responds 404

#### Scenario: An organization admin
- **WHEN** an organization admin calls the delete endpoint
- **THEN** the API responds 403 and nothing is deleted

#### Scenario: Confirming in the web app
- **WHEN** the platform administrator chooses to delete an organization
- **THEN** the delete stays unavailable until the organization's exact name is typed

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
