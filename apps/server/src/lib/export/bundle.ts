import { zipSync } from "fflate";

export function zipText(files: Record<string, string>) {
  const encoder = new TextEncoder();
  const entries: Record<string, Uint8Array> = {};
  for (const [path, text] of Object.entries(files)) {
    entries[path] = encoder.encode(text);
  }
  return zipSync(entries, { level: 6 });
}

const MAX_NAME_LENGTH = 80;

export function safeFileName(title: string, taken: Set<string>) {
  const base =
    title
      .replace(/[\\/:*?"<>|#^[\]]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, MAX_NAME_LENGTH) || "untitled";

  let name = base;
  let suffix = 2;
  while (taken.has(name.toLowerCase())) {
    name = `${base} ${suffix++}`;
  }

  taken.add(name.toLowerCase());
  return name;
}
