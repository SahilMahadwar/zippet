import { captureArticle } from "./base";
import { github } from "./github";
import { linkedin } from "./linkedin";
import { reddit } from "./reddit";
import type { Adapter, Capture } from "./types";
import { x } from "./x";
import { youtube } from "./youtube";

const ADAPTERS: Adapter[] = [github, youtube, reddit, x, linkedin];

/** unrecognised domain is a generic article */
export function pickAdapter(url: URL) {
  return ADAPTERS.find((adapter) => adapter.matches(url));
}

export function capturePage(doc: Document, url: URL): Capture {
  const adapter = pickAdapter(url);
  return adapter?.page?.(doc, url) ?? captureArticle(doc, url);
}

export type { Adapter, Capture } from "./types";
