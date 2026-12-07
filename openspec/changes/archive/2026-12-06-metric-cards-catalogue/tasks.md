## 1. Database and API

- [x] 1.1 Add the new tile keys (Reach, Frequency, CPM, CTR, CPL, CR) to the summary tile enum with a migration, and to the API's tile list
- [x] 1.2 Mark a custom column as the successful one, let the member choose the column Q leads start from, and expose both on the board
- [x] 1.3 Return Q leads, clients and sales per project and campaign for a period from the CRM, and cover them in the API tests

## 2. Cards in the web

- [x] 2.1 Define the nineteen cards with their section, direction and data basis with their section, direction and data basis in one list
- [x] 2.2 Fetch the figures for the compared period and compute each card's change, colour and hint
- [x] 2.3 Draw the card with its value, arrow, percent and earlier value

## 3. The dialog

- [x] 3.1 Group the cards in the dialog into the five sections with their titles and notes, with KPI in its own section
- [x] 3.2 Add Russian and English copy

## 4. Close

- [x] 4.1 Run the API and web tests and the type-checks until green; `openspec validate metric-cards-catalogue --strict`
