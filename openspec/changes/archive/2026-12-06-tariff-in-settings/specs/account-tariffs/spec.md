## MODIFIED Requirements

### Requirement: The session reports tariff and usage

`GET /api/auth/me` SHALL return the organization's tariff, `trialEndsAt`, the limits and
the current usage of projects, clients, users and ad accounts. The web app SHALL show
the plan name as a badge beside the member's name in the user menu, and the full view in
the Tariff tab of profile settings, to organization administrators, and SHALL show a banner
with the days left while a trial runs and a read-only notice after it ends. The header
SHALL carry no separate tariff button. Web copy is Russian.

#### Scenario: Trial banner
- **WHEN** a member of an organization with six trial days left opens the app
- **THEN** a banner shows the days left

#### Scenario: Usage shown
- **WHEN** an `ADMIN` of an `AGENCY` organization with 4 projects opens the Tariff tab of profile settings
- **THEN** it shows 4 of 15 projects

#### Scenario: The plan beside the name
- **WHEN** an `ADMIN` of an `AGENCY` organization looks at the user menu
- **THEN** a badge reading «Agency» sits next to their name

#### Scenario: Not an administrator
- **WHEN** a member who is not an `ADMIN` looks at the user menu or opens profile settings
- **THEN** no plan badge and no Tariff tab are shown
