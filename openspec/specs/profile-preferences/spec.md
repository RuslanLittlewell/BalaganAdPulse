# profile-preferences Specification

## Purpose
Let members organize their profile settings and choose an interface language and a preference for the planned campaign CRM feature.

## Requirements

### Requirement: Profile settings have General and Account tabs

The profile dialog SHALL list Account before General using the application's existing tab control and SHALL select Account on every opening. General SHALL contain language and campaign CRM preferences and Telegram integration. Account SHALL preserve avatar, contact and password editing. Switching tabs SHALL preserve unsaved account edits and an in-progress Telegram connection during the current dialog session.

#### Scenario: Opening settings
- **WHEN** a member opens profile settings
- **THEN** Account is the first and selected tab and General is second

#### Scenario: Switching to Account
- **WHEN** a member visits General and selects Account
- **THEN** the member can edit their existing profile and the Telegram integration is not shown on Account

#### Scenario: Connecting Telegram from General
- **WHEN** a member selects General and Telegram is available to them
- **THEN** they can connect or disconnect the bot and manage its notifications there

#### Scenario: Returning to a draft
- **WHEN** a member edits their name, visits General and returns to Account
- **THEN** their unsaved name remains in the form

#### Scenario: Returning to a pending connection
- **WHEN** a member requests a Telegram connection link, visits Account and returns to General
- **THEN** the pending Telegram link remains available

### Requirement: Members can choose Russian or English

The interface SHALL offer Russian and English and default to Russian. The language SHALL belong to the account: saving a new language in profile settings SHALL store it on the signed-in account and in the current browser, apply the corresponding interface dictionary, including navigation and profile settings, and set the document language. The dialog SHALL remain open and the language SHALL remain unchanged when the account refuses the save. Whenever a signed-in session is described with an account language that differs from the language the browser uses, the interface SHALL switch to the account's language. An account that has never stored a language SHALL take the language already chosen in that browser, if any. Pages shown before sign-in SHALL use the language last used in the browser. Unsupported saved values SHALL use Russian.

#### Scenario: Choosing English
- **WHEN** a member saves English as their language
- **THEN** the interface displays English and keeps English after reloading

#### Scenario: Signing in to the same account elsewhere
- **WHEN** a member saved English and another person signs in to the same account in a browser that used Russian
- **THEN** the interface displays English for that person

#### Scenario: A refused save
- **WHEN** a member saves English and the account cannot store it
- **THEN** the dialog remains open with an error and the interface stays in its current language

#### Scenario: An account without a language
- **WHEN** a member who chose English in this browser before languages were stored on accounts signs in
- **THEN** English is stored on the account and the interface remains in English

#### Scenario: Before sign-in
- **WHEN** a person opens the sign-in page in a browser last used in English
- **THEN** the sign-in page displays English

### Requirement: Successful saves close profile settings

Saving General or Account settings successfully SHALL close the profile dialog. Success notifications SHALL remain visible outside the closed dialog. Saving a changed language SHALL close the dialog before reloading the page. The dialog SHALL remain open while an account save is pending and when validation, storage or API errors prevent saving.

#### Scenario: Saving General
- **WHEN** a member saves General settings successfully
- **THEN** the dialog closes and the saved preferences are retained

#### Scenario: Saving Account
- **WHEN** the server confirms an Account save
- **THEN** the dialog closes and the success notification remains visible

#### Scenario: Changing the language
- **WHEN** a member saves a changed language
- **THEN** the dialog closes before the page reloads in the selected language

#### Scenario: A pending request
- **WHEN** an Account save has not yet finished
- **THEN** the dialog remains open until the request succeeds

#### Scenario: A refused save
- **WHEN** validation, browser storage or the API prevents saving
- **THEN** the dialog remains open with the error available to the member

### Requirement: Members can choose the color scheme in General

General SHALL offer Light and Dark themes and initially show the current browser preference. Saving General SHALL apply the selected theme throughout the application, retain it in the browser and close the dialog. The existing header theme button SHALL reflect changes made in settings. Closing without saving SHALL discard an unsaved theme selection.

#### Scenario: Saving a different theme
- **WHEN** a member selects Dark in General and saves
- **THEN** the dark theme is applied, the dialog closes and the header button offers the light theme

#### Scenario: Returning after a reload
- **WHEN** a member reloads after saving a theme and reopens General
- **THEN** the saved theme is applied and selected

#### Scenario: Cancelling a selection
- **WHEN** a member chooses another theme and closes settings without saving
- **THEN** the current theme remains and reopening shows the saved preference

### Requirement: General settings captions are not interactive

The language, theme, Telegram and campaign CRM captions in General SHALL be plain text. Clicking a caption SHALL NOT focus or activate a control or change a preference. Selects and switches SHALL retain accessible names and direct pointer and keyboard interaction.

#### Scenario: Clicking a caption
- **WHEN** a member clicks a General setting caption
- **THEN** the associated control does not open, toggle or receive focus and the preference remains unchanged

#### Scenario: Using a control
- **WHEN** a member operates a General select or switch directly
- **THEN** it remains accessible by its setting name and works as before

### Requirement: General holds no explanatory blocks or CRM switch

General SHALL NOT display the language reload or planned feature explanatory block, and SHALL NOT
hold a CRM by campaign switch, which is a setting of the project.

#### Scenario: Viewing General
- **WHEN** a member opens General
- **THEN** its preference controls appear without the language reload and planned feature explanations and without a CRM by campaign switch

### Requirement: Administrators see a Tariff tab in profile settings

For an organization `ADMIN` whose session carries a tariff, the profile dialog SHALL list a Tariff tab after Security. It SHALL show the plan name and price, who it is for, the end of the trial when there is one, the usage of each limited resource against its limit, and the note that the plan changes through the platform administrator. Other members SHALL NOT see the tab. The dialog SHALL still select Account on every opening.

#### Scenario: Opening the tab
- **WHEN** an administrator opens profile settings and selects Tariff
- **THEN** the plan, the trial end and the usage bars are shown

#### Scenario: A member who is not an administrator
- **WHEN** a manager opens profile settings
- **THEN** the tabs are Account, General and Security only
