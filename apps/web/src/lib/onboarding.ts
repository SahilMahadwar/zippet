import { useEffect, useState } from "react";

const SETUP_SEEN_KEY = "moss:setup-seen";

export function hasSeenSetup() {
  return localStorage.getItem(SETUP_SEEN_KEY) === "1";
}

export function markSetupSeen() {
  localStorage.setItem(SETUP_SEEN_KEY, "1");
}

export function useExtensionInstalled() {
  const [installed, setInstalled] = useState(
    () => "mossExtension" in document.documentElement.dataset,
  );

  useEffect(() => {
    if (installed) return;

    const observer = new MutationObserver(() => {
      if ("mossExtension" in document.documentElement.dataset) {
        setInstalled(true);
      }
    });
    observer.observe(document.documentElement, {
      attributeFilter: ["data-moss-extension"],
    });
    return () => observer.disconnect();
  }, [installed]);

  return installed;
}
