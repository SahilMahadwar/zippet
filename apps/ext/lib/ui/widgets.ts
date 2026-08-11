const BRAND = "#3f7d58";
const TOAST_DURATION_MS = 8000;

const SHARED_CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  button {
    display: inline-flex; align-items: center; gap: 6px;
    border: 1px solid rgba(0,0,0,.12); border-radius: 999px;
    background: #fff; color: #1c2321; cursor: pointer;
    font-size: 13px; font-weight: 500; line-height: 1;
    padding: 7px 12px; white-space: nowrap;
    box-shadow: 0 1px 2px rgba(0,0,0,.08);
    transition: opacity .12s ease, transform .12s ease, background .12s ease;
  }
  button:hover { background: #f4f6f5; }
  button:active { transform: scale(.97); }
  button:disabled { cursor: default; opacity: .7; }
  .dot { width: 8px; height: 8px; border-radius: 999px; background: ${BRAND}; flex: none; }
  @media (prefers-color-scheme: dark) {
    button { background: #1c2321; color: #eef2f0; border-color: rgba(255,255,255,.16); }
    button:hover { background: #273230; }
  }
`;

function createHost(name: string, css: string) {
  const host = document.createElement(name);
  host.setAttribute("data-moss-ui", "");
  const shadow = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = `${SHARED_CSS}\n${css}`;
  shadow.append(style);
  return { host, shadow };
}

function saveButton(label: string, onSave: () => Promise<void> | void) {
  const button = document.createElement("button");
  button.type = "button";
  button.innerHTML = `<span class="dot"></span><span class="label"></span>`;
  const text = button.querySelector<HTMLSpanElement>(".label")!;
  text.textContent = label;

  button.addEventListener("click", async (event) => {
    // Feed posts are wrapped in their own click handlers that would navigate.
    event.preventDefault();
    event.stopPropagation();
    if (button.disabled) return;

    button.disabled = true;
    text.textContent = "Saving…";
    try {
      await onSave();
      text.textContent = "Saved";
    } catch {
      text.textContent = "Failed";
    }
    setTimeout(() => {
      button.disabled = false;
      text.textContent = label;
    }, 2000);
  });

  return button;
}

/** The page-level pill, for sources where the whole page is the thing saved. */
export function mountPagePill(onSave: () => Promise<void> | void) {
  const { host, shadow } = createHost(
    "moss-save-pill",
    `
    :host {
      position: fixed; right: 16px; bottom: 16px;
      z-index: 2147483646;
      opacity: .55;
      transition: opacity .15s ease;
    }
    :host(:hover) { opacity: 1; }
  `,
  );

  shadow.append(saveButton("Save to Moss", onSave));
  document.body.append(host);
  return () => host.remove();
}

export function mountPostButton(
  post: HTMLElement,
  onSave: () => Promise<void> | void,
) {
  const { host, shadow } = createHost(
    "moss-save-post",
    `
    :host {
      position: absolute; top: 8px; right: 8px;
      z-index: 999;
      opacity: .35;
      transition: opacity .15s ease;
    }
    :host(:hover) { opacity: 1; }
    button { font-size: 12px; padding: 5px 10px; }
  `,
  );

  if (getComputedStyle(post).position === "static") {
    post.style.position = "relative";
  }

  shadow.append(saveButton("Save", onSave));
  post.append(host);
  return () => host.remove();
}

type ToastAction = { label: string; onClick: () => void };

let activeToast: (() => void) | undefined;

export function showToast(message: string, action?: ToastAction) {
  activeToast?.();

  const { host, shadow } = createHost(
    "moss-toast",
    `
    :host {
      position: fixed; right: 16px; bottom: 16px;
      z-index: 2147483647;
    }
    .toast {
      display: flex; align-items: center; gap: 12px;
      background: #1c2321; color: #eef2f0;
      border-radius: 12px; padding: 10px 12px;
      font-size: 13px; line-height: 1.3;
      box-shadow: 0 8px 24px rgba(0,0,0,.24);
      animation: rise .15s ease-out;
    }
    .message { max-width: 260px; }
    button { background: transparent; border-color: rgba(255,255,255,.28); color: #eef2f0; padding: 5px 10px; }
    button:hover { background: rgba(255,255,255,.1); }
    @keyframes rise { from { opacity: 0; transform: translateY(6px); } }
  `,
  );

  const toast = document.createElement("div");
  toast.className = "toast";

  const label = document.createElement("span");
  label.className = "message";
  label.textContent = message;
  toast.append(label);

  if (action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = action.label;
    button.addEventListener("click", () => {
      dismiss();
      action.onClick();
    });
    toast.append(button);
  }

  shadow.append(toast);
  document.body.append(host);

  const timer = setTimeout(() => dismiss(), TOAST_DURATION_MS);

  function dismiss() {
    clearTimeout(timer);
    host.remove();
    if (activeToast === dismiss) activeToast = undefined;
  }

  activeToast = dismiss;
  return dismiss;
}
