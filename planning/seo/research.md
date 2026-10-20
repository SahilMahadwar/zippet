# SEO research

Raw findings. Date every entry. Mark anything unverified as **(unverified)**.

## 2026-10-20 — Google data (Apify + OpenSEO / Search Console)

Raw files in `data/`:
- `keyword-ideas.csv` — 1,521 related keywords (US, volume ≥ 30) expanded from 20 seeds. Noisy: includes video downloaders, playlist converters etc.
- `competitor-getdewey.csv`, `competitor-contextbolt.csv` — top 300 keywords each domain ranks for, with position, URL and estimated traffic
- `serp-top10.csv` — Google US top 10 for 12 priority queries

Volumes are Google Ads US monthly averages, which group close variants together. Difficulty (KD 0–100) comes from DataForSEO via Apify. Competitor traffic numbers are estimates, not their analytics.

**Search Console (Jul 17 – Oct 17):** 1 click, ~200 impressions in total. The only real query is "zippet" (184 impressions, position 4.2). Indexed: `/`, `/privacy`, `/terms`. `/coming-soon` is noindex. `http://` versions also get impressions because http isn't redirected.

**Brand SERP (Google US):** "zippet" → #1 zippet.com.au (Australian dog zip-line brand, with sitelinks), then an AMD Touring product page, a Facebook group thread, zippetshop.com (pet supplements). "zippet app" → zipper apps. "zippet bookmarks" → zipper-shaped bookmarks. We need brand signals (consistent profiles, `sameAs`, launch coverage) to own our name.

**Site audit (OpenSEO, 4 pages):** clean. Only notes: homepage meta description 162 chars, `/terms` meta description 41 chars, `/coming-soon` noindex (intended). JSON-LD for `SoftwareApplication` and FAQ is already on the homepage.

**Key findings:**
- Product-intent keywords are tiny: export/search/organize saved posts on any platform get 0–50/mo; all GitHub-stars variants have no measurable volume.
- Help-intent keywords are large and easy: e.g. "export chrome bookmarks" 14,800 (KD 8), "can people see your bookmarks on x" 1,900, "youtube saved videos" 1,600 (KD 0), "reddit saved posts" 1,000 (KD 0), "linkedin saved posts" 720 (KD 3).
- Dewey's biggest pages: Reddit saved posts guide, homepage ("twitter bookmarks"), Chrome export guide, Instagram/TikTok saved guides. ContextBolt's: "how to find bookmarks on X", "Chrome bookmarks disappeared", "are Twitter bookmarks private".
- Every one of the 12 SERPs had a Google AI Overview. Reddit threads take 3–7 of the top 10 for the Reddit / LinkedIn / YouTube saved queries; YouTube videos take several spots for how-tos.
- Interest in "pocket alternative" fell ~76% year over year; "ai bookmark manager" rose ~250% but from only 50/mo.

## 2026-10-20 — Landing page snapshot (getzippet.com)

- Title: "Zippet - one searchable library for everything you save"
- H1: "You don't need to save less. You need to find it again."
- Meta description, OG and Twitter tags present; robots allows indexing
- Content is in the HTML (server-rendered / static) — good
- Sections: How it works, Features, Ask your library, FAQ
- "Add to Chrome" and "Login" both link to `/coming-soon`
- Footer About, Changelog, Blog, Security are `#` placeholders
- FAQ answers not visible in fetched text — may be JS-only (check)
- No pricing, docs, blog, comparison or integration pages

## 2026-10-20 — SERP & competitor scan (public search, no tools)

**Indexing — corrected later the same day:** the web search tool used here showed nothing for "getzippet", but Search Console confirms the homepage **is** indexed. The brand name **does** have a conflict on Google: see the Google data entry below.

**Closest competitors (not in the original product docs):**

- **ContextBolt** (contextbolt.com) — Chrome extension that saves pages plus X, Reddit and LinkedIn saves into one library, with auto-tags, search and MCP. Free up to 150 bookmarks, Pro $6/mo. Almost the same pitch as ours. Runs a heavy SEO content machine:
  - per-platform guides (search Reddit saves, LinkedIn saved posts search, export LinkedIn saved posts)
  - "best X tools" listicles (Reddit saved post tools, LinkedIn saved posts tools)
  - alternatives (Pocket, Raindrop) + a Pocket migration guide
  - vs pages (vs Dewey, vs Readwise, vs Diigo, vs Raindrop/Readwise)
  - MCP posts (bookmarks MCP for Claude Code, Instapaper MCP)
  - pricing pages (Raindrop pricing, bookmark manager pricing), glossary
  - Shows up in the Pocket, LinkedIn and Reddit SERPs we checked.
- **Dewey** (getdewey.co) — social bookmarks manager (X, LinkedIn, Bluesky, Reddit, Threads, TikTok, Instagram, Substack…), claims 30k+ users, Notion sync, AI assistant. Has per-platform product pages and a large blog of platform how-tos; quality looks low and partly auto-generated (leftover placeholders, mismatched table of contents), and posts barely mention the product.

**SERP notes by topic:**

- *Pocket alternatives* — crowded: Raindrop's own blog, ContextBolt, plus listicles from other SaaS companies. Hard to win early.
- *Reddit saved posts* — Dewey, Make.com guides, ContextBolt, Chrome Web Store listings for single-purpose extensions.
- *LinkedIn saved posts* — ContextBolt (3+ pages), Dewey, Bardeen, single-purpose exporter extensions.
- *X bookmarks export* — weak, spammy results (directory sites, translated duplicates). Room here.
- *GitHub stars* — fragmented: dev.to posts about Astral, small extensions, Product Hunt pages. No strong owner. **Neither ContextBolt nor Dewey covers GitHub.**
- *YouTube Watch Later* — only single-purpose Chrome extensions. **Neither ContextBolt nor Dewey covers YouTube.**
- *Bookmarks + MCP* — MCP directories (Glama, G2, Claude marketplaces) listing small open-source servers. Being listed in these directories is free distribution.

**Takeaway:** the cross-platform save library space is more crowded than the product overview assumes. Our clearest SEO openings are YouTube + GitHub (uncovered by the closest rivals), X bookmarks (weak SERP), and the AI agent / Obsidian + Readwise export angles.

## Keyword ideas to validate (unverified — no volume data yet)

Grouped by intent. Need real volumes + difficulty before prioritising.

**Per-source pain** (people trying to fix a platform's broken saves)
- how to organize reddit saved posts / search reddit saved
- linkedin saved posts / find saved posts on linkedin
- export twitter / x bookmarks; search x bookmarks
- organize youtube watch later
- organize github stars

**Export / integration**
- x bookmarks to notion, reddit saves to obsidian, linkedin saved posts to notion
- bookmarks MCP server / save links to claude

**Alternatives** (people leaving a tool)
- pocket alternative (Pocket shut down 2025), omnivore alternative
- raindrop alternative, mymind alternative, readwise reader alternative
- dewey alternative, readdit later alternative

**Category**
- ai bookmark manager, read it later app, save for later app, second brain app

## Competitors to audit

Raindrop.io, mymind, Readwise Reader, Matter, Instapaper, Dewey, Readdit Later, Miles — for each: what pages rank, which keywords, content types, backlink sources.
