# transactional-email Specification

## Purpose
TBD - created by archiving change registration-email-confirmation. Update Purpose after archive.

## Requirements

### Requirement: Every product email shares one layout

The registration confirmation, trial confirmation and password reset emails SHALL be built from one layout carrying the product name in a header, a heading, short body paragraphs, one prominent button, the link written out below the button for clients that do not render buttons, a note on how long the link lives and what to do if the recipient did not ask, and a footer. The layout SHALL use inline styles and table markup so mail clients render it, SHALL set a width of at most 600 px, SHALL keep sufficient text contrast and SHALL read in a client that blocks images. Every email SHALL also carry a plain-text part with the same content. The copy SHALL be Russian.

#### Scenario: The HTML part

- **WHEN** any of the three emails is built
- **THEN** its HTML holds the header, heading, button, written-out link, expiry note and footer, and contains no external images or scripts

#### Scenario: The plain-text part

- **WHEN** any of the three emails is built
- **THEN** its text part names the action, holds the link and the expiry note

### Requirement: Values in an email are escaped

Any value that reaches the HTML part SHALL be escaped, including names and the link.

#### Scenario: A name with markup

- **WHEN** an email is built for a member named `<b>Ann</b>`
- **THEN** the HTML shows the characters literally and contains no `<b>` element from the name
