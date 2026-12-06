# access-control Specification

## Purpose
Access control decides two separate questions: which rows a member can reach, and which
verbs their role permits on those rows. Row reach comes from explicit grants, verbs come
from the role, and both are answered by one shared permission matrix.

## Requirements

### Requirement: Admins reach the whole organization

An `ADMIN` SHALL reach every client, project, campaign and audit event in their
organization without needing an access grant.

#### Scenario: Admin lists clients
- **WHEN** an admin calls `GET /api/clients`
- **THEN** every client of their organization is returned, including clients created by
  other members

#### Scenario: Admin never reaches another organization
- **WHEN** an admin requests a client belonging to a different organization by id
- **THEN** the API responds 404

### Requirement: Guests never write

A `GUEST` SHALL be refused every create, update and delete, on every resource, regardless
of their grants.

#### Scenario: Guest edits a cell
- **WHEN** a guest sends a write to a campaign value inside a client they are granted
- **THEN** the API responds 403 and no value is stored

### Requirement: Clients reach only their own client

A CLIENT member SHALL reach the client named by their grant and nothing else: its projects, campaigns, figures, client-visible tasks, the personal tasks they raised and its own CRM leads. Every other client, project, campaign, task or CRM lead and the agency CRM SHALL be answered as not found.

A client SHALL be able to read the task module and raise a task on a project they reach, or with no project as a personal task only they see. They SHALL NOT change or delete a task once raised or change its visibility, except that they SHALL change, move and delete their own personal task. They SHALL be able to create, edit, move and delete leads on their own CRM board. They SHALL be able to create projects for their own client and edit the name and picture of their client's projects. They SHALL NOT delete a project, manage its advertising connection or set its KPIs. Clients, campaigns and members SHALL remain read-only to them.

#### Scenario: A client's projects
- **WHEN** a client opens the projects module
- **THEN** only their own client's projects are listed

#### Scenario: A client's dashboard
- **WHEN** a client opens the dashboard
- **THEN** figures cover their own projects alone

#### Scenario: A client raising a task
- **WHEN** a client raises a task on a project they reach
- **THEN** it is stored, appears on their board, and the agency sees it too

#### Scenario: A client raising a personal task
- **WHEN** a client raises a task with no project
- **THEN** it is stored, appears on their board, and the agency does not see it

#### Scenario: A client editing a task
- **WHEN** a client tries to change or delete a task on a project
- **THEN** the API refuses with 403 and the task is unchanged

#### Scenario: Client requests another client's project
- **WHEN** a client opens another client's project address
- **THEN** the answer is 404

#### Scenario: A client reaching for the agency's own task
- **WHEN** a client opens an unshared task on their project
- **THEN** the answer is 404

#### Scenario: A client manages a lead
- **WHEN** a client edits a lead on their own CRM board
- **THEN** the edit succeeds without granting authority over other resources

#### Scenario: A client creates a project
- **WHEN** a client creates a project for their own client
- **THEN** it is stored for that client and the agency's admins see it in the projects module

#### Scenario: A client names another client
- **WHEN** a client creates a project naming a client that is not theirs
- **THEN** the answer is 404 and nothing is stored

#### Scenario: A client edits a project
- **WHEN** a client changes the name of their client's project
- **THEN** the change is stored and audited under their name

#### Scenario: Agency-only project actions
- **WHEN** a client tries to delete a project, connect its advertising account or set its KPI
- **THEN** the API responds 403 and nothing changes

### Requirement: One permission matrix serves the API and the UI

The role-to-permission matrix SHALL exist once, as data, and be consumed by both the API
and the web app. Hiding a control in the UI SHALL NOT be the only thing preventing an
action.

#### Scenario: UI hides what the API refuses
- **WHEN** a guest opens a project
- **THEN** the edit and delete controls are absent, and a request issued directly against
  the API is refused as well

### Requirement: A client's people hold their own memberships

A client SHALL be able to have several people. Each holds a membership of the
organization that reaches exactly one client — the same reach the client's own account
has — and nothing else in the organization.

Two customer roles SHALL exist:

- `CLIENT_ADMIN` — the principal. Administers the client's own people: invites them, sees
  the invitations they hold, revokes one, and removes somebody who has joined.
- `CLIENT` — everybody else on the customer's side. Reads what the client reads, raises
  tasks, creates and edits the client's projects, and administers nobody.

Both SHALL create and edit their own client's projects as a client may. Clients,
campaigns and the agency's members SHALL stay read-only to both. A `CLIENT_ADMIN`'s extra
authority is over its own client's people and nothing else.

#### Scenario: A client's employee reaches the client's work

- **WHEN** a person the client added opens the projects module
- **THEN** they see the client's projects, and nothing belonging to another client

#### Scenario: A principal administers their own people

- **WHEN** a `CLIENT_ADMIN` invites, revokes or removes somebody on their own client
- **THEN** it is allowed

#### Scenario: A principal reaching for the agency

- **WHEN** a `CLIENT_ADMIN` tries to invite an employee of the agency, or to touch a
  member of another client
- **THEN** the API refuses

#### Scenario: An ordinary customer administers nobody

- **WHEN** a `CLIENT` tries to invite or remove anybody
- **THEN** the API responds 403

#### Scenario: Neither writes the agency's records

- **WHEN** either customer role tries to create or change a client or campaign
- **THEN** the API responds 403

#### Scenario: Both manage their client's projects

- **WHEN** a `CLIENT` or a `CLIENT_ADMIN` creates a project for their client or edits one
- **THEN** it is allowed

### Requirement: CRM write permissions are shared by API and UI
The shared permission matrix SHALL permit ADMIN, MANAGER, CLIENT and CLIENT_ADMIN to create, read, edit, move and delete leads, and to create, rename, move and delete custom columns, on reachable boards. GUEST SHALL only read. Customers SHALL have no authority to create agency clients by winning leads. These lead permissions SHALL NOT widen permissions for tasks, clients, projects, campaigns or members.

#### Scenario: Customer manages own funnel
- **WHEN** a CLIENT or CLIENT_ADMIN creates, edits, moves or confirms deletion of a lead on their own board
- **THEN** the mutation is accepted and other boards remain unchanged

#### Scenario: Customer manages own columns
- **WHEN** a CLIENT creates, renames, moves or deletes a custom column on their own board
- **THEN** the change is accepted and other boards' columns remain unchanged

#### Scenario: Guest columns
- **WHEN** a guest tries to create or change a column on a board they can read
- **THEN** the API responds 403 and nothing changes

### Requirement: CRM board reach follows project reach
Every CRM request SHALL require an active membership. A CRM board is a project's board, and a member SHALL reach it exactly when they reach the project: ADMIN SHALL reach every project board in their organization; MANAGER and GUEST SHALL reach the boards of projects they hold a grant for, either naming that project or covering its whole client; CLIENT and CLIENT_ADMIN SHALL reach only the boards of their own client's projects. Board enumeration, lead queries, mutations, audit and realtime delivery SHALL enforce these same boundaries. Missing or unreachable board and lead identifiers SHALL return 404; missing authentication SHALL return 401. A customer with no valid client grant SHALL receive no board or leads.

#### Scenario: Project-only employee access
- **WHEN** a manager holds only a grant for project A1 of client A, which also has project A2
- **THEN** project A1's board is in their selector, project A2's is not, and a direct request for A2's board returns 404

#### Scenario: Whole-client employee access
- **WHEN** a manager holds a grant covering the whole of client A
- **THEN** the boards of every project of client A are in their selector

#### Scenario: Customer attempts another client's board
- **WHEN** a customer supplies another client's project board or lead id
- **THEN** the API returns 404 and exposes no lead data

#### Scenario: Staff share a project's leads
- **WHEN** two active managers who reach project A open its board
- **THEN** both see all of project A's leads regardless of who created them

#### Scenario: Guest writes
- **WHEN** a guest attempts a CRM mutation on a board they can read
- **THEN** the API returns 403 and no change occurs

#### Scenario: Organization boundary
- **WHEN** an admin requests a lead or board in another organization
- **THEN** the API returns 404

### Requirement: Managers reach every client, guests only granted ones

A `MANAGER` SHALL reach every client of their organization without needing an access
grant. A `GUEST` SHALL reach a client only when an access grant names that client for
their membership. For both roles, a project, its campaigns and its tasks SHALL be
reachable only through an access grant: a grant naming the client reaches all its
projects, and a grant naming a single project reaches only that project.

#### Scenario: Manager lists clients
- **WHEN** a manager holding a grant for two of the organization's ten clients calls
  `GET /api/clients`
- **THEN** all ten clients are returned, including clients created by an admin

#### Scenario: Manager never reaches another organization
- **WHEN** a manager requests a client belonging to a different organization by id
- **THEN** the API responds 404

#### Scenario: List is filtered to grants
- **WHEN** a guest granted two of the organization's ten clients calls `GET /api/clients`
- **THEN** exactly those two clients are returned

#### Scenario: Fetching an ungranted record by id
- **WHEN** a guest requests a client, or a manager or guest requests a project or
  campaign, they hold no grant for
- **THEN** the API responds 404, the same answer a genuinely missing id gets, so the
  response does not reveal that the record exists

#### Scenario: Seeing a client does not reveal its projects
- **WHEN** a manager without any grant lists projects of an organization whose clients
  have projects
- **THEN** no project is returned

#### Scenario: Project-scoped grant
- **WHEN** a member holds a grant naming one project of a client with three projects
- **THEN** listing that client's projects returns only the granted project

### Requirement: Report permissions are shared by API and UI

The shared permission matrix SHALL hold a `report` resource. Every role SHALL read reports;
only ADMIN and MANAGER SHALL create, update and delete them. Seeing a draft SHALL require the
right to update reports. Row reach SHALL stay that of the report's project.

#### Scenario: Customer and guest only read
- **WHEN** a CLIENT, CLIENT_ADMIN or GUEST of the project sends a create, update or delete for a report
- **THEN** the API responds 403 and the report controls are absent in the web app

#### Scenario: Staff manage reports
- **WHEN** an ADMIN, or a MANAGER who reaches the project, generates or publishes a report
- **THEN** it is allowed

### Requirement: Share link permissions are shared by API and UI

The shared permission matrix SHALL hold a `share-link` resource. Only ADMIN and MANAGER SHALL read,
create, update and delete share links; GUEST, CLIENT and CLIENT_ADMIN SHALL do none
of these. Row reach SHALL stay that of the link's project.

#### Scenario: An admin or manager manages the link
- **WHEN** an ADMIN, or a MANAGER who reaches the project, creates, replaces or switches off a project's share link
- **THEN** it is allowed

#### Scenario: Others are refused
- **WHEN** a GUEST, CLIENT or CLIENT_ADMIN who reaches the project reads, creates, replaces or switches off its share link through the API
- **THEN** the API responds 403 and the web app shows no sharing control

#### Scenario: A project a manager does not reach
- **WHEN** a MANAGER with no access grant for a project asks for its share link
- **THEN** the API responds 404

#### Scenario: A project of another organization
- **WHEN** an ADMIN asks for the share link of a project in another organization
- **THEN** the API responds 404
