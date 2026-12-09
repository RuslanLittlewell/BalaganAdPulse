## ADDED Requirements

### Requirement: A connected ad account can be renamed

A member who may update the project's integrations SHALL be able to give a connected ad account a name of up to 60 characters through `PATCH /projects/:id/integrations/:integrationId` with `name`; an empty name or `null` SHALL remove it. The public view of an integration SHALL carry the name. The project's source tab of that account SHALL, for members who may read integrations, show the name instead of the provider and account number, and SHALL show the original provider and account number in a tooltip after one second of hovering. A right click on the tab SHALL offer «Редактировать» to members who may update integrations, and the choice SHALL open a dialog to change the name. Renaming SHALL be written to the project's audit trail with the previous and the new label. A tab without a name SHALL show the provider and number and no tooltip.

#### Scenario: Naming an account
- **WHEN** a member renames the account "Meta · 1214719701531724" to "Арена Авто"
- **THEN** the tab reads "Арена Авто" and its tooltip reads "Meta · 1214719701531724"

#### Scenario: Clearing the name
- **WHEN** the member saves an empty name
- **THEN** the tab reads the provider and number again and has no tooltip

#### Scenario: A name that is too long
- **WHEN** a name of 61 characters is sent
- **THEN** the service refuses it as invalid

#### Scenario: A member who may not update integrations
- **WHEN** a member without the right opens the tab's context menu
- **THEN** no «Редактировать» is offered and the API refuses a rename

#### Scenario: A right click does not select the tab
- **WHEN** a member right-clicks a tab that is not selected
- **THEN** the context menu opens and the selected tab does not change

#### Scenario: The rename is in the history
- **WHEN** a member renames an account
- **THEN** the project's activity shows the previous label and the new name
