export default defineBackground(() => {
  // Chrome-only: makes the toolbar icon open the side panel directly, so no
  // action popup is needed. Firefox has no sidePanel API — the sidebar there
  // is declared in the manifest and opened by the browser itself.
  browser.runtime.onInstalled.addListener(() => {
    browser.sidePanel
      ?.setPanelBehavior({ openPanelOnActionClick: true })
      .catch((error) => console.error("[sidepanel]", error));
  });
});
