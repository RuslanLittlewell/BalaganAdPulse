## Purpose

The assistant can create and edit tasks and projects for a member, through the confirm flow. This capability covers which task and project actions exist and what each one does.

## ADDED Requirements

### Requirement: Create a task

An action SHALL create a task with a title, and optionally a description, a project, an assignee, a due date and a priority. The project and the assignee SHALL be named by the member in words and resolved to records the member reaches. With no project, the task SHALL be personal, as in the interface. A `CLIENT` member SHALL create only what the interface lets a client raise.

#### Scenario: A task for a colleague
- **WHEN** a manager confirms "Prepare the January report" for Anna on project Clinic, due 2027-01-05
- **THEN** that task exists with that title, assignee, project and date, and an audit event records it

#### Scenario: A personal task
- **WHEN** a member confirms a task with no project
- **THEN** it is a personal task visible to that member only

#### Scenario: An assignee outside the project
- **WHEN** the member names an assignee who does not reach the project
- **THEN** the proposal is refused with the reason and no pending action is stored

#### Scenario: A client raises a task
- **WHEN** a `CLIENT` member confirms a task on a project of their own client
- **THEN** the task exists and appears on the board as the interface shows a client's task

### Requirement: Change a task

An action SHALL change one or more fields of a task the member reaches: title, description, assignee, due date, priority or status. The card SHALL show each changed field with its old and new value. A `CLIENT` member SHALL NOT be offered this action, because the interface does not let a client change a task.

#### Scenario: Moving a task to done
- **WHEN** a manager confirms moving a task from In progress to Done
- **THEN** the task has the status Done and the board shows it

#### Scenario: A new due date
- **WHEN** a manager confirms moving a due date from 2027-01-05 to 2027-01-12
- **THEN** the task holds the new date and the card showed both dates

#### Scenario: A client asks to change a task
- **WHEN** a `CLIENT` member asks to change a task
- **THEN** the assistant has no such tool and says the role may not do it

### Requirement: Create a project

An action SHALL create a project for a client the member reaches with a name, and optionally members. A `MANAGER` and an `ADMIN` SHALL be able to name any client they reach. A `CLIENT` and a `CLIENT_ADMIN` SHALL create a project only for their own client. The tariff limit on projects SHALL apply.

#### Scenario: A project for a client
- **WHEN** a manager confirms a project named "Autumn campaign" for the client Clinic
- **THEN** the project exists under Clinic

#### Scenario: A project beyond the limit
- **WHEN** the organization has reached its project limit
- **THEN** the confirm fails with the tariff message and no project is created

#### Scenario: A client's own project
- **WHEN** a `CLIENT_ADMIN` confirms a project for their own client
- **THEN** the project exists under that client

#### Scenario: Another client
- **WHEN** a `CLIENT_ADMIN` names a different client
- **THEN** the proposal is refused as not found

### Requirement: Edit a project

An action SHALL change a reachable project's name, its client, whether its KPI is tracked, or its members, within what the member's role may change in the interface. A change of client SHALL be shown in the card as a move from one client to another. A `CLIENT` member SHALL be able to change a project's name only.

#### Scenario: A rename
- **WHEN** a manager confirms renaming a project from "Clinic" to "Clinic 2027"
- **THEN** the project has the new name

#### Scenario: A move to another client
- **WHEN** a manager confirms moving a project to another client
- **THEN** the card showed both clients, and the project belongs to the new client

#### Scenario: A client edits more than the name
- **WHEN** a `CLIENT` member asks to change the project's KPI tracking
- **THEN** the proposal is refused because the role may not do it

### Requirement: Deleting is not offered

The assistant SHALL NOT offer to delete a task or a project. When asked, it SHALL say it cannot and point to the interface.

#### Scenario: A delete request
- **WHEN** a member asks the assistant to delete a project
- **THEN** no pending action is stored and the assistant explains where to do it in the interface
