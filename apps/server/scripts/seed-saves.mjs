import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DATABASE = "moss-dev";

const ROWS_PER_STATEMENT = 50;
const SEED_ID_PREFIX = "seed_";

function parseArgs(argv) {
  const args = { count: 5000, user: null, reset: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    // pnpm forwards the `--` separator itself, so swallow it.
    if (arg === "--") continue;
    else if (arg === "--reset") args.reset = true;
    else if (arg === "--count") args.count = Number(argv[++i]);
    else if (arg === "--user") args.user = argv[++i];
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (!Number.isInteger(args.count) || args.count < 1) {
    throw new Error("--count must be a positive integer");
  }
  return args;
}

function d1(args) {
  return execFileSync(
    "wrangler",
    ["d1", "execute", DATABASE, "--local", "--env=", ...args],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
}

function d1Query(sql) {
  const out = d1(["--command", sql, "--json"]);
  const start = out.indexOf("[");
  const end = out.lastIndexOf("]");
  if (start === -1) throw new Error(`Unexpected wrangler output:\n${out}`);
  return JSON.parse(out.slice(start, end + 1))[0]?.results ?? [];
}

function resolveUserId(selector) {
  const rows = selector
    ? d1Query(
        `select id, email from user where id = ${quote(selector)} or email = ${quote(selector)} limit 1`,
      )
    : d1Query("select id, email from user order by created_at limit 1");

  if (!rows.length) {
    throw new Error(
      selector
        ? `No local user matches "${selector}".`
        : "No users in the local database — sign up at http://localhost:3001 first.",
    );
  }
  console.log(`Seeding for ${rows[0].email} (${rows[0].id})`);
  return rows[0].id;
}

/** Deterministic, so re-runs produce the same library and timings compare. */
function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function quote(value) {
  if (value === null || value === undefined) return "NULL";
  return `'${String(value).replace(/'/g, "''")}'`;
}

const TOPICS = [
  "distributed systems",
  "design systems",
  "hiring engineers",
  "vector search",
  "state machines",
  "typed APIs",
  "developer experience",
  "cold email",
  "burn rate",
  "onboarding",
  "database indexes",
  "prompt engineering",
  "edge runtimes",
  "product taste",
  "incident review",
  "pricing pages",
  "static analysis",
  "team rituals",
  "keyboard shortcuts",
  "cache invalidation",
];

const VERBS = [
  "How we run",
  "Rethinking",
  "A field guide to",
  "Notes on",
  "Against",
  "The case for",
  "What nobody tells you about",
  "Everything I know about",
  "Debugging",
  "Scaling",
];

const PEOPLE = [
  "Ana Duarte",
  "Priya Nair",
  "Tomas Lindqvist",
  "Ruth Okoro",
  "Kenji Watanabe",
  "Lena Fischer",
  "Marcus Bell",
  "Sofia Rossi",
  "Dev Patel",
  "Nadia Haddad",
];

const HANDLES = [
  "anaduarte",
  "pnair",
  "tlindqvist",
  "ruthok",
  "kwatanabe",
  "lfischer",
  "marcusbell",
  "srossi",
  "devpatel",
  "nhaddad",
];

const PUBLICATIONS = [
  "The Pragmatic Engineer",
  "Increment",
  "Stratechery",
  "LWN",
  "Quanta",
  "Works in Progress",
  "Construction Physics",
];

const SUBREDDITS = [
  "programming",
  "ExperiencedDevs",
  "rust",
  "webdev",
  "MachineLearning",
  "devops",
];

const LANGUAGES = ["TypeScript", "Rust", "Go", "Python", "Zig", "Elixir"];

const SOURCE_TYPES = [
  "linkedin",
  "x",
  "youtube",
  "reddit",
  "github",
  "article",
];

function pick(rand, list) {
  return list[Math.floor(rand() * list.length)];
}

function weighted(rand, table) {
  let roll = rand();
  for (const [value, weight] of table) {
    if (roll < weight) return value;
    roll -= weight;
  }
  return table[table.length - 1][0];
}

function seedIdPrefix(userId) {
  return `${SEED_ID_PREFIX}${userId.slice(0, 8).toLowerCase()}_`;
}

function seedIdCondition(userId) {
  return `id LIKE '${seedIdPrefix(userId).replace(/_/g, "\\_")}%' ESCAPE '\\'`;
}

function buildRow(rand, index, userId) {
  const sourceType = pick(rand, SOURCE_TYPES);
  const topic = pick(rand, TOPICS);
  const person = pick(rand, PEOPLE);
  const handleIndex = PEOPLE.indexOf(person);
  const handle = HANDLES[handleIndex];
  const slug = topic.replace(/ /g, "-");
  const id = `${seedIdPrefix(userId)}${String(index + 1).padStart(5, "0")}`;

  let title = `${pick(rand, VERBS)} ${topic}`;
  let author = person;
  let url;
  let sourceData;
  let previewText = `A ${sourceType} take on ${topic}, saved for later.`;
  let previewImageUrl = null;

  switch (sourceType) {
    case "linkedin":
      url = `https://www.linkedin.com/posts/${handle}-${slug}-${index}`;
      sourceData = {
        sourceType,
        postText: `${title}. Three things we changed, and the one we'd undo.`,
        reactions: Math.floor(rand() * 4000),
        comments: Math.floor(rand() * 300),
        reposts: Math.floor(rand() * 200),
      };
      break;
    case "x":
      url = `https://x.com/${handle}/status/${1700000000000 + index}`;
      title = `${person} on ${topic}`;
      author = `@${handle}`;
      sourceData = {
        sourceType,
        threadText: `1/ ${topic} is mostly a people problem wearing a systems costume.`,
        handle: `@${handle}`,
      };
      break;
    case "youtube":
      url = `https://www.youtube.com/watch?v=seed${String(index).padStart(7, "0")}`;
      previewImageUrl = `https://i.ytimg.com/vi/seed${index}/hqdefault.jpg`;
      sourceData = {
        sourceType,
        channel: `${person.split(" ")[0]} Builds`,
        durationSeconds: 240 + Math.floor(rand() * 3600),
        thumbnailUrl: previewImageUrl,
      };
      break;
    case "reddit": {
      const subreddit = pick(rand, SUBREDDITS);
      url = `https://www.reddit.com/r/${subreddit}/comments/seed${index}/${slug}`;
      author = `u/${handle}`;
      sourceData = {
        sourceType,
        subreddit: `r/${subreddit}`,
        body: `Has anyone here actually made ${topic} work at scale? Genuine question.`,
      };
      break;
    }
    case "github": {
      // Index in the name too — handle × topic is only 200 wide and dedupes.
      const repo = `${handle}/${slug}-${index}`;
      url = `https://github.com/${repo}`;
      title = repo;
      author = handle;
      sourceData = {
        sourceType,
        repo,
        description: `A small, unopinionated library for ${topic}.`,
        language: pick(rand, LANGUAGES),
        stars: Math.floor(rand() * 40000),
      };
      previewText = sourceData.description;
      break;
    }
    default: {
      const publication = pick(rand, PUBLICATIONS);
      url = `https://example.com/${slug}-${index}`;
      previewImageUrl = `https://example.com/hero/${slug}-${index}.jpg`;
      sourceData = {
        sourceType: "article",
        publication,
        readingTimeMinutes: 3 + Math.floor(rand() * 25),
        heroImageUrl: previewImageUrl,
      };
      break;
    }
  }

  const enrichmentStatus = weighted(rand, [
    ["ready", 0.6],
    ["pending", 0.25],
    ["failed", 0.1],
    ["processing", 0.05],
  ]);

  const status = weighted(rand, [
    ["inbox", 0.55],
    ["to_read", 0.3],
    ["archived", 0.15],
  ]);

  const savedAt = Math.floor(
    (Date.now() - rand() * 730 * 24 * 60 * 60 * 1000) / 1000,
  );

  return [
    quote(id),
    quote(userId),
    quote(sourceType),
    quote(url),
    quote(url),
    quote(title),
    quote(author),
    quote(previewText),
    quote(previewImageUrl),
    quote(JSON.stringify(sourceData)),
    enrichmentStatus === "ready"
      ? quote(
          `The core argument: ${topic} fails for organisational reasons more often than technical ones. Worth revisiting before the next planning cycle.`,
        )
      : "NULL",
    quote(enrichmentStatus),
    enrichmentStatus === "failed" ? 2 : enrichmentStatus === "ready" ? 1 : 0,
    enrichmentStatus === "failed"
      ? quote("Upstream timed out while fetching the page")
      : "NULL",
    enrichmentStatus === "ready" ? savedAt + 30 : "NULL",
    quote(status),
    rand() < 0.12 ? 1 : 0,
    savedAt,
    savedAt,
  ].join(",");
}

const COLUMNS = [
  "id",
  "user_id",
  "source_type",
  "url",
  "canonical_url",
  "title",
  "author",
  "preview_text",
  "preview_image_url",
  "source_data",
  "summary",
  "enrichment_status",
  "enrichment_attempts",
  "enrichment_error",
  "enriched_at",
  "status",
  "is_favorite",
  "saved_at",
  "updated_at",
];

function main() {
  const args = parseArgs(process.argv.slice(2));
  const userId = resolveUserId(args.user);
  const rand = mulberry32(20260810);

  const statements = [];
  if (args.reset) {
    statements.push(
      `DELETE FROM save WHERE user_id = ${quote(userId)} AND ${seedIdCondition(userId)};`,
    );
  }

  for (let start = 0; start < args.count; start += ROWS_PER_STATEMENT) {
    const values = [];
    for (
      let i = start;
      i < Math.min(start + ROWS_PER_STATEMENT, args.count);
      i++
    ) {
      values.push(`(${buildRow(rand, i, userId)})`);
    }
    statements.push(
      `INSERT OR IGNORE INTO save (${COLUMNS.join(",")}) VALUES\n${values.join(",\n")};`,
    );
  }

  const file = join(mkdtempSync(join(tmpdir(), "moss-seed-")), "seed.sql");
  writeFileSync(file, statements.join("\n"));

  console.log(`Applying ${args.count} saves to local ${DATABASE}…`);
  d1(["--file", file, "--yes"]);

  // INSERT OR IGNORE hides collisions, so a short run looks like a good one.
  const [{ n }] = d1Query(
    `select count(*) as n from save where user_id = ${quote(userId)} and ${seedIdCondition(userId)}`,
  );
  console.log(`Done — ${n} seeded saves for this user.`);
  if (n < args.count) {
    console.warn(`Warning: ${args.count - n} rows were ignored as duplicates.`);
  }
}

main();
