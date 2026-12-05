# WebDrop: reminders that hang around 🕸️

### ▶ [Try it in your browser](https://rifqashajiaa25.github.io/HOLLPEKER/) &nbsp;·&nbsp; ⬇ [Download for Windows](https://github.com/RifqaShajiaa25/HOLLPEKER/releases/latest/download/WebDrop-Windows.zip)

WebDrop is a reminder app where an animated character delivers each reminder: *"Time to drink water! 💧"*.
Kai & Mochi walk in and wave, Pinky pops up on the taskbar and smiles, and Lia leans in from the edge of the screen.
You tap **Done** or **Snooze** right in their speech bubble.

One plain-JavaScript codebase runs as a **web app / PWA**, a **Windows · macOS · Linux desktop app** (Electron), and an
**iOS · Android app** (Capacitor). It works fully offline.

| | |
|---|---|
| ![Kai & Mochi deliver a reminder](docs/screenshots/drop-kai.webp) | ![Pinky stands on the taskbar](docs/screenshots/drop-pinky.webp) |
| ![Lia leans in from the side of the screen](docs/screenshots/drop-lia.webp) | ![Opening screen with the Text Pressure title](docs/screenshots/splash.webp) |
| ![Customize: pick a character or upload a photo](docs/screenshots/customize.webp) | ![Phone layout](docs/screenshots/phone.webp) |

## Get the app
| Device | How |
|---|---|
| **Windows 10 / 11** | [Download WebDrop-Windows.zip](https://github.com/RifqaShajiaa25/HOLLPEKER/releases/latest/download/WebDrop-Windows.zip), right-click → **Extract all**, open the folder and run **WebDrop.exe**. If Windows shows *"Windows protected your PC"*, click **More info → Run anyway** (the app isn't code-signed). It runs in the tray and drops reminders over your desktop. |
| **Android** | Open the [web app](https://rifqashajiaa25.github.io/HOLLPEKER/) in **Chrome** → **⋮** menu → **Add to Home screen / Install app**. It then opens like a normal app and works offline. Reminders pop up while the app is open; Android pauses web apps in the background, so anything missed is listed under **Alerts** when you reopen it. |
| **iPhone / iPad** | Open the [web app](https://rifqashajiaa25.github.io/HOLLPEKER/) in **Safari** → **Share** → **Add to Home Screen**. Reminders pop up while the app is open. |
| **Any computer** | Just open the [web app](https://rifqashajiaa25.github.io/HOLLPEKER/), with no install needed. Reminders work while the tab is open, even in the background. |

## Features
- **Three animated presenters**:
  - **Kai & Mochi** walk in and wave.
  - **Pinky** rises from the taskbar and smiles.
  - **Lia** grips the edge of the screen and peeks in, blinking and tilting her head. She also visits now and then.
  - All of them are layered, hand-cut character images animated with requestAnimationFrame and the Web Animations API.
- **Over the real desktop** (desktop app): reminders appear on a transparent, click-through, always-on-top window.
  The app keeps running in the tray, starts with the computer and catches up after sleep.
- **Reminders**: at set times, or "every N minutes" between two hours on chosen days. Quick-add presets, quiet hours and snooze.
- **Customize**: choose a character or upload your own photo, then set size, swing, position, colours and read-aloud.
- **Alerts history**: every reminder is listed as delivered, done, snoozed or missed, with unread badges.
- **Works offline**: a service worker caches the app shell. The phone apps use the OS's own scheduled notifications,
  so reminders arrive even when the app is closed.
- **Your name, your way**: the greeting uses the name you choose, and you can edit it right on the home screen.
- **Optional anonymous usage stats** with a private admin dashboard (see [Usage stats](#usage-stats-optional)).

## Tech
- **Front end:** HTML, CSS and vanilla JavaScript, with **no framework and no build step** (`web/`).
- **Desktop:** Electron 45: tray, autostart, overlay window, hardened as described in [Security](#security).
- **Mobile:** Capacitor 8 with Local Notifications.
- **Stats:** Firebase anonymous auth plus Firestore over plain REST (no Firebase SDK), batched and sent when online.
- **Graphics:** character layers cut with rembg, upscaled with EDSR, then animated with CSS transforms, clip-paths and WAAPI.

## Run it
```bash
npm install
npm run web        # web app at http://localhost:5173
npm run desktop    # desktop app (Electron)
npm run dist:win   # Windows installer → dist/
```
**Phones** (needs Xcode / Android Studio): `npm run cap:add:ios` then `npm run ios`, or `npm run cap:add:android` then `npm run android`.
After changing anything in `web/`, run `npx cap sync` before rebuilding the phone apps.

### Publish it with GitHub Pages
The included workflow (`.github/workflows/pages.yml`) publishes `web/` on every push to `main`:
1. Repo **Settings → Pages → Source: GitHub Actions**.
2. Repo **Settings → Secrets and variables → Actions → New repository secret**: add `FIREBASE_API_KEY` and
   `FIREBASE_PROJECT_ID` (optional, turns on usage counting on the live site).
3. Push, or run the workflow from the **Actions** tab. The app is live at `https://<user>.github.io/<repo>/`.

The Windows app can be shared as a zip on the repo's **Releases** page.

## Usage stats (optional)
Counting is **off** until you add your own Firebase project. Each device gets a random anonymous ID. Names, emails,
reminder text and photos are never sent, and users can switch counting off in **Settings → Privacy**.

1. Follow **[FIREBASE-SETUP.md](FIREBASE-SETUP.md)** (about 10 minutes, free plan).
2. Copy `web/js/firebase-config.example.js` to `web/js/firebase-config.js` and add your keys. That file is git-ignored.
3. Open `admin/dashboard.html` to see total users, daily and weekly active users, new users per day, users by platform,
   and how many reminders were shown, done and snoozed.

![Stats dashboard (demo data)](docs/screenshots/dashboard-demo.webp)

## Security
| Area | What WebDrop does |
|---|---|
| **Secrets** | No secrets in the repo. Firebase settings live in a git-ignored file; an example file is committed instead. The web API key only identifies the project. Access is enforced by the Firestore rules, and the key can be limited to the three APIs it needs. |
| **Authentication** | On-device accounts use PBKDF2-SHA-256 (150,000 iterations, random salt). Passwords are never stored or sent. Stats use Firebase anonymous auth. |
| **Database** | [`firestore.rules`](firestore.rules): each install may write **only its own** records and only known fields with checked types. Counters can only grow, by at most a small amount per write, so stats can't be inflated. Nobody can delete, and **only the admin account can read**. |
| **Admin page** | The dashboard is not part of the shipped app. Signing in uses Firebase email/password, and the rules refuse every other account. The token stays in the tab's session storage. |
| **XSS** | All user text is HTML-escaped before rendering. Imported backup files are validated: photos must be real `data:image/…` values, colours must be hex, and text is length-capped. |
| **Security headers** | A strict **Content-Security-Policy** on every page: no inline scripts, no `eval`, no plugins, and network access limited to the Firebase endpoints. `no-referrer` policy. |
| **Desktop app** | `contextIsolation`, `sandbox` and no Node in pages. Navigation away, new windows, webviews and permission requests are blocked. Every IPC message is checked to come from the app's own files. Network access is only to the three Firebase hosts. |
| **Privacy** | Stats are anonymous and opt-out. Automated test browsers are never counted. Everything else stays on the device. |
| **Dependencies** | Kept current. `npm audit` reports **0 vulnerabilities**. |

Found a problem? See [SECURITY.md](SECURITY.md).

## Project layout
```
web/                 the app (no build step)
  js/app.js            screens, settings, reminders UI
  js/schedule.js       turns reminder rules into exact times
  js/buddy.js          Kai & Mochi presenter
  js/peek.js           Pinky (taskbar) presenter
  js/sidepeek.js       Lia (side-peek) presenter + "visits" scheduler
  js/drop.js           routes a reminder to the right presenter
  js/pressure.js       opening-screen title effect
  js/platform.js       notifications: web / Electron / Capacitor
  js/store.js          offline storage + on-device accounts
  js/stats.js          anonymous, offline-first usage counting
  sw.js                offline cache + notification buttons
  overlay.html         transparent desktop overlay (Electron)
electron/            desktop shell: tray, autostart, overlay window, IPC
admin/dashboard.html private stats dashboard (not shipped)
firestore.rules      database security rules
```

## Credits
- Character art: **Lia** was generated with **ChatGPT** (OpenAI) and then cut into animation layers
  (body, blinking eyes, gripping fingers) for WebDrop.
- Opening-screen title: a plain-JavaScript port of **Text Pressure** from [React Bits](https://reactbits.dev) by David Haz
  (MIT + Commons Clause), originally a CodePen by Juan Fuentes. It is used inside WebDrop only (`web/js/pressure.js`).
- Pinky's speech bubble: a port of the default **BlurText** effect from React Bits (same licence), in `web/js/peek.js`.
- Font: **Roboto Flex** (SIL Open Font License, `web/fonts/OFL-RobotoFlex.txt`).
