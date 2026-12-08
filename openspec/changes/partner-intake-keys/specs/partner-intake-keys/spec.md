## ADDED Requirements

### Requirement: A partner has its own intake key

The organization's `ADMIN` and the `CLIENT_ADMIN` of the partner's client SHALL be able to create, rotate and remove an intake key for a partner and to edit the list of sites allowed to use it. A partner SHALL have at most one key. The key SHALL work for the Marquiz webhook address and for the website script and the lead API, by the same rules as the project's key, including the allowed sites. Rotating SHALL stop the previous key at once. Each change SHALL be recorded in the audit log. A partner and every other role SHALL NOT see or manage the key, and a request about a partner outside the reader's reach SHALL be answered as not found.

#### Scenario: Creating a partner key
- **WHEN** the `CLIENT_ADMIN` of Gealan creates the key for the partner «Окна Север»
- **THEN** the partner's card shows the key, the Marquiz address and the script tag, with an empty list of allowed sites

#### Scenario: A partner opens the integrations window
- **WHEN** a `PARTNER` opens the CRM board of the project
- **THEN** no key and no integrations button are shown

#### Scenario: Another client's partner
- **WHEN** the `CLIENT_ADMIN` of Gealan requests the key of a partner of another client
- **THEN** the request is answered as not found

#### Scenario: Rotating
- **WHEN** an `ADMIN` rotates the partner's key
- **THEN** a Marquiz post to the old address is refused and the new address works

### Requirement: A partner's leads name the partner's campaign

A lead that arrives with a partner key SHALL belong to the partner's project and SHALL name one of the partner's campaigns. When the lead's `utm_campaign` matches one of the partner's campaigns by the rules that link website leads to a campaign, the lead SHALL name that campaign. Otherwise the lead SHALL name the partner's campaign that comes first by name, and SHALL keep its UTM tags. A partner SHALL see these leads on the board by the rules of partner access, and the leads SHALL NOT appear for another partner who does not hold that campaign. A lead SHALL still be linked to an ad by the rules that link website leads to an ad.

#### Scenario: One campaign
- **WHEN** «Окна Север» holds one campaign «Север двери» and its Marquiz quiz posts a submission without UTM tags
- **THEN** the lead names «Север двери» and shows on that partner's board

#### Scenario: A tag that matches
- **WHEN** the partner holds «Север двери» and «Север окна» and the submission carries `utm_campaign=север окна`
- **THEN** the lead names «Север окна»

#### Scenario: A tag that names another partner's campaign
- **WHEN** the submission carries a `utm_campaign` that matches only a campaign the partner does not hold
- **THEN** the lead names the partner's first campaign by name and keeps the tag

#### Scenario: Other partners
- **WHEN** a lead arrives with the key of «Окна Север»
- **THEN** a partner of «Окна Юг» alone does not see it

### Requirement: A partner key ends with the partner's access

A key SHALL work only while its partner is an active partner who holds at least one campaign. A request with the key of a removed partner, or of a partner who holds no campaign, SHALL be refused as an unknown key, and the key SHALL work again if the partner is given a campaign. Leads already received SHALL stay.

#### Scenario: Removing the partner
- **WHEN** the principal removes the partner «Окна Север»
- **THEN** a Marquiz post to that partner's address is refused and the earlier leads stay on the board

### Requirement: The integrations window lists the partners' keys

The Marquiz tab and the website tab of the CRM integrations window SHALL show the project's key first and, below it, one block for each partner of the project, headed by the partner's name. A reader who may manage partner keys SHALL see the block with the address or script of a partner that has a key, and a «Создать» button for a partner that has none. A reader who may not manage partner keys SHALL see the project's key block alone, by the rules for the project key; the list of partners' keys SHALL be answered as not found for such a reader.

#### Scenario: Project with partners
- **WHEN** an `ADMIN` opens the Marquiz tab of a project with two partners, one of them with a key
- **THEN** the tab shows the project address, then a block for each partner, one with its address and the other with «Создать»

#### Scenario: A reader without the right
- **WHEN** a `MANAGER` opens the Marquiz tab of that project
- **THEN** the tab shows the project address alone
