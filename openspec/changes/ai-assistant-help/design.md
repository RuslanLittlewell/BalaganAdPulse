## Context

See proposal.md for the motivation and the spec for the behavior. This change plugs into the assistant module from `ai-assistant-core`: the tool list is built per request from a registry, the system prompt is a constant, and the message endpoint streams events.

Facts about the current setup:

- The database image is the plain `postgres:16` in `docker-compose.yml`. It has no `pgvector`.
- Object storage (S3-compatible, MinIO locally) already serves avatars and lead files through `shared/infrastructure/storage.ts`.
- The web app keeps interface copy in `ru.ts` and `en.ts` and knows its routes, so it can name the current page.
- There is no Markdown rendering for assistant answers yet. `ai-assistant-core` renders plain text with line breaks.

## Goals / Non-Goals

**Goals:**

- Answers about the service come from written instructions that a person can read, edit and review in a pull request.
- Indexing is cheap to repeat, so editing an article costs one command.
- The embedding provider can change without touching the search or the assistant.

**Non-Goals:**

- Searching anything but the help base. Leads, tasks and reports stay out of the vector store.
- A hybrid keyword and vector search. The base is small, and vector search alone is enough to start.
- An editor for articles inside the app.
- Taking screenshots automatically (see `ai-assistant-screenshots`).

## Decisions

### `pgvector` in the existing PostgreSQL

The base holds a few hundred passages. A second database for vectors adds a service to run and back up, and `pgvector` gives exact cosine search at this size with a plain SQL query. The images become `pgvector/pgvector:pg16` in both compose files. It is the PostgreSQL 16 server with the extension added, so the data directory is compatible and the volume `adpulse_pgdata` stays. Alternatives: a hosted vector store (new service, new place for data), or a flat file of vectors loaded into memory (no SQL filters, a reload on every deploy).

### Articles are files in `docs/help`

Layout: `docs/help/<id>.<lang>.md`, with images in `docs/help/images/<id>/`. A header carries `id`, `lang`, `title` and `pages` (the keys the web app sends). The body uses `## Step N: ...` headings, and a line `![alt](images/<id>/<file>.png)` under a step names its image. Files in git give review, history and translation checks for free. Alternative: articles in the database with an admin editor. That needs an editor UI and a migration path, and it hides content from review.

### Passages are steps

The splitter cuts an article at its `##` headings, so one passage is one step with its images. A step is short enough that its meaning stays in one vector, and an answer can cite the step number. The article title and the step heading go in front of the passage text before embedding, so a bare "Click Save" still carries its context. A hash of that text decides whether a passage changed.

### Embeddings sit behind an `Embedder` port

The port has one method, `embed(texts, kind)`, where `kind` is `document` or `query`. The first adapter calls Voyage AI with the model named in `HELP_EMBEDDING_MODEL` (default `voyage-3.5`), keyed by `VOYAGE_API_KEY`. Anthropic has no embedding model of its own and recommends Voyage, so this adds one provider rather than an unrelated one. The vector size is stored with each row and the table column is created for that size, so a change of model means a re-index and a migration, which the migration plan covers. Alternative: an OpenAI embedding model. It works the same behind the port, and the choice can change by writing one adapter.

### Tables

`help_passage`: `id`, `article_id`, `lang`, `step`, `title`, `text`, `images` (text array of image names), `pages` (text array), `content_hash`, `embedding vector(1024)`, `created_at`. An HNSW index on `embedding` using cosine distance, and a unique index on `(article_id, lang, step)`. The migration runs `CREATE EXTENSION IF NOT EXISTS vector`.

### Search

`search_help` embeds the question as a `query`, then runs one SQL query: filter by `lang`, order by cosine distance, limit 5, and drop rows under the similarity threshold (`HELP_MIN_SIMILARITY`, default 0.55, to be tuned in task 6 against real questions). When the page key matches a passage's `pages`, the passage's score gets a small bonus, so articles for the current page win ties. If the member's language returns nothing, the same query runs once more for the other language. The threshold and the bonus are named constants.

### Images

The index command uploads each image to the object storage under `help/<article>/<file>` with a content-hash name, and the passage stores the names. `GET /api/assistant/help/images/:name` reads the object and streams it with `Cache-Control: private, max-age=86400`. The name is looked up in the passage table first, so the route cannot read any other object. The model receives image names only inside the tool result, and the system prompt tells it to write them as Markdown images pointing at `/api/assistant/help/images/<name>`. Alternative: public URLs on the storage. Help screenshots show the app's real layout, and serving them behind the session keeps them from being crawled.

### The panel renders a small Markdown subset

Answers with steps and images need lists, bold text and images. The panel renders a fixed subset (paragraphs, ordered and bulleted lists, bold, inline code, and images from the help path) with a small parser that builds React nodes and never injects HTML. Any image whose address does not start with `/api/assistant/help/images/` renders its alt text only. This is also where the foreign-address rule in the spec is enforced, so a model that writes an arbitrary URL cannot make the browser load it.

### Page context

The web app maps its route to a page key (`leads-board`, `project-integrations`, `reports`, and so on) in one table in `features/assistant/model/page-keys.ts`. The message body gains an optional `page` string, validated against the same list on the API, and unknown values are dropped. The key goes to the model in a line of the user turn, and the search uses it for the bonus.

### Optional by configuration

With no `VOYAGE_API_KEY` the `search_help` tool is left out of the registry, and the prompt gets a line saying help is unavailable. The index command checks the setting first and exits before reading any file.

## Risks / Trade-offs

- [An article goes stale after a redesign] → The next change generates screenshots from the running app, and the index command prints the age of each article's images so stale ones stand out.
- [The model blends steps from two articles] → The tool returns the article id with every passage, and the prompt tells the model to follow one article at a time.
- [The threshold is wrong and good passages are dropped or bad ones pass] → The default is a starting value, task 6 tunes it with real questions in both languages, and it is one constant.
- [A provider outage breaks help but not data questions] → An embedding failure returns a tool error, and the assistant says help is unavailable right now.
- [The database image swap fails on production] → The migration plan has a rollback and a dry run on a copy.
- [Markdown parser mistakes] → The parser builds nodes and never HTML, and the rule for images is tested.

## Migration Plan

The migration creates the extension and one table, and changes no existing table, so data is untouched.

1. Change the image in `docker-compose.yml` locally to `pgvector/pgvector:pg16`, run `docker compose up -d db`, and confirm the existing data is still there.
2. On production (`/opt/adpulse`), check `df -h` first. Take a `pg_dump`, change the image tag in the compose file, run `docker compose pull db && docker compose up -d db`, and check that the API reconnects. The data directory carries over because both images are PostgreSQL 16 on the same Debian base. If the server does not start, put the old tag back and restore from the dump.
3. Deploy the API with the migration. Without `VOYAGE_API_KEY` the feature stays off.
4. Set `VOYAGE_API_KEY`, run the index command inside the API container, and run the manual check from task 6.

Rollback: unset `VOYAGE_API_KEY` to turn help off. The extension and table can stay.

## Open Questions

- The exact embedding model name may change when the provider offers a newer one. It is a setting, so the answer does not alter the tasks.
