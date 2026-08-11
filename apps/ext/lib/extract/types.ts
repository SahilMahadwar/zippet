import type { AppRouterClient, SourceType } from "server";

export type Capture = Parameters<AppRouterClient["save"]["create"]>[0];

export type Adapter = {
  sourceType: SourceType;
  matches: (url: URL) => boolean;
  page?: (doc: Document, url: URL) => Capture | null;
  feed?: {
    selector: string;
    extract: (post: HTMLElement) => Capture | null;
  };
};
