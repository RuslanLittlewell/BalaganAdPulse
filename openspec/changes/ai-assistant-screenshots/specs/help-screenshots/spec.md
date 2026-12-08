## Purpose

Help articles show the interface as it is today. This capability covers the generator that drives the running app through scripted scenarios and produces the screenshots the articles use, so a picture can be made again whenever the interface changes.

## ADDED Requirements

### Requirement: A scenario describes the steps of one article

A scenario SHALL name the article it serves and list its steps. Each step SHALL name the page to be on, the element to mark, and optionally an action to run after the picture (a click, a text entry, a choice). Steps SHALL run in order in one browser session. A scenario SHALL run once for each language the article exists in.

#### Scenario: A scenario with three steps
- **WHEN** the scenario for creating a task lists three steps and the article exists in Russian and English
- **THEN** the generator runs it twice and produces six pictures

#### Scenario: An action between pictures
- **WHEN** step 1 of a scenario clicks the new-task button after its picture
- **THEN** step 2's picture shows the page after that click

### Requirement: The generator runs against a seeded demo organization

The generator SHALL sign in to a demo organization whose content is fixed and fake, with a demo account of the role the scenario names. It SHALL refuse to run against an address that is not local, and SHALL refuse to run against a database that holds any organization other than the demo one.

#### Scenario: A local run
- **WHEN** the generator runs against `http://localhost:5173` with the demo organization seeded
- **THEN** it signs in with the demo account and runs the scenarios

#### Scenario: A production address
- **WHEN** the base address is `https://app.balagan.pro`
- **THEN** the generator exits with an error and opens no page

#### Scenario: A database with real data
- **WHEN** the database holds an organization that is not the demo one
- **THEN** the generator exits with an error and opens no page

### Requirement: The target of each step is marked

Before taking a step's picture, the generator SHALL draw an outline around the target element and a number badge beside it, and SHALL remove both after the picture. The marks SHALL be drawn on the page, and the file SHALL show the marked page as it looked. A step MAY mark several elements, numbered in the order given.

#### Scenario: One target
- **WHEN** a step marks the save button
- **THEN** the picture shows that button outlined with the number 1

#### Scenario: Two targets
- **WHEN** a step marks the email field and the role selector
- **THEN** the picture shows them outlined with the numbers 1 and 2

#### Scenario: The next picture
- **WHEN** the next step is taken
- **THEN** the earlier outline and badge are gone from the page

### Requirement: Personal data is masked

The generator SHALL blur every element that carries the mask marker before taking a picture, and SHALL fail a scenario when a page contains text that looks like a phone number or an email address outside a masked element, unless the address belongs to the demo domain.

#### Scenario: A masked element
- **WHEN** a page shows a member's avatar and name marked for masking
- **THEN** the picture shows them blurred

#### Scenario: An unmasked email
- **WHEN** a page shows `someone@gmail.com` outside a masked element
- **THEN** the scenario fails and names the page and the text

#### Scenario: A demo address
- **WHEN** a page shows `owner@demo.adpulse.test`
- **THEN** the scenario passes

### Requirement: A missing target fails loudly

When a step's target element is not on the page within 10 seconds, the generator SHALL stop that scenario, SHALL name the article, the step and the missing element, and SHALL NOT write any picture for it. The other scenarios SHALL still run, and the command SHALL exit with a failure code when any scenario failed.

#### Scenario: A renamed button
- **WHEN** the target of step 2 no longer exists
- **THEN** the report names the article, step 2 and the element, no picture of that scenario is written, and the exit code is not zero

#### Scenario: One failure among many
- **WHEN** one of 14 scenarios fails
- **THEN** the other 13 write their pictures

### Requirement: Pictures are stable and land where articles expect them

A picture SHALL be a PNG of the viewport at 1280 by 800 pixels with a device scale of 1, with animations stopped and the clock fixed, and SHALL be written to `docs/help/images/<article>/<step>.<language>.png`. The generator SHALL write a file only when its content differs from the file already there.

#### Scenario: Running twice
- **WHEN** the generator runs twice with no change to the app
- **THEN** the second run changes no file

#### Scenario: The interface changes
- **WHEN** the save button's label changes and the generator runs
- **THEN** only the pictures that show that button change

### Requirement: Stale pictures are reported

A report command SHALL list each article whose pictures are older than its scenario file, and each article whose pictures are older than the latest commit that changed a page the article covers. It SHALL change no file.

#### Scenario: A scenario edit
- **WHEN** the scenario file of an article is newer than its pictures
- **THEN** the report lists the article as stale

#### Scenario: A page change
- **WHEN** a commit changed the leads board after the lead articles' pictures were made
- **THEN** the report lists the lead articles as stale

#### Scenario: Nothing is stale
- **WHEN** every picture is newer than its scenario and its pages
- **THEN** the report says so and exits with code zero

### Requirement: The generator is a documentation tool, not a test

The generator SHALL NOT run as part of `npm test` or `npm run test:web`, and SHALL NOT assert on application behavior. Its only checks are the ones above: the target exists, personal data is masked, and the base address and database are safe.

#### Scenario: The test commands
- **WHEN** a developer runs `npm test` or `npm run test:web`
- **THEN** no browser opens and no scenario runs
