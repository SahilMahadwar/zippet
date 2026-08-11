import type { Capture } from "./extract/types";

export type ExtensionMessage =
  | { type: "save"; capture: Capture }
  | { type: "undo"; saveId: string }
  | { type: "save-active-tab" }
  | { type: "extract-page" }
  | { type: "save-page" };

export type SaveResult =
  | { status: "saved"; saveId: string }
  | { status: "already-saved"; saveId: string }
  | { status: "unauthenticated" }
  | { status: "error"; message: string };

export function sendMessage<T>(message: ExtensionMessage) {
  return browser.runtime.sendMessage(message) as Promise<T>;
}
