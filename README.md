# Brown Calendar

A 13-month calendar counted from the Nativity, installable on your phone as an app.

- 13 months of 28 days (Peter … Stephen), weeks of Lightday → Restday
- The 1st Day of the Year (December 25) and Leap Day sit outside the week
- Brown and Gregorian calendars side by side, plus a ? converter both ways
- Notes for each day (up to 5,000 characters)
- Tasks with repeats and up to 7 reminders
- Works offline; everything is stored only on your phone (see `privacy-policy.html`)

## Publish it (GitHub Pages)

1. On GitHub, open this repository → **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to *Deploy from a branch*, branch **main**, folder **/ (root)**, then **Save**.
3. After a minute the app is live at `https://natebrown77777.github.io/brown-calendar/`.

## Install it on your phone

- **Android (Chrome):** open the link, then tap **Install app** at the top (or ⋮ → *Install app*).
- **iPhone (Safari):** open the link, tap **Share → Add to Home Screen**.

## Reminders

Turn on *Notification* for a task and allow notifications when the phone asks.

- When you open the app, any reminder due that day pops up as a phone notification.
- On Android, once installed, Chrome also checks a few times a day in the background (the phone decides exactly when).
- iPhones only show reminders when the app is opened; iOS doesn't let web apps check in the background.

## Good Fruit Bible (`bible/`)

A personal Bible reader and listener for the Good Fruit Version, at `https://natebrown77777.github.io/brown-calendar/bible/` once Pages is on.

- Home: Verse of the Day, continue reading, streak and progress, recently read
- Bible: tap the book/chapter button to pick a book and chapter, swipe or use the arrows to change chapters, and tap verses to highlight (5 colors), bookmark, add a note, copy, share or play from that verse
- Listen: reads aloud with your phone's voices, verse by verse, with the current verse highlighted. Includes speed (0.75–2×), previous/next verse and chapter, auto-continue, a sleep timer and voice choice
- Search: words, "exact phrases" or references (e.g. `John 3:16`), across everything, one testament or the current book
- Saved: highlights, bookmarks, notes, history. More: preface, translation notes, glossary, maps, display settings, backup/restore
- **The book text is not in this public repo.** On first open, choose your `.epub` file. It's read on the phone and stored there only (IndexedDB), and the app then works offline.

| File | What it is |
| --- | --- |
| `bible/index.html`, `bible/app.js` | The app |
| `bible/epub.js` | Reads the .epub on the device |
| `bible/sw.js`, `bible/manifest.webmanifest`, `bible/icons/` | Offline use and home-screen install |

## Files

| File | What it is |
| --- | --- |
| `index.html` | The app |
| `brown-core.js` | Calendar math, repeating tasks and reminder logic |
| `sw.js` | Service worker: offline use and background reminder checks |
| `manifest.webmanifest`, `icons/` | App name and home-screen icons |
| `privacy-policy.html` | Privacy policy |
