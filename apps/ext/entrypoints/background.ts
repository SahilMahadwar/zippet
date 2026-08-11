import type { Capture } from "@/lib/extract";
import type { ExtensionMessage, SaveResult } from "@/lib/messages";
import { client } from "@/lib/orpc";

export default defineBackground(() => {
  // Chrome-only: makes the toolbar icon open the side panel directly, so no
  // action popup is needed. Firefox has no sidePanel API — the sidebar there
  // is declared in the manifest and opened by the browser itself.
  browser.runtime.onInstalled.addListener(() => {
    browser.sidePanel
      ?.setPanelBehavior({ openPanelOnActionClick: true })
      .catch((error) => console.error("[sidepanel]", error));
  });

  browser.commands?.onCommand.addListener(async (command) => {
    if (command !== "save-page") return;
    const tab = await activeTab();
    if (tab?.id) await browser.tabs.sendMessage(tab.id, { type: "save-page" });
  });

  // Every save goes through here rather than the content script: a content
  // script's fetch carries the page's origin, which the API's CORS allow-list
  // rejects. See apps/server/src/lib/constants.ts.
  browser.runtime.onMessage.addListener(
    (message: ExtensionMessage, _sender, sendResponse) => {
      if (message.type === "save") {
        void createSave(message.capture).then(sendResponse);
        return true;
      }
      if (message.type === "undo") {
        void removeSave(message.saveId).then(sendResponse);
        return true;
      }
      if (message.type === "save-active-tab") {
        void saveActiveTab().then(sendResponse);
        return true;
      }
    },
  );
});

function activeTab() {
  return browser.tabs
    .query({ active: true, currentWindow: true })
    .then((tabs) => tabs[0]);
}

function toResult(error: unknown): SaveResult {
  const message = error instanceof Error ? error.message : String(error);
  // oRPC formt
  if (/unauthorized|401/i.test(message)) return { status: "unauthenticated" };
  console.error("[moss]", error);
  return { status: "error", message };
}

async function createSave(capture: Capture): Promise<SaveResult> {
  try {
    const { save, alreadySaved } = await client.save.create(capture);
    return {
      status: alreadySaved ? "already-saved" : "saved",
      saveId: save.id,
    };
  } catch (error) {
    return toResult(error);
  }
}

async function removeSave(saveId: string): Promise<SaveResult> {
  try {
    await client.save.remove({ id: saveId });
    return { status: "saved", saveId };
  } catch (error) {
    return toResult(error);
  }
}

/** Backstop for pages where the content script can't inject its own button. */
async function saveActiveTab(): Promise<SaveResult> {
  const tab = await activeTab();
  if (!tab?.id) return { status: "error", message: "No active tab" };

  try {
    const capture = (await browser.tabs.sendMessage(tab.id, {
      type: "extract-page",
    })) as Capture | undefined;

    if (!capture) {
      return { status: "error", message: "Nothing to save on this page" };
    }
    return await createSave(capture);
  } catch {
    return {
      status: "error",
      message: "Moss can't read this page — try reloading it",
    };
  }
}
