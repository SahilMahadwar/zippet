# SEO research

Raw findings. Date every entry. Mark anything unverified as **(unverified)**.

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

**Indexing:** a search for "getzippet" returns nothing from our site, so it doesn't look indexed yet. The brand name "zippet" has no real conflicts (results are Zippo / Zipp / Python `zipp`), so ranking for our own name should be easy once we're indexed.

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
