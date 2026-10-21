# Planning

Working notes for growth, research and plans. Read this first to get up to speed, and keep it current.

## Layout

- `README.md` — this file: current context, what's true right now
- `decisions.md` — dated log of decisions and why
- `seo/plan.md` — the SEO plan (living doc)
- `seo/research.md` — raw findings: audits, keywords, competitors, SERPs
- `seo/data/` — keyword, competitor and SERP data as CSV

Add new topics as their own folders (e.g. `launch/`, `pricing/`).

## Current context (updated 2026-10-20)

**Brand:** Moss has been rebranded to **Zippet** — https://getzippet.com. The codebase, package names and app title (`apps/web/index.html`) still say "Moss".

**Product:** a cross-platform save-later library. A browser extension saves posts, threads, videos, repos and articles from Reddit, LinkedIn, X, YouTube, GitHub and the open web into one library with AI summaries, auto-tags, smart collections, semantic search, an "Ask your library" agent, export (Notion, Obsidian, Readwise, Markdown, CSV, JSON, HTML) and MCP access (Claude, Cursor, Windsurf). Android share-sheet capture is deferred.

**Audience:** developers, designers, researchers, investors, students / job-seekers.

**Competitors:** closest are **ContextBolt** (X + Reddit + LinkedIn + web, MCP, $6/mo, heavy SEO) and **Dewey** (social bookmarks across many platforms, 30k+ users) — see `seo/research.md`. Product docs list Readdit Later (Reddit-only utility) and Miles (multi-source, playful, weak retrieval). Neither ContextBolt nor Dewey covers YouTube or GitHub. Wider field: Raindrop.io, mymind, Readwise Reader, Matter, Instapaper, Dewey (X/LinkedIn bookmarks), plus the gap left by Pocket (shut down 2025) and Omnivore (shut down 2024).

**Repo:**
- `apps/web` — client-only Vite + React SPA (login + dashboard). Not crawlable; no marketing pages live here.
- `apps/server` — Cloudflare Worker API
- `apps/ext` — WXT browser extension
- `apps/mastra` — AI agents

**Marketing site:** getzippet.com is a separate, server-rendered landing page (not in this repo — location TBD). State as of 2026-10-20: single page, indexable, title "Zippet - one searchable library for everything you save"; CTAs go to `/coming-soon`; no pricing, blog or docs; footer About / Changelog / Blog / Security are `#` placeholders; `/privacy` and `/terms` exist. Served via Cloudflare; `http://` is not redirected to `https://`.

**Stage (2026-10-20):** extension and platform still in build. Homepage is indexed; Search Console is connected through OpenSEO (project id `e3e5708f-81fa-48ad-a4fa-b4975c3ec352`). Baseline: ~200 impressions / 3 months, all for "zippet" at position ~4, where an Australian dog-product brand ranks #1. SEO plan: `seo/plan.md`.

**Research tools available:** OpenSEO first, always (Search Console, audits, keyword research, SERPs, rank tracking — research uses credits); its data is treated as the more reliable source. Apify (`memo23/keyword-metrics`, `apify/google-search-scraper`) only when OpenSEO doesn't have the data. The 2026-10-20 keyword numbers came from Apify, so re-check them in OpenSEO before using them for a page. Claude in Chrome is also available. The per-page workflow is in `seo/plan.md` → "How we work".

**Roadmap tracker:** "Zippet SEO Roadmap" on claude.ai (https://claude.ai/artifact/HxF9ty7rrYwW593yyub317). This is where task status lives: every fix, guide and launch task by phase, with To do / In progress / Done that saves for everyone. Update it as pages ship.

**Dashboard:** "Zippet SEO plan" on claude.ai — live Search Console numbers and demand by topic. Its roadmap table is a fixed snapshot; use the tracker above for status.

**Next up:** Phase 0 fixes on the homepage, then the first guide ("How to export Chrome bookmarks"). Blocked on knowing where the homepage code lives.

## Open questions

- Where does the landing page code live, and what's it built with?
- Launch date / when do CTAs stop pointing at `/coming-soon`?
- Is the Chrome Web Store listing live yet?
