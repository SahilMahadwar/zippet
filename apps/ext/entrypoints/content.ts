import { API_URL, WEB_URL } from "@/lib/constants";
import type { Adapter, Capture } from "@/lib/extract";
import { capturePage, pickAdapter } from "@/lib/extract";
import type { ExtensionMessage, SaveResult } from "@/lib/messages";
import { sendMessage } from "@/lib/messages";
import { mountPagePill, mountPostButton, showToast } from "@/lib/ui/widgets";

const ATTACHED = "data-moss-attached";

export default defineContentScript({
  matches: ["<all_urls>"],
  runAt: "document_idle",

  main() {
    markMossOrigin();

    const adapter = pickAdapter(new URL(location.href));
    if (adapter?.feed) watchFeed(adapter);
    else mountPagePill(() => saveCapture(currentPageCapture()));

    browser.runtime.onMessage.addListener(
      (message: ExtensionMessage, _sender, sendResponse) => {
        if (message.type === "extract-page") {
          sendResponse(currentPageCapture());
          return;
        }
        if (message.type === "save-page") {
          void saveCapture(currentPageCapture());
        }
      },
    );
  },
});

function currentPageCapture() {
  return capturePage(document, new URL(location.href));
}

function markMossOrigin() {
  if (location.origin !== WEB_URL && location.origin !== API_URL) return;
  document.documentElement.dataset.mossExtension =
    browser.runtime.getManifest().version;
}

function watchFeed(adapter: Adapter) {
  const feed = adapter.feed!;
  let removePill: (() => void) | undefined;
  let scheduled = false;

  const attachAll = () => {
    scheduled = false;
    let attached = 0;

    for (const element of document.querySelectorAll<HTMLElement>(
      feed.selector,
    )) {
      attached++;
      if (element.hasAttribute(ATTACHED)) continue;
      // Some sources nest a matching container inside another; only the
      // outermost gets a button, or a post carries two.
      if (element.parentElement?.closest(`[${ATTACHED}]`)) continue;

      element.setAttribute(ATTACHED, "");
      mountPostButton(element, () => saveCapture(feed.extract(element)));
    }

    // A source page that holds no posts at all — a LinkedIn newsletter, a
    // Reddit wiki page — still needs a way to save it.
    if (attached === 0 && !removePill) {
      removePill = mountPagePill(() => saveCapture(currentPageCapture()));
    } else if (attached > 0 && removePill) {
      removePill();
      removePill = undefined;
    }
  };

  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(attachAll);
  };

  schedule();
  new MutationObserver(schedule).observe(document.body, {
    childList: true,
    subtree: true,
  });
}

async function saveCapture(capture: Capture | null) {
  if (!capture) {
    showToast("Moss couldn't read anything to save on this page.");
    return;
  }

  const result = await sendMessage<SaveResult>({ type: "save", capture });

  if (result.status === "saved") {
    showToast("Saved to Moss", {
      label: "Undo",
      onClick: () => void undoSave(result.saveId),
    });
    return;
  }

  // No Undo on an existing save: it predates this click and carries the user's
  // own status, favorites and tags.
  if (result.status === "already-saved") {
    showToast("Already in your library", {
      label: "Open",
      onClick: () => window.open(WEB_URL, "_blank", "noopener"),
    });
    return;
  }

  if (result.status === "unauthenticated") {
    showToast("Sign in to Moss to save this", {
      label: "Sign in",
      onClick: () => window.open(WEB_URL, "_blank", "noopener"),
    });
    return;
  }

  showToast(`Couldn't save: ${result.message}`);
  throw new Error(result.message);
}

async function undoSave(saveId: string) {
  const result = await sendMessage<SaveResult>({ type: "undo", saveId });
  showToast(
    result.status === "error" ? "Couldn't undo that save" : "Save removed",
  );
}
