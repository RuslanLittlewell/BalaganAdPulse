## ADDED Requirements

### Requirement: An ad account of a project can be named

A member who may update integrations SHALL be able to give an ad account of a project, identified by its provider and account number, a name of up to 60 characters through `PUT /projects/:id/source-names/:provider/:accountId`; an empty name or `null` SHALL remove it. The account MAY be connected or no longer connected, because the name belongs to the project and the account number. `GET /projects/:id/source-names` SHALL list the names to every member who reaches the project. The project's source tab of an account SHALL show its name instead of the provider and account number, and SHALL show the original provider and account number in a tooltip after one second of hovering. A right click on any named-provider tab SHALL offer «Редактировать» to members who may update integrations, and the choice SHALL open a dialog to change the name. Renaming SHALL be written to the project's audit trail with the previous and the new label. A tab without a name SHALL show the provider and number and no tooltip. For members who may update integrations, a tab of an account that is no longer connected SHALL carry the note «отключён», the project's source list SHALL show that account as a gray card with the same note, and the tab's context menu and the card SHALL offer to reconnect it: for Meta a form with the account number filled in, for the other providers the provider's sign-in.

#### Scenario: Naming an account
- **WHEN** a member renames the account "Meta · 1214719701531724" to "Арена Авто"
- **THEN** the tab reads "Арена Авто" and its tooltip reads "Meta · 1214719701531724"

#### Scenario: Naming a disconnected account
- **WHEN** a member renames the tab of an account that was disconnected and whose campaigns remain
- **THEN** the name is saved and the tab shows it

#### Scenario: The name outlives the connection
- **WHEN** a named account is disconnected
- **THEN** its name stays

#### Scenario: Clearing the name
- **WHEN** the member saves an empty name
- **THEN** the tab reads the provider and number again and has no tooltip

#### Scenario: A name that is too long
- **WHEN** a name of 61 characters is sent
- **THEN** the service refuses it as invalid

#### Scenario: Another member reads the names
- **WHEN** a member who only reaches the project opens it
- **THEN** the tabs show the names

#### Scenario: A member who may not update integrations
- **WHEN** a member without the right opens the tab's context menu
- **THEN** no «Редактировать» is offered and the API refuses a rename

#### Scenario: A right click does not select the tab
- **WHEN** a member right-clicks a tab that is not selected
- **THEN** the context menu opens and the selected tab does not change

#### Scenario: The rename is in the history
- **WHEN** a member renames an account
- **THEN** the project's activity shows the previous label and the new name

#### Scenario: A disconnected account
- **WHEN** an account has campaigns in the project and no connection
- **THEN** its tab reads «отключён» and the source list holds a gray card for it

#### Scenario: Reconnecting from the card
- **WHEN** the member presses the gray card of a Meta account
- **THEN** the connection form opens with that account number filled in
