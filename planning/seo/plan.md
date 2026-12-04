# SEO plan — Zippet

Living doc. **v2 — data-backed (2026-10-20).** Replaces the v1 brainstorm.
Data: Google Ads volumes (US), competitor ranked keywords and Google top-10s, all in `data/`. Method and caveats in `research.md`.

## TL;DR

1. **The traffic is in help questions, not product searches.** "Organize / search / export my saved X" gets 0–50 searches a month. "Where are my saved posts", "can people see my bookmarks", "export Chrome bookmarks" get hundreds to thousands. Our two closest rivals get nearly all their traffic this way.
2. **Win with a help guide plus a product hook on every page.** Answer the question properly, then show the problem we fix (can't search, can't export, scattered across apps) and point to the waitlist.
3. **Biggest single opening: browser bookmarks.** "Export chrome bookmarks" gets 14,800/mo at difficulty 8, and the result page is held by old support articles. It also fits our import feature. Pair it with a free bookmarks-file converter tool.
4. **GitHub is a community play, not a search play.** Almost nobody searches "organize/export GitHub stars" (no measurable volume). Keep it for HN / dev launches. This reverses v1.
5. **Reddit and AI answers matter as much as Google ranking.** Every query we checked shows an AI Overview, and Reddit threads hold 3–7 of the top 10 on the platform queries. Being useful in those threads gets us seen in both places.
6. **Own the name first.** Search Console shows we're position ~4 for "zippet"; an Australian dog-product brand holds #1. Brand signals and an http→https redirect are week-1 fixes.
7. **Realistic bar:** ContextBolt is estimated at ~1.8k visits/mo and Dewey at ~4.3k from organic. Our 6-month goal is **1–3k organic visits/mo and ~300 waitlist signups from organic**.

## What the data says

### Keyword clusters (US monthly searches)

| Cluster | Main keywords (volume, difficulty 0–100) | Who ranks now | Verdict |
|---|---|---|---|
| **Browser bookmarks** | export chrome bookmarks 14,800 (KD 8) · bookmark export 880 (KD 1) · chrome bookmarks disappeared / bookmark bar gone ~300–500 each | Google support, Superuser, old hosting blogs, Chrome Store | **Go first.** Huge, easy, fits import. |
| **X bookmarks** | can people see your bookmarks on X 1,900 · are bookmarks private on X 1,300 · twitter bookmarks 1,000 (KD 11) · x bookmarks 590 (KD 6) · how to see bookmarks on X 390 | help.x.com, Reddit, ContextBolt #5, small SaaS blogs | **Go.** Small sites already break in. |
| **Reddit saved** | reddit saved posts 1,000 (KD 0) · how to see saved posts on reddit 480 (rising) · can people see saved posts on reddit 210 | Reddit threads hold 7 of 10, WikiHow, YouTube | **Go**, plus answer in those Reddit threads. |
| **LinkedIn saved** | linkedin saved posts 720 (KD 3) · how to find 480 · how to see 320 · where to find 260 · ~4k total across ~40 variants | YouTube, Reddit, small SaaS blogs | **Go.** Reddit threads literally ask "is there a tool to search saved posts?" |
| **YouTube saved** | youtube saved videos 1,600 (KD 0) · how to clear watch later 320 · youtube watch later 1,600 (navigational) | YouTube videos, Reddit, Google support | **Go**, with a short video version of the guide. |
| **YouTube summarizer** | youtube video summarizer 6,600 · youtube summarizer 5,400 · summarize youtube 5,400 · summarize youtube video(s) 2,900 ×2 (KD ~26) | Dedicated free AI tools (NoteGPT, Glasp…) | **Later.** Big, but crowded and each use costs LLM money. |
| **Category** | bookmark manager 6,600 (KD 31) · read it later app 3,600 (KD 27) · bookmark manager chrome extension 590 · ai bookmark manager 50 (+250% YoY) | Chrome Store, Raindrop, listicles, Reddit | **Later.** Get listed in the listicles instead of fighting them. |
| **Alternatives** | pocket alternative 260 (−76% YoY) · readwise alt 90 · instapaper alt 50 · mymind alt 40 · dewey 70 · tweetsmash 260 | Reddit, Raindrop, Zapier, listicles | **After launch.** Small, high-intent; Pocket interest is fading fast. |
| **GitHub stars** | organize / export / search github stars: no measurable volume · "github starred" 2,400 is navigational | GitHub itself, star-history | **Not a search target.** |

### How the rivals get traffic

- **Dewey (~4.3k/mo est.):** Reddit saved posts guide (~880/mo est.), homepage for "twitter bookmarks", a Chrome export guide, Instagram/TikTok saved-post guides. Thin, partly auto-written posts still rank, so the bar is low.
- **ContextBolt (~1.8k/mo est.):** "How to find bookmarks on X" (~450), "Chrome bookmarks disappeared" (~300), "Are Twitter bookmarks private" (~240). It also pulls traffic from off-topic posts ("Reddit Premium vs free") that won't convert.
- Neither ranks top 10 for anything commercial ("bookmark manager", "read it later app"). Their wins are all help content.

## Strategy

**One page type does most of the work: the help guide with a product hook.**

Each guide:
- Answers the exact question in the first 2–3 sentences, so it can be quoted by AI Overviews and featured snippets.
- Gives steps for desktop and mobile, with real screenshots.
- Adds the part the platform's own help page leaves out: the limits (no search, 1,000-save cap on Reddit, no export on LinkedIn, privacy facts).
- Ends with "Zippet keeps all of these in one searchable library" and a waitlist CTA, with a short demo GIF once the extension works.

Each platform also gets one **product page** (`/x-bookmarks`, `/reddit-saved`, …) that the guides link to. Guides earn the traffic; product pages convert it.

## Page roadmap

Order is by (volume × ease × fit). US volumes; global is typically 2–3× higher.

### Where we are today (Search Console via OpenSEO, Jul 17 – Oct 17)

- Homepage is **indexed** (last crawled Oct 13). `/privacy` and `/terms` are indexed too. `/coming-soon` is `noindex`, which is correct.
- Only real query is our own name: **"zippet" — 184 impressions, 1 click, average position 4.2.**
- Site audit (OpenSEO): technically clean. 4 pages, only minor notes (homepage meta description 162 chars, `/terms` description too short). Structured data (`SoftwareApplication`, FAQ) is already in place.
- **Brand problem:** Google's #1 for "zippet" is zippet.com.au, an Australian dog zip-line company, with a store and Facebook threads around it. "zippet app" and "zippet bookmarks" return zipper apps and zipper-shaped bookmarks, not us.
- **`http://` isn't redirected to `https://`.** Both versions return 200 and both get impressions in Search Console. The canonical tag points to https, but it should be a 301.

### Phase 0 — Foundation (week 1)

- [x] Search Console connected (through OpenSEO)
- [ ] **301 redirect `http://` → `https://`** (Cloudflare: "Always Use HTTPS")
- [ ] **Own the brand query.** _(Title done Oct 21; `sameAs` waits on the profiles.)_ Homepage title like "Zippet — AI bookmark manager for X, Reddit, LinkedIn & YouTube saves". Add `sameAs` links (X, GitHub, LinkedIn, Chrome Web Store, Product Hunt) to the `Organization` schema. Create those profiles with the same name and description, since they help Google tie "Zippet" to us.
- [ ] Add Bing Webmaster Tools (it can import from Search Console) and submit the sitemap
- [ ] Waitlist form replaces `/coming-soon`; track signups per page (Plausible / Umami / GA4)
- [x] About page; remove the remaining `#` footer links (About, Changelog, Blog, Security) — `/about` live; links with no page yet are unlinked until they exist
- [x] Trim homepage meta description to under 160 chars; give `/terms` a real description
- [x] Blog / guides on the main domain (`/guides/...`), not a subdomain
- [x] Simple guide template: answer box, steps, screenshots, "the limits", CTA — see `apps/site/src/content/guides/README.md`

### Phase 1 — Pre-launch pages (weeks 2–8, ~2 pages/week)

| # | Page | Target keywords | US vol. |
|---|---|---|---|
| 1 | Guide: How to export Chrome bookmarks (to HTML, CSV, Markdown) | export chrome bookmarks, bookmark export, chrome export bookmarks csv | ~16k |
| 2 | **Free tool:** Bookmarks file converter (Chrome/Firefox/Safari HTML → CSV / Markdown / JSON, runs in the browser) | bookmark export, bookmarks to csv, bookmarks to markdown | link magnet |
| 3 | Guide: Can people see your bookmarks on X? (are X bookmarks private) | can people see your bookmarks on x, are bookmarks private on x, are twitter bookmarks public | ~4.5k |
| 4 | Guide: How to find, search and export your X bookmarks | twitter bookmarks, x bookmarks, how to see bookmarks on x | ~2.3k |
| 5 | Product page: `/x-bookmarks` | x bookmarks manager, search twitter bookmarks | — |
| 6 | Guide: Where are your saved posts on Reddit (and how to search them) | reddit saved posts, how to see saved posts on reddit | ~1.5k |
| 7 | Guide: Can people see your saved posts on Reddit? | can people see saved posts on reddit (+ variants) | ~400 |
| 8 | Guide: How to find saved posts on LinkedIn | linkedin saved posts + ~40 "how to find/see/where" variants | ~4k |
| 9 | Guide: Where are your saved videos on YouTube | youtube saved videos, how to clear watch later | ~1.9k |
| 10 | Guide: Chrome bookmarks disappeared — how to get them back | where did my bookmarks go chrome, bookmark bar gone, recover deleted bookmarks | ~90 variants, tens of thousands combined (many overlap) |
| 11 | Product pages: `/reddit-saved`, `/linkedin-saved`, `/youtube` | — | — |

### Phase 2 — Launch window

- Chrome Web Store listing written for search: name + short description include "bookmark manager", "save X, Reddit, LinkedIn, YouTube". The store has its own search and ranks on Google for "bookmark manager".
- Launch: Product Hunt, Show HN, dev.to write-up. The GitHub angle lives here: a "how we built it" post and a GitHub-stars import.
- Submit to MCP directories (Glama, Smithery, Claude/MCP marketplaces) and AI tool directories.
- **Listicle outreach:** ask to be added to the pages that hold "bookmark manager", "AI bookmark manager", "read it later app" and "Pocket alternatives" (Tixio, Mailist, Noverload, Liminary, Zapier, XDA). These lists rank, and they are what AI answers cite.
- `/pricing`, `/changelog` go live.

### Phase 3 — After launch (months 2–6)

- Comparison pages: Zippet vs ContextBolt, vs Dewey, vs Raindrop, vs Readwise Reader, vs mymind; alternatives pages (Pocket, Raindrop, mymind, Readwise, Instapaper).
- "Best X bookmark manager", "best tool for Reddit saved posts" pages.
- Integration pages: export to Notion / Obsidian / Readwise; MCP for Claude / Cursor.
- YouTube summarizer free tool, if LLM cost per use can be capped (free daily limit, then waitlist/sign-up).
- Instagram / TikTok saved-posts guides only if we add those sources. Dewey earns real traffic there, but don't write guides for platforms we don't support.
- Use Search Console data to update pages that get impressions but rank 8–20.

## Off-Google (runs in parallel from week 1)

- **Reddit, honestly.** Answer the "where are my saved posts / is there a tool to search saved posts" threads in r/help, r/reddithelp, r/LinkedIn, r/Twitter, r/productivity. Give the full answer first; mention Zippet only where it actually solves the question, and say you built it. These threads hold the top spots and feed AI answers.
- **Short videos.** YouTube how-tos take 3–6 of the top 10 for "find saved posts on LinkedIn" and "YouTube saved videos". A 60-second screen recording per guide, embedded in the guide, covers both.
- **Build in public** on X and LinkedIn: our users live there, and every demo of saving a post is the product pitch.

## AI search

All 12 queries we checked show a Google AI Overview. To be cited:
- Put the direct answer in the first paragraph of every guide.
- Use question-style headings that match "People also ask" (e.g. "Can anyone see saved posts on Reddit?").
- Be on the third-party lists and Reddit threads these answers draw from (see listicle outreach above).

## What to measure

Baseline (Oct 2026): 1 click, 184 impressions, all on "zippet" at position 4.2.

| Metric | Source | Check |
|---|---|---|
| Rank #1 for "zippet" | Search Console query report | weekly until done |
| Indexed pages, impressions, clicks, top queries | Search Console | weekly |
| Waitlist signups per landing page | Analytics | weekly |
| Rankings for the Phase 1 targets | Search Console average position | every 2 weeks |
| Referring domains | Search Console Links | monthly |

**Targets:** month 2 — all Phase 1 pages indexed, first impressions. Month 4 — 3+ guides on page 1. Month 6 — 1–3k organic visits/mo, ~300 organic signups.

## How we work (per page and ongoing)

**Data source rule: OpenSEO first, Apify only when OpenSEO doesn't have the data** (e.g. a keyword or country with no data, a site OpenSEO can't analyse, or data OpenSEO doesn't offer). OpenSEO's data is treated as the more reliable source. When Apify fills a gap, note that in `research.md` next to the number.

**OpenSEO is the main research tool from here on.** Project `getzippet.com`, id `e3e5708f-81fa-48ad-a4fa-b4975c3ec352`, with Search Console connected. It keeps saved keywords, a research log, rank tracking and Search Console on one project. Free: Search Console data, URL inspection, project context. Uses credits: keyword research, SERP lookups, rank tracking, AI-visibility checks. Ask before any batch over ~2,000 credits.

**Before writing a page**
1. Read the OpenSEO project context and research log, so we don't re-buy research.
2. Keyword research on the page's topic → pick the main keyword and the variants the page must cover.
3. SERP lookup for the main keyword → what the top 10 cover, People also ask, whether an AI Overview shows.
4. Save the target keywords to the project; note the page in `research.md`.

**After a page goes live**
1. Submit the URL via IndexNow; inspect it in Search Console until it's indexed.
2. Add its keywords to the rank tracker.
3. Mark it Done on the roadmap (here and on the dashboard).

**Every 1–2 weeks**
- Search Console "almost there" queries (position 5–20, real impressions) → improve those pages first.
- Site audit after each batch of new pages.
- Update the baseline numbers in this doc.

**After launch**
- AI-visibility tracking (ChatGPT, Perplexity, Google AI Overview) for prompts like "best way to search my X bookmarks". Paid per check, so only once there's a product to recommend.

**Dashboard:** "Zippet SEO plan" on claude.ai. It shows live Search Console numbers through OpenSEO, search demand by topic, and the roadmap with statuses. Roadmap statuses there are a fixed file; ask Claude to update it when items ship.

## Re-running the research

The first research pass on 2026-10-20 was done with Apify, before OpenSEO was connected. Re-check those numbers in OpenSEO before relying on them for a page; where they differ, OpenSEO wins. Apify actors, for use only when OpenSEO has no data:
- `memo23/keyword-metrics` — modes `metrics` (volumes for a list), `ideas` (expand seeds), `competitors` (a domain's ranked keywords)
- `apify/google-search-scraper` — top 10, People also ask, AI Overview presence

Re-run the competitor reports every ~2 months and after we have rankings of our own.
