## Purpose

The assistant helps members use AdPulse by answering how-to questions from a base of written instructions. This capability covers the articles, their indexing, the search the assistant runs, how it uses the result, the page context and the help images.

## ADDED Requirements

### Requirement: Articles are Markdown files with steps and images

Each help article SHALL be a Markdown file in the repository with a header naming its id, language, title and the pages of the app it concerns. The body SHALL be split into numbered steps, and a step MAY name one or more images. An article SHALL exist in Russian and in English under the same id. An article with a missing language, a duplicate id or an image that does not exist SHALL fail indexing with a message that names the file.

#### Scenario: A valid article
- **WHEN** the file `connect-meta` exists in Russian and in English, each with steps and existing images
- **THEN** indexing accepts both

#### Scenario: A missing translation
- **WHEN** an article exists only in Russian
- **THEN** indexing fails and names the article and the missing language

#### Scenario: A missing image
- **WHEN** a step names an image file that does not exist
- **THEN** indexing fails and names the article and the step

### Requirement: Indexing is repeatable and changes only what changed

A command SHALL read every article, split each into passages at its steps and headings, ask the embedding provider for a vector of each new or changed passage, and store the passages with their vectors. Running it again with no change SHALL call the provider for nothing. A passage whose article was removed or rewritten SHALL be removed from the base. The command SHALL print how many passages it added, kept and removed.

#### Scenario: A first run
- **WHEN** the command runs on an empty base with 12 articles in two languages
- **THEN** every passage is embedded and stored, and the printed counts show all as added

#### Scenario: A run with no change
- **WHEN** the command runs again and no article changed
- **THEN** the provider is not called and the counts show all as kept

#### Scenario: One article is edited
- **WHEN** one step of one article changes
- **THEN** only that article's changed passages are embedded again

#### Scenario: An article is deleted
- **WHEN** an article file is removed and the command runs
- **THEN** its passages no longer appear in search results

### Requirement: The assistant searches the help base by meaning

The assistant SHALL have a tool `search_help` that takes a question in natural language and returns up to 5 passages ordered by closeness in meaning. Each result SHALL hold the article id and title, the step number, the passage text and the images of the step. The search SHALL cover the language of the member's interface, and SHALL fall back to the other language only when the member's language has no passage above the threshold. A passage below the similarity threshold SHALL NOT be returned. The tool SHALL be offered to every role that may use the assistant.

#### Scenario: A question with a matching article
- **WHEN** a member asks "how do I connect Meta ads to a project"
- **THEN** the tool returns passages of the Meta connection article, closest first

#### Scenario: Asking in another phrasing
- **WHEN** a member asks the same thing in different words
- **THEN** the same article's passages are returned

#### Scenario: Nothing close enough
- **WHEN** a member asks how to bake bread
- **THEN** the tool returns no passage

#### Scenario: The interface is in English
- **WHEN** the member's language is English and the article exists in both
- **THEN** the English passages are returned

### Requirement: Answers rest on the passages found

For a how-to question the assistant SHALL answer from the passages `search_help` returned, give the steps in order, and name the article. It SHALL NOT add steps that no passage contains. When the tool returns no passage, the assistant SHALL say that it has no instruction for that, SHALL NOT guess the steps, and SHALL suggest the support chat.

#### Scenario: An answer from an article
- **WHEN** the tool returns the steps of the report PDF article
- **THEN** the assistant lists those steps in order and names the article

#### Scenario: No instruction exists
- **WHEN** the tool returns nothing for a question
- **THEN** the assistant says it has no instruction for that and points to the support chat, without listing steps

### Requirement: Steps show their screenshots

When a passage carries images, the assistant SHALL show them in the answer next to their step. The panel SHALL render an image only when it comes from the assistant's help image path, and SHALL NOT load any other address.

#### Scenario: A step with a picture
- **WHEN** the answer includes a step that has an image
- **THEN** the panel shows the picture under that step

#### Scenario: A foreign image address
- **WHEN** the model writes an image from an outside address into its answer
- **THEN** the panel does not load it and shows the alternative text instead

### Requirement: Help images are served to signed-in members only

`GET /api/assistant/help/images/:name` SHALL return the image to a signed-in member whose role may use the assistant, and answer 404 for a name that is not a help image. It SHALL answer 401 with no session. The response SHALL be cacheable by the member's browser.

#### Scenario: A signed-in member
- **WHEN** a manager requests a help image that exists
- **THEN** the API returns the image with a content type of `image/png`

#### Scenario: No session
- **WHEN** a request has no session
- **THEN** the API answers 401

#### Scenario: An unknown name
- **WHEN** a request names an image that is not in the help base
- **THEN** the API answers 404

### Requirement: The current page gives the question its context

A message request MAY carry the key of the page the member is on. The assistant SHALL receive that key with the question, SHALL use it to read "here" and "this page", and SHALL prefer articles that name that page when several match. A page key the API does not know SHALL be ignored.

#### Scenario: A question about this page
- **WHEN** a member on the leads board asks "how do I add one here"
- **THEN** the assistant searches with the page in mind and answers with the steps for adding a lead

#### Scenario: An unknown page key
- **WHEN** the request carries a key that matches no page
- **THEN** the message is handled as if no page was sent

### Requirement: The first articles cover the main tasks

The base SHALL ship with an article, in both languages with screenshots, for each of these tasks: connecting Meta ads to a project, connecting Google Ads to a project, creating a project, setting a project's KPI, reading the campaign table and its columns, creating a monthly report, downloading a report as PDF, adding a lead by hand, connecting a website form to the CRM, tagging a form with UTM, creating a task, inviting a member, granting a member access to a project, and sharing a project by link.

#### Scenario: Coverage
- **WHEN** the indexing command finishes
- **THEN** each of the listed tasks has an article in Russian and in English

### Requirement: The embedding provider is replaceable and optional

Embeddings SHALL come from a provider named in configuration. When no provider key is set, the assistant SHALL work without `search_help`, SHALL tell a member who asks a how-to question that help is not available, and the indexing command SHALL refuse to run with a message that names the missing setting.

#### Scenario: No provider key
- **WHEN** the API starts with no embedding key
- **THEN** the assistant answers data questions as before and has no `search_help` tool

#### Scenario: Indexing with no key
- **WHEN** the indexing command runs with no embedding key
- **THEN** it exits with an error naming the missing setting and changes nothing
