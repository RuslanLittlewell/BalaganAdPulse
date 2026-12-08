## Why

A member who does not know how to do something in AdPulse today asks a colleague or the support chat. The assistant from `ai-assistant-core` can already read data, but it knows nothing about the service itself. A help base of written instructions, searched by meaning, lets the assistant walk a member through any task, step by step, with pictures, and say plainly when no instruction exists.

This change builds on `ai-assistant-core`. Archive that change first.

## What Changes

- Add a help base: instruction articles written as Markdown files in the repository, in Russian and English, each split into steps that can carry screenshots.
- Add retrieval over the base. A command indexes the articles into PostgreSQL with the `pgvector` extension, and a new assistant tool `search_help` finds the passages closest in meaning to a question.
- Let the assistant answer how-to questions from the passages it finds, name the article it used, and show the screenshots of the steps. When no passage fits, it says so and does not invent steps.
- Send the page the member is on with each message, so "how do I add one here" means something.
- Serve help images to signed-in members from the object storage the API already uses.
- Write the first set of articles for the main tasks of the service.
- **BREAKING** for local and production setups: the database image changes from `postgres:16` to a PostgreSQL 16 image with `pgvector`, and one migration creates the extension.

Out of scope: generating screenshots automatically (the next change, `ai-assistant-screenshots`), actions on the member's behalf, and help for the `PARTNER` role, which has no assistant.

## Capabilities

### New Capabilities

- `assistant-help`: the help base, its indexing, the search tool, how answers use it, page context and help images.

### Modified Capabilities

None.

## Impact

- `apps/api`: new module `help` for articles, chunks, embeddings and the index command, a new tool in the assistant module, a new route for help images, a new Prisma migration, an `Embedder` port with one adapter, new config keys (`VOYAGE_API_KEY`, `HELP_EMBEDDING_MODEL`).
- `docker-compose.yml` and the production compose file: a different database image. Existing data survives, because the new image is a PostgreSQL 16 build with the extra extension.
- `docs/help/`: the articles and their images.
- `apps/web`: the message request carries the current page, and the panel shows images that come from the assistant's help path.
- Privacy: the text of a member's question goes to the embedding provider as well as to the model provider. Article text goes to it at indexing time.
- Cost: one embedding call per help question, and one per article chunk when the base is indexed.
