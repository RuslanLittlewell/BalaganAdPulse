## Purpose

The assistant can invite colleagues and manage which projects a member reaches, through the confirm flow. This capability covers the invite and project access actions and the care they need, because they change who can see what.

## ADDED Requirements

### Requirement: Invite a member

An action SHALL create an invitation with an email address, a role and the projects the new member will reach, in the way the interface creates one. The card SHALL name the email, the role and the projects, and SHALL say that the person gets access to those projects when they accept. The role and the projects SHALL be limited to what the member may grant in the interface. The tariff limit on users SHALL apply. The result SHALL name the email the invitation is for, and the registration link SHALL NOT appear in the conversation.

#### Scenario: Inviting a manager
- **WHEN** an admin confirms an invitation for `anna@example.com` as `MANAGER` with project Clinic
- **THEN** the invitation exists for that email, role and project

#### Scenario: The link stays out of the chat
- **WHEN** an invitation is created through the assistant
- **THEN** the conversation and the stored action hold the email and the invitation id and not the registration link

#### Scenario: A role the member may not grant
- **WHEN** a `CLIENT_ADMIN` asks to invite an `ADMIN`
- **THEN** the proposal is refused because the role may not grant that

#### Scenario: The user limit
- **WHEN** the organization has reached its user limit
- **THEN** the confirm fails with the tariff message and no invitation is created

#### Scenario: A guest asks
- **WHEN** a `GUEST` member asks to invite someone
- **THEN** the assistant has no such tool

### Requirement: Give a member access to a project

An action SHALL add one project to the set of projects a member reaches, and SHALL keep every other grant of that member unchanged. The card SHALL name the member and the project. The member and the project SHALL be resolved among those the acting member reaches. The change SHALL be made through the same use case that edits access in the interface.

#### Scenario: Adding a project
- **WHEN** an admin confirms giving Anna access to project Clinic and Anna already reaches Autumn campaign
- **THEN** Anna reaches both projects

#### Scenario: Already granted
- **WHEN** the member already reaches the project
- **THEN** the proposal answers that nothing needs to change and stores no pending action

#### Scenario: A member the actor does not reach
- **WHEN** the acting member names someone outside their reach
- **THEN** the lookup answers not found

### Requirement: Take a project away from a member

An action SHALL remove one project from the set of projects a member reaches, and SHALL keep every other grant unchanged. The card SHALL use the warning style and say that the member will no longer see the project, its campaigns and its leads. The action SHALL be refused when it would leave the organization without an active admin, as the interface refuses.

#### Scenario: Removing a project
- **WHEN** an admin confirms taking project Clinic away from Anna, who also reaches Autumn campaign
- **THEN** Anna reaches only Autumn campaign

#### Scenario: A warning card
- **WHEN** the assistant proposes the removal
- **THEN** the card uses the warning style and names what the member loses

#### Scenario: The last admin
- **WHEN** the removal would leave no admin with access
- **THEN** the confirm fails with the interface's message

### Requirement: The assistant reads access before it changes it

Before proposing a change of access, the assistant SHALL read the member's current projects and SHALL state them in its text, so the member sees what the change starts from.

#### Scenario: Context before a change
- **WHEN** the assistant proposes giving Anna a project
- **THEN** its text first says which projects Anna reaches now

### Requirement: Removing members and changing roles is not offered

The assistant SHALL NOT offer to remove a member, to deactivate one or to change a member's role. When asked, it SHALL say it cannot and point to the interface.

#### Scenario: A removal request
- **WHEN** a member asks the assistant to remove Anna from the organization
- **THEN** no pending action is stored and the assistant explains where to do it in the interface
