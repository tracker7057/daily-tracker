# Daily Tracker

A small offline web app (PWA) to follow a daily program.

- Plain HTML, CSS and JavaScript. No build step, no server, no login, no analytics.
- All data stays in the browser's local storage on the device. Nothing is sent anywhere.
- Backups: Settings → Export / Import.

## Files

| File | What it is |
|---|---|
| `js/program.js` | All program content. Replace this file to change the program. |
| `js/store.js` | Local storage, export / import |
| `js/logic.js` | Day list, prayer times, weekly score, report |
| `js/app.js` | Screens |
| `js/lang.js` | Language program screens. Its content is a private JSON file imported in Settings and kept only on the device (never in this repo). |
| `lib/adhan.min.js` | [adhan](https://github.com/batoulapps/adhan-js) 4.4.6 (MIT), bundled locally |
| `sw.js`, `manifest.webmanifest` | Offline support and "Add to Home Screen" |

## Updating the program

Replace `js/program.js` and push. Open the app once online, then close and open it again: the new program appears.
