## 1. Database and configuration

- [ ] 1.1 Change the database image to `pgvector/pgvector:pg16` in `docker-compose.yml` and the production compose file, and confirm locally that the existing data is intact after `docker compose up -d db`
- [ ] 1.2 Add `apps/api/prisma/models/help.prisma` with `HelpPassage`, add the migration with `CREATE EXTENSION IF NOT EXISTS vector`, the `vector(1024)` column, the HNSW index and the unique index, and confirm it applies on a copy of the development database
- [ ] 1.3 Add `VOYAGE_API_KEY`, `HELP_EMBEDDING_MODEL` and `HELP_MIN_SIMILARITY` to `shared/infrastructure/config.ts` (the help section is `null` without the key) and to both `.env.example` files
- [ ] 1.4 Write tests for the config parsing and a repository test that stores and searches a vector in the test database, and run `npm test` and `npm run test:web` until both pass

## 2. Articles and indexing

- [ ] 2.1 Create the `help` module in `apps/api` with the article parser: header, steps, image references, and the failures the spec names
- [ ] 2.2 Define the `Embedder` port and the Voyage adapter with batching, a timeout and the `document` and `query` kinds
- [ ] 2.3 Implement the indexing use case: passages by step, content hash, embed only new or changed passages, remove stale passages, upload images to storage, and print the added, kept and removed counts
- [ ] 2.4 Add the `help:index` script to `apps/api/package.json` and a refusal when the key is missing
- [ ] 2.5 Write tests with a fake embedder: a valid article, a missing translation, a missing image, a duplicate id, a first run, a run with no change, one edited step, a deleted article, and the missing-key refusal. Run `npm test` and `npm run test:web` until both pass

## 3. Search tool and answers

- [ ] 3.1 Implement the search query in the help repository: language filter, cosine order, limit 5, threshold, page bonus and the language fallback
- [ ] 3.2 Register `search_help` in the assistant tool registry when the help section of the config exists, with the Zod input and the result shape from the spec
- [ ] 3.3 Extend the system prompt with the help rules (answer from passages, one article at a time, name the article, no invented steps, support chat when nothing matches, image path rule) and the line for the case when help is off
- [ ] 3.4 Accept the optional `page` field on the message route, validate it against the page key list, and pass it to the prompt and the search
- [ ] 3.5 Write tests with the fake embedder and the scripted model: matching, different phrasing through fixed vectors, nothing close, English interface, language fallback, page bonus ordering, unknown page key, the tool missing without a key, and the prompt keeping each rule. Run `npm test` and `npm run test:web` until both pass

## 4. Help images

- [ ] 4.1 Implement `GET /api/assistant/help/images/:name`, looking the name up in the passage table, streaming from storage with the cache header, and answering 401 and 404 as the spec says
- [ ] 4.2 Mount the route, add its OpenAPI entry and write Supertest tests: a signed-in manager, no session, an unknown name, a name that exists in storage but not in the base. Run `npm test` and `npm run test:web` until both pass

## 5. Web

- [ ] 5.1 Add `features/assistant/model/page-keys.ts` mapping routes to keys, and send the key with each message
- [ ] 5.2 Add the Markdown subset renderer to the assistant panel with the image path rule
- [ ] 5.3 Add the copy this needs to `ru.ts` and `en.ts`
- [ ] 5.4 Write tests for the route-to-key table and for the Markdown parser, including lists, bold, a help image, a foreign image address and an attempt to inject HTML. Write no component test. Run `npm test` and `npm run test:web` until both pass

## 6. Articles and checks

- [ ] 6.1 Write the fourteen articles of the spec in Russian and English under `docs/help`, with screenshots taken by hand until the next change automates them
- [ ] 6.2 Run `npm run help:index`, then ask the assistant, in both languages and in different phrasings, one question per article, a question with no article, and a question on a page with a page key. Record each answer, and tune `HELP_MIN_SIMILARITY` from the results
- [ ] 6.3 Document the setup, the index command and the article format in the README and CONTRIBUTING
- [ ] 6.4 Run `openspec validate ai-assistant-help --strict`, then `npm test` and `npm run test:web` once more
