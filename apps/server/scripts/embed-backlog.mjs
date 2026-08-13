import { execFileSync } from "node:child_process";

const DATABASE = "moss-dev";
const WORKER = process.env.MOSS_WORKER_URL ?? "http://localhost:3002";
const SCHEDULED = `${WORKER}/cdn-cgi/handler/scheduled`;

const MAX_TICKS = 400;

function pending() {
  const out = execFileSync(
    "wrangler",
    [
      "d1",
      "execute",
      DATABASE,
      "--local",
      "--env=",
      "--json",
      "--command",
      "select count(*) as n from save where enrichment_status = 'ready' and embedded_at is null",
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );

  const start = out.indexOf("[");
  if (start === -1) throw new Error(`Unexpected wrangler output:\n${out}`);
  const parsed = JSON.parse(out.slice(start, out.lastIndexOf("]") + 1));
  return parsed[0]?.results?.[0]?.n ?? 0;
}

const total = pending();
if (!total) {
  console.log("Nothing to embed.");
  process.exit(0);
}

console.log(`Embedding ${total} saves via ${WORKER}…`);

async function tickOnce() {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const response = await fetch(SCHEDULED, { method: "POST" });
      if (response.ok) return;
      throw new Error(`scheduled handler returned ${response.status}`);
    } catch (error) {
      if (attempt === 4) {
        throw new Error(
          `${error instanceof Error ? error.message : error}. Is \`pnpm dev:server\` running?`,
        );
      }
      await new Promise((r) => setTimeout(r, 2_000));
    }
  }
}

let remaining = total;
for (let tick = 0; tick < MAX_TICKS && remaining > 0; tick++) {
  await tickOnce();

  const before = remaining;
  remaining = pending();

  if (remaining === before) await new Promise((r) => setTimeout(r, 1_000));
  else console.log(`  ${total - remaining}/${total}`);
}

if (remaining) {
  console.warn(
    `Stopped with ${remaining} still unembedded. Check the worker log — the index may be unreachable.`,
  );
  process.exit(1);
}

console.log(
  "Done. Vectorize upserts are asynchronous, so allow a minute before judging search results.",
);
