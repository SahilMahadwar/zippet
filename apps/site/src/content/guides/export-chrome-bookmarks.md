---
title: How to export your Chrome bookmarks
platform: CHROME
answer: >-
  Open Chrome's Bookmark manager (Ctrl+Shift+O on Windows and Linux, Cmd+Option+B
  on Mac), click the three-dot menu at the top right, and choose Export bookmarks.
  Chrome saves every bookmark and folder as a single HTML file that any other
  browser can import.
updated: 2026-10-22
limits:
  - Chrome only exports HTML. There is no built-in CSV, Markdown or JSON export, so getting your bookmarks into a spreadsheet or notes app takes a converter.
  - You can't export from Chrome on Android or iPhone. Turn on sync, then export from Chrome on a computer signed in to the same account.
  - The file is a snapshot. Bookmarks you add afterwards aren't in it, so export again before you rely on it as a backup.
  - Search inside Chrome only matches bookmark titles and URLs, not what the page was about, which is why big bookmark folders become hard to use.
draft: true
---

<!-- DRAFT: add a screenshot under each step (put the images next to this
     file in a folder named export-chrome-bookmarks/ and link them as
     ![alt](./export-chrome-bookmarks/step-1.png)), check every step against
     the current Chrome release, then set draft: false and flip
     src/content/seo/guides.yaml to indexable in the same commit. -->

## Export bookmarks on a computer

1. Open Chrome and press **Ctrl+Shift+O** (Windows, Linux, ChromeOS) or **Cmd+Option+B** (Mac) to open the Bookmark manager. You can also get there from the three-dot menu: **Bookmarks and lists → Bookmark manager**.
2. In the blue bar at the top of the Bookmark manager, click the **three-dot menu** on the right. This is a different menu from the one in Chrome's toolbar.
3. Click **Export bookmarks**.
4. Pick where to save the file and click **Save**. Chrome names it something like `bookmarks_10_21_26.html`.

The file holds every bookmark with its folder structure and the date you added it. Open it in any browser to check it worked.

## Export bookmarks from your phone

Chrome on Android and iPhone has no export option. The way around it is sync:

1. In Chrome on your phone, tap the **three-dot menu → Settings**, then tap your account name at the top.
2. Make sure **Bookmarks** is turned on in the list of things saved to your Google Account. If you're signed out, tap **Save in account** first.
3. Sign in to Chrome on a computer with the same Google account and wait a minute for your bookmarks to appear.
4. Follow the computer steps above to export.

## Import the file into another browser

Every major browser reads Chrome's HTML export:

- **Firefox:** Bookmarks → Manage bookmarks → Import and Backup → Import Bookmarks from HTML.
- **Safari:** File → Import From → Bookmarks HTML File.
- **Edge:** Settings → Profiles → Import browser data → Favorites or bookmarks HTML file.

To move them into another Chrome profile, use **Import bookmarks** from the same three-dot menu in the Bookmark manager.

## Export Chrome bookmarks to CSV, Markdown or JSON

Chrome has no option for any format other than HTML. To get a spreadsheet, a notes-app list or structured data, you have two routes:

- **Convert the HTML file.** Export as above, then run the file through a converter that turns each bookmark into a row with its title, URL, folder and date added.
- **Use an extension.** Several Chrome Web Store extensions export straight to CSV or JSON. They need permission to read all your bookmarks, so check the reviews and the publisher first.

<!-- TODO: link /tools/bookmarks-converter here once the converter ships. -->

## Where Chrome stores your bookmarks

Chrome also keeps your bookmarks in a file called `Bookmarks` (no extension) in your profile folder. It's JSON, so it's handy for scripts or for recovering bookmarks from an old drive:

- **Windows:** `%LOCALAPPDATA%\Google\Chrome\User Data\Default\Bookmarks`
- **Mac:** `~/Library/Application Support/Google/Chrome/Default/Bookmarks`
- **Linux:** `~/.config/google-chrome/Default/Bookmarks`

If you use more than one Chrome profile, replace `Default` with `Profile 1`, `Profile 2` and so on. Close Chrome before copying the file, and use the HTML export when you want something another browser can import.
