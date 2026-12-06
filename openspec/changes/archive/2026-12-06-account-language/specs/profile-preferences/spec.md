## MODIFIED Requirements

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
