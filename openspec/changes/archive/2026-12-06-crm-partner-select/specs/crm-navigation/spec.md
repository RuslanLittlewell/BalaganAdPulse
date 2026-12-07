## ADDED Requirements

### Requirement: The CRM can be scoped to a partner's campaigns

When the selected board's project has CRM by campaign on and at least one partner is bound to a campaign of that project, the CRM menu column SHALL show a partner select directly under the board picker and above the campaign select, to the agency admin, the client admin and managers. It SHALL list, by name, every partner bound to a campaign of the project, and an option Все партнёры. Choosing a partner SHALL check in the campaign select exactly that partner's campaigns of the project, with the same effect on the leads shown as checking them by hand. Picking Все партнёры SHALL clear the campaign choice. The select SHALL show the partner whose campaigns of the project are exactly the checked campaigns, and Все партнёры otherwise. Partners, clients and guests SHALL NOT see the select, and it SHALL NOT appear when the project has no partner or CRM by campaign is off.

#### Scenario: Choosing a partner
- **WHEN** an admin opens the CRM of a project with CRM by campaign on and chooses the partner Дилер Север, who is bound to campaigns Окна Север and Двери Север of the project
- **THEN** the campaign select has exactly Окна Север and Двери Север checked and only their leads are shown

#### Scenario: Back to every partner
- **WHEN** the admin picks Все партнёры
- **THEN** no campaign is checked and every lead of the board is shown

#### Scenario: Checking campaigns by hand
- **WHEN** a partner was chosen and the member checks one more campaign
- **THEN** the partner select shows Все партнёры and the leads of all checked campaigns are shown

#### Scenario: A project without partners
- **WHEN** no partner is bound to a campaign of the project
- **THEN** the CRM menu column has no partner select

#### Scenario: A partner opens the CRM
- **WHEN** a partner opens the CRM of a project with CRM by campaign on
- **THEN** no partner select is shown
