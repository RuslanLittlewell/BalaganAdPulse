## 1. Link leads to the ad their tags name

- [x] 1.1 Add an infrastructure function that links a project's website and imported leads without an ad to the single project ad whose external ID appears as a digit run in their UTM tags, setting the campaign when the lead has none and only matching ads of the lead's campaign otherwise
- [x] 1.2 Call it from `linkAttribution` after advertising imports, from website and quiz intake after the lead is created, and from the table import after the rows are written
- [x] 1.3 Cover the ID in each tag, an ad imported later with the board announced, an ad of another campaign, two ads named, an ad of another project, a lead already linked, a quiz lead and a table import in the API tests
- [x] 1.4 Also name an ad by its ad set's ID together with the ad's name in a tag, or the set's only ad
- [x] 1.5 Cover the ad set ID with the ad name, a set with a single ad, a set with several ads and no matching name, and a name that differs in case and spaces in the API tests

## 2. Show the creative from the lead

- [x] 2.1 Name the linked ad in the website and import source section and offer the creative preview there, as the Meta source section does
- [x] 2.2 Cover the ad name and preview for a linked website lead and their absence for an unlinked one in the web tests

## 3. Close

- [x] 3.1 Run `npm test`, the web tests and the type-checks until green; `openspec validate lead-ad-from-tags --strict`
