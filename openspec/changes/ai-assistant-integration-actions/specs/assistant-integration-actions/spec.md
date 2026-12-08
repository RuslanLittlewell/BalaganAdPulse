## Purpose

The assistant can change a project's integration settings for a staff member, through the confirm flow, and can link a diagnosed problem to its fix. This capability covers which integration actions exist, the impact each card shows, and the rules that keep secrets out of the chat.

## ADDED Requirements

### Requirement: Only staff roles may use integration actions

An `ADMIN` and a `MANAGER` SHALL be offered the integration actions, as far as the permission matrix lets them change integrations and website keys. A `GUEST`, a `CLIENT`, a `CLIENT_ADMIN` and a `PARTNER` SHALL be offered none of them.

#### Scenario: A manager
- **WHEN** a manager asks the assistant to remove a project's website key
- **THEN** the assistant proposes the action

#### Scenario: A client
- **WHEN** a `CLIENT_ADMIN` member asks the same
- **THEN** the assistant has no such tool and says the role may not do it, and says nothing about whether the key exists

### Requirement: Create a website key

An action SHALL create the website key of a project that has none. The card SHALL name the project. The result SHALL say that the key exists and SHALL send the member to the project's integration screen to copy it. The key SHALL NOT appear in the card, the result, the stored action, the conversation or any message to the model.

#### Scenario: Creating a key
- **WHEN** a manager confirms a new key for project Clinic
- **THEN** the project has a website key and the result line links to the integration screen

#### Scenario: The key stays out
- **WHEN** a key was created through the assistant
- **THEN** no stored action, message or model request holds the key's value

#### Scenario: A key already exists
- **WHEN** the project already has a key
- **THEN** the proposal answers that a key exists and offers to replace it instead

### Requirement: Replace a website key

An action SHALL replace a project's website key with a new one. The card SHALL use the warning style, SHALL say that forms using the old key stop delivering leads until they are updated, and SHALL show how many leads arrived through the key in the last 7 days. The new key SHALL be handled as in the create action.

#### Scenario: A warning with the figure
- **WHEN** the assistant proposes replacing a key through which 23 leads arrived this week
- **THEN** the card uses the warning style, says forms with the old key stop delivering, and shows 23 leads in 7 days

#### Scenario: Confirming
- **WHEN** a manager confirms
- **THEN** the old key no longer accepts leads and the new one does, and the result links to the integration screen

#### Scenario: No key to replace
- **WHEN** the project has no key
- **THEN** the proposal answers that none exists and offers to create one

### Requirement: Change the sites allowed to send leads

An action SHALL set the list of sites allowed to send leads with a project's key. The card SHALL show the sites added and the sites removed. Each site SHALL be a valid host name and the list SHALL hold at most 20, as the interface requires. Removing a site SHALL carry the same impact line as replacing a key, for the sites removed.

#### Scenario: Adding a site
- **WHEN** a manager confirms adding `clinic.example.com` to a list holding `old.example.com`
- **THEN** both sites are allowed and the card showed one site added and none removed

#### Scenario: An invalid host
- **WHEN** the model proposes `not a host`
- **THEN** the tool answers a validation error and stores no pending action

#### Scenario: Removing a site
- **WHEN** the assistant proposes removing a site from which leads arrived this week
- **THEN** the card uses the warning style and shows the number of leads from that site

### Requirement: Remove a website key

An action SHALL remove a project's website key. The card SHALL use the warning style, SHALL say that every form using the key stops delivering leads, and SHALL show how many leads arrived through it in the last 7 days.

#### Scenario: Removing
- **WHEN** a manager confirms removing the key of project Clinic
- **THEN** the project has no key and a lead sent with the old key is refused

#### Scenario: The warning
- **WHEN** the assistant proposes the removal
- **THEN** the card uses the warning style and names the effect on forms

### Requirement: Turn lead import on or off for an ad integration

An action SHALL turn lead import on or off for one ad integration of a project the member reaches. The card SHALL say what changes: turning it on starts importing leads from the ad platform, and turning it off stops new leads from arriving through it and leaves existing leads in place. Turning it off SHALL use the warning style.

#### Scenario: Turning on
- **WHEN** a manager confirms turning lead import on for the Meta integration of Clinic
- **THEN** the integration has lead import on

#### Scenario: Turning off
- **WHEN** a manager confirms turning it off
- **THEN** lead import is off, existing leads remain, and the card used the warning style

#### Scenario: Already in that state
- **WHEN** lead import is already on and the member asks to turn it on
- **THEN** the proposal answers that nothing needs to change and stores no pending action

### Requirement: Disconnect an ad integration

An action SHALL disconnect one ad integration from a project. The card SHALL use the warning style, SHALL name the account and the number of campaigns it feeds, and SHALL say that the project stops receiving new figures from it. The assistant SHALL say that connecting again needs the member's sign-in with the ad platform, which the assistant cannot do.

#### Scenario: Disconnecting
- **WHEN** a manager confirms disconnecting an integration that feeds 6 campaigns
- **THEN** the integration is gone and the card named 6 campaigns

#### Scenario: Reconnecting
- **WHEN** the member asks the assistant to connect the account again
- **THEN** the assistant says it cannot sign in for the member and points to the help article for connecting

### Requirement: Secrets never pass through the chat

No tool input, tool result, stored action, stored message or model request SHALL hold an access token, an encrypted credential, a website key value, a webhook address or a password. A request to connect an account by pasting a token SHALL be refused, and the assistant SHALL point to the integration screen. A token the member pastes into the chat despite this SHALL NOT be stored in a conversation record beyond the member's own message text, and SHALL NOT be used by any tool.

#### Scenario: A pasted token
- **WHEN** a member pastes an ad account token and asks the assistant to connect it
- **THEN** no tool uses the token, no action is proposed, and the assistant points to the integration screen

#### Scenario: Asking for the key
- **WHEN** a member asks the assistant to show the website key
- **THEN** the assistant answers that it cannot show keys and points to the integration screen

### Requirement: No manual refresh is offered

The assistant SHALL NOT offer to run a manual import or refresh for an integration. When asked, it SHALL say it cannot and point to the project page.

#### Scenario: A refresh request
- **WHEN** a member asks the assistant to refresh the Meta data now
- **THEN** no pending action is stored and the assistant points to the project page

### Requirement: A diagnosis can lead to its fix

When an analysis returns an integration finding, the assistant SHALL state the finding with its figures and MAY propose the action that addresses it, or name the help article that does. It SHALL NOT propose an action the finding does not support.

#### Scenario: Untagged leads
- **WHEN** the analysis returns `UNTAGGED_WEBSITE_LEADS` for a project
- **THEN** the assistant explains it with the figures and names the article on tagging a form with UTM

#### Scenario: A failing lead import
- **WHEN** the analysis returns `LEAD_IMPORT_FAILING` with a token error
- **THEN** the assistant explains it and names the article on connecting an account, and proposes no action that cannot fix a token

#### Scenario: A key the forms no longer use
- **WHEN** a manager asks to remove a key and the analysis shows leads arrived through it today
- **THEN** the assistant says so before proposing the removal
