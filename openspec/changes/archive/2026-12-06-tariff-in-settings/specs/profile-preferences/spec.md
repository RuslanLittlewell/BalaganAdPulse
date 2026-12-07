## ADDED Requirements

### Requirement: Administrators see a Tariff tab in profile settings

For an organization `ADMIN` whose session carries a tariff, the profile dialog SHALL list a Tariff tab after Security. It SHALL show the plan name and price, who it is for, the end of the trial when there is one, the usage of each limited resource against its limit, and the note that the plan changes through the platform administrator. Other members SHALL NOT see the tab. The dialog SHALL still select Account on every opening.

#### Scenario: Opening the tab
- **WHEN** an administrator opens profile settings and selects Tariff
- **THEN** the plan, the trial end and the usage bars are shown

#### Scenario: A member who is not an administrator
- **WHEN** a manager opens profile settings
- **THEN** the tabs are Account, General and Security only
