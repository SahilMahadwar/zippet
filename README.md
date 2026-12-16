# Zippet

**One searchable library for everything you save online.**

Zippet saves posts, threads, videos, repos and articles from Reddit, LinkedIn, X, YouTube, GitHub, Substack and the open web into a single library. It summarizes and tags each save, groups related saves into collections, and finds them again by meaning, so you can search for "that article about better sleep habits" instead of guessing at a title. You can also ask questions of your whole library, export it anywhere, and query it from Claude, Cursor or Windsurf over MCP.

Website: [getzippet.com](https://getzippet.com)

> **Status:** pre-launch and in active development. The product was called Moss before the rebrand, so package names, the app title and some infrastructure names in this repo still say `moss`.

## Features

**Capture**
- Browser extension (Chrome and Firefox) with a content script and a side panel, so you can save without leaving the page
- Canonical URL normalization, so the same link saved twice is caught as a duplicate
- Source detection for Reddit, LinkedIn, X, YouTube, GitHub, Substack and general web pages

**Understand**
- Background enrichment that writes an AI summary, suggests topic tags and places each save in smart collections
- A cron job that catches up on saves whose enrichment never ran, with a per-user daily limit
- Article text stored and split into chunks for search and retrieval

**Organize**
- Inbox, archived and favorite statuses, a to-read queue and a first-run setup flow
- Folders, custom tags and collections, with bulk selection for tagging, moving, archiving and deleting
- Filters by date, tag, collection and folder, with grouping
- A detail panel for each save with its summary, tags and details, and a "For You" feed

**Find and ask**
- Semantic search: content is embedded with Workers AI (`bge-small-en-v1.5`) and stored in Cloudflare Vectorize
- "Ask your library": a chat agent that can search, read and reorganize your saves in plain English

**Take it with you**
- Export a whole library or a selection in seven formats: Notion, Obsidian, Readwise, Markdown, CSV, JSON and HTML. Export files are stored in R2 and cleaned up automatically when they expire.
- An MCP server with personal access tokens. MCP clients can search saves, read a save's content, list tags and collections, add or remove tags, add saves to a collection, change a save's status, star saves and export the library.
- Account deletion that removes a user's database rows and stored files

## Architecture

A pnpm + Turborepo monorepo, TypeScript throughout.

| Path | What it is | Built with |
| --- | --- | --- |
| `apps/web` | The library app: login and dashboard, as a client-side SPA | Vite, React, TanStack Router, Query and Form, Tailwind CSS, shadcn/ui, oRPC client, Better Auth |
| `apps/server` | The API, deployed as a Cloudflare Worker. It also serves the built web app as static assets. | Hono, oRPC (with an OpenAPI reference at `/api/api-reference`), Drizzle ORM on Cloudflare D1, R2, Workers AI, Vectorize, Better Auth, cron triggers |
| `apps/mastra` | AI agents and workflows: the "Ask your library" agent and the enrichment workflow | Mastra, models through OpenRouter, LibSQL / Turso for agent memory |
| `apps/ext` | The browser extension | WXT, React, oRPC client |
| `apps/site` | The marketing site at getzippet.com, including the guides | Astro, Keystatic, Tailwind CSS, Cloudflare |
| `packages/adapters` | One definition per source (URL patterns, canonical form, data shape), shared by every app | TypeScript, Zod |
| `planning/` | Product, growth and SEO notes, with a dated log of decisions | Markdown |

**How the pieces talk to each other**

```
Browser extension ──┐
                    ├──> Cloudflare Worker (Hono + oRPC) ──> D1 (saves, tags, folders, collections, auth)
Web app (SPA) ──────┘          │                        ──> R2 (export files)
                               │                        ──> Workers AI + Vectorize (embeddings, semantic search)
MCP clients ──(personal token)─┤
                               └──(short-lived signed JWT)──> Mastra (agents, enrichment workflow) ──> OpenRouter
```

The Worker signs a short-lived HS256 token with a shared secret for every call to Mastra, and Mastra verifies it, so the agent service is never open to the public. A cron trigger runs every five minutes to drain the enrichment backlog, embed saves that have no embeddings yet and delete expired export files.

## Getting started

### Prerequisites

- Node.js 22.13 or later and pnpm 10 (the repo pins `pnpm@10.17.1`)
- A Cloudflare account with Wrangler logged in (D1, R2, Workers AI and Vectorize)
- An OpenRouter API key for the agents
- Google OAuth credentials for sign-in

### Set up

```bash
pnpm install

# Create local env files from the templates and fill them in.
# The Worker reads its local secrets from .dev.vars, not .env.
cp apps/server/.env.example apps/server/.dev.vars
cp apps/mastra/.env.example apps/mastra/.env
cp apps/web/.env.example apps/web/.env
cp apps/ext/.env.example apps/ext/.env.development

# Create the local database
pnpm db:migrate:local

# Run the server, web app, Mastra and the extension together
pnpm dev
```

To load sample data, sign up at http://localhost:3001 first (the seed attaches saves to an existing user), then run `pnpm db:seed`. It creates a 5,000-save library; pass `-- --count 500`, `-- --user you@example.com` or `-- --reset` to change that.

`MASTRA_PROXY_SECRET` must be identical in `apps/server` and `apps/mastra`. Generate it with `openssl rand -hex 32`. Mastra Studio runs on port 4111 and is locked unless `MASTRA_STUDIO_TOKEN` is set. Without `TURSO_DATABASE_URL`, Mastra keeps agent memory in a local file.

Enrichment of the backlog is off by default (`ENRICHMENT_SWEEP_ENABLED`), because turning it on would also process every seeded sample save. `ENRICHMENT_BATCH_SIZE` (default 5) and `ENRICHMENT_DAILY_LIMIT` (default 200 per user) control how much it does. `wrangler dev` does not fire cron triggers on its own.

## Scripts

Run these from the repo root.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Runs the server, web app, Mastra and extension together |
| `pnpm dev:web`, `pnpm dev:server`, `pnpm dev:mastra`, `pnpm dev:ext` | Runs one app on its own |
| `pnpm build` | Builds everything except Mastra |
| `pnpm build:mastra` | Builds the Mastra app |
| `pnpm check-types` | Type-checks every app |
| `pnpm db:generate` | Generates Drizzle migrations from the schema |
| `pnpm db:migrate:local` / `db:migrate:remote` / `db:migrate:production` | Applies migrations to the local, remote dev or production D1 database |
| `pnpm db:seed` | Seeds a large sample library |
| `pnpm db:embed` | Builds embeddings for saves that don't have them yet |
| `pnpm db:studio` | Opens Drizzle Studio |
| `pnpm deploy` / `pnpm deploy:production` | Builds the web app and deploys the Worker |
| `pnpm cf-typegen` | Regenerates Cloudflare binding types |

The extension also has `build:firefox`, `zip` and `zip:firefox` scripts in `apps/ext` for packaging store builds.

## Roadmap

- Launch the extension on the Chrome Web Store
- Import of existing Reddit saves, LinkedIn saves and browser bookmarks
- Android share-sheet capture
- Finish renaming `moss` to `zippet` across packages and infrastructure

## Working with AI coding agents

The repo is set up for AI-assisted development. `apps/mastra`, `apps/web` and `apps/site` include `AGENTS.md` (and `CLAUDE.md` for the site) with the rules each app expects an agent to follow, and `planning/README.md` gives an agent the current product context before it starts work.

## License

Zippet is licensed under the [GNU Affero General Public License v3.0](LICENSE). If you run a modified version as a network service, the AGPL requires you to offer its source code to that service's users.
