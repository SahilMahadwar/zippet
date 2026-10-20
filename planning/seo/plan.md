# SEO plan — Zippet

Living doc. Status: **pre-launch plan v1** (2026-10-20). Product and extension still in build; site is a single homepage; no search data yet.

## Goal

Get found by people trying to fix their saved-content mess on a specific platform, and turn them into waitlist signups now and extension installs at launch.

## Why start before launch

- Google takes months to trust a new domain. Pages published now will rank better at launch than pages published at launch.
- Search Console data starts accumulating the day it's set up, which fixes the "no data" problem.
- Every visitor before launch is a waitlist email, so organic traffic isn't wasted while the product isn't ready.

## The competitive reality

ContextBolt and Dewey are already running the obvious playbook: per-platform guides, "best tools" lists, alternatives and vs pages (see `research.md`). Copying that list topic-for-topic means competing with sites that have a year's head start.

So: **lead where they're absent, then cover the shared ground.**

| Where we lead | Why |
|---|---|
| GitHub stars | Neither rival covers GitHub; SERP is fragmented; dev audience is our core |
| YouTube saves | Neither rival covers YouTube; SERP is only single-purpose extensions |
| X bookmarks | Weak, spammy SERP |
| "Ask your library" / AI that acts | Our real differentiator; rivals have search, not an agent that does things |
| Obsidian + Readwise export, MCP | Dev / knowledge-worker queries, small but high-intent |

Shared ground (Reddit, LinkedIn, Pocket alternatives, vs pages) comes second, once there's a real product to show.

## Phase 0 — Foundation (this week, ~1 day of work)

- [ ] Set up **Google Search Console** and **Bing Webmaster Tools**; submit the sitemap. Free, and it's our data source.
- [ ] Replace `/coming-soon` with a **waitlist** form (email capture) on the CTAs.
- [ ] Fill or remove the `#` footer links (About, Changelog, Blog, Security).
- [ ] Make sure FAQ answers are in the HTML, not JS-only.
- [ ] Add `sitemap.xml`, `robots.txt`, canonical tags, and structured data (`SoftwareApplication`, `FAQPage`, `Organization`).
- [ ] Put content on the **same domain** under paths (`/blog/...`, `/x-bookmarks`), not a subdomain, so authority builds in one place.
- [ ] Add a simple analytics tool (Plausible, Umami or GA4) to count waitlist conversions.

## Phase 1 — First pages (weeks 1–6, before launch)

Target ~1–2 pages per week. Every page ends with a waitlist CTA.

**Source landing pages** (product pages, not blog posts; one per source):
1. `/github-stars` — organize, search and export your GitHub stars
2. `/youtube` — organize your YouTube Watch Later and saved videos
3. `/x-bookmarks` — search and export your X bookmarks
4. `/reddit-saved` and `/linkedin-saved` — after the three above

**Free tool (link magnet, works before launch):**
5. `/tools/github-stars-exporter` — paste a GitHub username, get your stars as Markdown / CSV / JSON. Uses GitHub's public API, so it needs no extension or account. Developers share tools like this on Reddit, HN and dev.to; it earns links and feeds the waitlist.

**Guides that support the pages above:**
6. How to search your X bookmarks (and why X's search doesn't)
7. How to organize hundreds of GitHub stars
8. Connect your saved links to Claude / Cursor with MCP (publish once the MCP server works)

## Phase 2 — Launch window

- Chrome Web Store listing written for search: title, short description and long description use the main keywords (the store is a search engine of its own).
- Launch posts: Product Hunt, Show HN, relevant subreddits, dev.to / Hashnode write-up of how it's built. Each one is a backlink.
- Submit to MCP directories (Glama, Smithery, Claude/MCP marketplaces) and AI tool directories.
- Publish `/pocket-alternative` and `/pricing` once pricing is set.

## Phase 3 — After launch (with real product + data)

- Comparison pages: Zippet vs ContextBolt, vs Dewey, vs Raindrop, vs Readwise Reader, vs mymind. Honest tables; we need screenshots of a real product for these to be credible.
- "Best tools" pages for Reddit / LinkedIn / X saves.
- Export integration pages: Notion, Obsidian, Readwise.
- Use Search Console queries to find what's already getting impressions and write for those.

## Organic outside Google (in parallel)

- **Build in public** on X and LinkedIn: weekly progress posts. Our own audience saves posts on those platforms, so the product demo is the content.
- **Answer real questions** on Reddit / HN where people complain about lost saves; mention Zippet only where it actually answers the question.
- **Waitlist referral** — "move up the list" for invites, if it's cheap to build.

## What to measure (no paid tools needed)

- Search Console: indexed pages, impressions, top queries (weekly)
- Waitlist signups by landing page
- Backlinks: Search Console "Links" report

## Next steps

- [ ] Phase 0 checklist (where does the homepage code live?)
- [ ] Decide on page 1: `/github-stars` + the exporter tool
- [ ] Write copy for the first source page
