# website-lead-intake Specification

## Purpose
TBD - created by archiving change website-lead-intake. Update Purpose after archive.

## Requirements

### Requirement: A project has one website key

An administrator or manager who can manage a project SHALL be able to create, rotate and remove the project's website key and edit the list of sites allowed to use it. A project SHALL have at most one key. The key SHALL be visible to members who may manage it, together with a ready script tag. Rotating SHALL stop the previous key at once. Each change SHALL be recorded in the audit log. Members without the right SHALL NOT see the key.

#### Scenario: Creating the key
- **WHEN** a manager creates the key for a project without one
- **THEN** the project shows the key, the script tag and an empty list of allowed sites

#### Scenario: Rotating the key
- **WHEN** a manager rotates the key
- **THEN** leads sent with the old key are refused and the new key works

#### Scenario: A member without the right
- **WHEN** a member who may not manage the project opens it
- **THEN** no key or script tag is shown

### Requirement: The script collects UTM tags and sends form leads

The API SHALL serve a script that a site adds with one tag carrying the website key. The script SHALL read `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` and `utm_term` from the page address, keep them for 30 days for that visitor, and replace them when a later address carries new tags. When a form that contains a phone or email input is submitted, the script SHALL send the form's name, phone, email and other filled fields, the stored tags, the page address and the referrer to the intake endpoint without blocking the submission. Forms marked `data-balagan="off"` SHALL be ignored. A function on the page SHALL let the site send a lead from its own code.

#### Scenario: A visitor arrives with tags and submits later
- **WHEN** a visitor opens a page with `utm_campaign=spring`, moves to another page and submits a contact form
- **THEN** the lead carries `utm_campaign=spring`

#### Scenario: A form without contact fields
- **WHEN** a form has no phone or email input
- **THEN** the script sends nothing

#### Scenario: Excluded form
- **WHEN** a form is marked `data-balagan="off"`
- **THEN** the script sends nothing

### Requirement: The intake endpoint creates leads for a valid key

A public endpoint SHALL accept a lead with the website key. It SHALL create the lead in the project's first column with the website origin, link or create the contact person and company like other imported leads, and announce the board change. A request with an unknown or rotated key, or from a site that is not on the key's list, SHALL be refused without creating a lead. A request carrying the key in an `Authorization` header and no `Origin` SHALL be accepted. A lead without a name SHALL use the phone, email or a default name. The same submission id sent twice SHALL create one lead. A filled honeypot field SHALL answer success and create nothing. Requests above the per-key and per-visitor limits, or above the body size cap, SHALL be refused. Responses SHALL NOT reveal whether a project exists.

#### Scenario: A lead from an allowed site
- **WHEN** a site on the list posts a lead with the key
- **THEN** the lead appears in the project's first column with the website origin

#### Scenario: A site that is not allowed
- **WHEN** a request with a valid key comes from a site that is not on the list
- **THEN** no lead is created and the response gives no CORS permission

#### Scenario: A repeated submission
- **WHEN** the same submission id arrives twice
- **THEN** one lead exists

#### Scenario: A bot fills the honeypot
- **WHEN** the honeypot field is filled
- **THEN** the response is successful and no lead is created

#### Scenario: Too many requests
- **WHEN** a key exceeds its limit
- **THEN** further requests are refused until the window passes

### Requirement: Leads are linked to a campaign by utm_campaign

When a website lead carries `utm_campaign`, the lead SHALL be linked to the project's campaign whose Meta id equals the value, otherwise to the single campaign whose name equals the value ignoring case and surrounding spaces. When no campaign matches, or several names match, the lead SHALL have no campaign and keep the tag. A member SHALL still be able to choose a campaign by hand.

#### Scenario: Matching by id
- **WHEN** `utm_campaign` equals a campaign's Meta id
- **THEN** the lead is linked to that campaign

#### Scenario: Matching by name
- **WHEN** `utm_campaign` equals a campaign name in other letter case
- **THEN** the lead is linked to that campaign

#### Scenario: No match
- **WHEN** no campaign matches
- **THEN** the lead has no campaign and its card shows the tag

### Requirement: Sites with their own forms can send leads from code

The script tag SHALL accept `data-mode="manual"`. In that mode the script SHALL NOT watch form submissions and SHALL NOT add the honeypot field, and SHALL still store UTM tags and offer `balagan.lead`. The function SHALL accept the other form fields as a list of question and value pairs or as an object of questions to values, drop empty values, send the stored UTM tags and the page, and return a promise that resolves to true when the request was sent and to false when it could not be sent. The website leads dialog SHALL explain manual mode and show an example call.

#### Scenario: A custom form reports success
- **WHEN** a site in manual mode calls `balagan.lead` with a name, a phone and a fields object after its own request succeeded
- **THEN** one lead is sent with the stored UTM tags and the fields as question and answer pairs

#### Scenario: Manual mode ignores form submissions
- **WHEN** a visitor submits a form with a phone input on a site in manual mode
- **THEN** the script sends nothing

#### Scenario: The request cannot be sent
- **WHEN** the network request fails
- **THEN** the promise resolves to false and the page is not interrupted

### Requirement: A Marquiz quiz sends leads by webhook

A public endpoint SHALL accept a Marquiz webhook at an address that carries the project's website
key, and SHALL create a lead from it under the rules of the intake endpoint: in the project's
first column, with the website origin, with the contact person and company linked or created, and
with the board change announced. The lead SHALL take the name, phone and email from the quiz
contacts, keep every answered quiz question as a question and answer pair with a trailing
required mark removed from the question, keep the quiz name as one more pair, and keep the UTM
tags, the page address and the referrer the submission carries. A question answered with several
options SHALL keep all of them. The lead SHALL be linked to a campaign by `utm_campaign` like any
website lead. The webhook comes from Marquiz's servers rather than a visitor's browser, so it
SHALL be accepted whatever the key's list of allowed sites holds. The same submission delivered
again SHALL NOT create a second lead. A request with an unknown or rotated key SHALL be refused
without creating a lead or revealing whether a project exists. A body that is not JSON, or that
carries neither contacts nor answers, SHALL be refused without creating a lead. The per-key limit
and the body size cap of the intake endpoint SHALL apply.

The CRM integrations window SHALL have a Marquiz tab beside the web integration for members who
may manage the website key. The tab SHALL show the webhook address with the project's key, a copy
button, a short instruction for the quiz editor and a note that the address changes when the key
is replaced. When the project has no key, the tab SHALL offer to create it.

#### Scenario: A quiz submission
- **WHEN** Marquiz posts a submission with a name, a phone, an email, three answers, the quiz name and `utm_campaign=spring` to the project's webhook address
- **THEN** a lead with that name appears in the first column with the website origin, its contact holds the phone and email, its card lists the three answers and the quiz name, and it carries `utm_campaign=spring`

#### Scenario: Linking to a campaign
- **WHEN** the submission's `utm_campaign` equals the name of one of the project's campaigns
- **THEN** the lead is linked to that campaign

#### Scenario: A delivery repeated
- **WHEN** Marquiz delivers the same submission twice
- **THEN** one lead exists

#### Scenario: No allowed sites
- **WHEN** the key's list of allowed sites is empty and Marquiz posts a submission
- **THEN** the lead is created

#### Scenario: A rotated key
- **WHEN** a submission arrives at the address of a key that was rotated
- **THEN** it is refused and no lead is created

#### Scenario: Not a quiz submission
- **WHEN** the body is not JSON, or holds neither contacts nor answers
- **THEN** it is refused and no lead is created

#### Scenario: The Marquiz tab
- **WHEN** a manager opens the Marquiz tab of the CRM integrations window for a project with a key
- **THEN** the tab shows the webhook address with the key, a button that copies it and where to paste it in the quiz editor

#### Scenario: A project without a key
- **WHEN** a manager opens the Marquiz tab for a project without a key and creates the key there
- **THEN** the tab shows the webhook address with the new key

### Requirement: A Marquiz integration belongs to the project

A Marquiz webhook SHALL have one address per project, which carries the project's website
key and no campaign. A request to an address that names a campaign after the key SHALL be
answered 404 and SHALL NOT create a lead. A lead from the webhook SHALL reach a campaign only
through its UTM tags, by the rules that link every website lead to a campaign and to an ad, and
SHALL have no campaign when the tags name none.

The Marquiz tab of the CRM integrations window SHALL show the project address and nothing
else to choose from, whether or not the project is worked by campaign.

#### Scenario: The project address
- **WHEN** Marquiz posts a submission with `utm_campaign=spring` to the project address
- **THEN** the lead is linked to the project's campaign Spring and carries `utm_campaign=spring`

#### Scenario: A submission without tags
- **WHEN** Marquiz posts a submission without UTM tags to the project address
- **THEN** the lead is created without a campaign

#### Scenario: A campaign address
- **WHEN** a request arrives at the Marquiz address followed by a campaign id
- **THEN** it is answered 404 and no lead is created

#### Scenario: The Marquiz tab with CRM by campaign on
- **WHEN** a manager opens the Marquiz tab of a project with CRM by campaign on
- **THEN** the tab shows the project address and a copy button, with no campaign select
