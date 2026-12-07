# WebDrop: reminders that hang around 🕸️

### ▶ [Try it in your browser](https://rifqashajiaa25.github.io/HOLLPEKER/) &nbsp;·&nbsp; ⬇ [Download for Windows](https://github.com/RifqaShajiaa25/HOLLPEKER/releases/latest/download/WebDrop-Windows.zip) &nbsp;·&nbsp; 📱 [Download for Android](https://github.com/RifqaShajiaa25/HOLLPEKER/releases/latest/download/WebDrop-Android.apk)

WebDrop is a reminder app where an animated character delivers each reminder: *"Time to drink water! 💧"*.
Kai & Mochi walk in and wave, Pinky pops up on the taskbar and smiles, and Lia leans in from the edge of the screen.
You tap **Done** or **Snooze** right in their speech bubble.

One plain-JavaScript codebase runs as a **web app / PWA**, a **Windows · macOS · Linux desktop app** (Electron), and an
**Android app** (Capacitor) where the character appears **over whatever app you're using**. It works fully offline.

| | |
|---|---|
| ![Kai & Mochi deliver a reminder](docs/screenshots/drop-kai.webp) | ![Pinky stands on the taskbar](docs/screenshots/drop-pinky.webp) |
| ![Lia leans in from the side of the screen](docs/screenshots/drop-lia.webp) | ![Opening screen with the Text Pressure title](docs/screenshots/splash.webp) |
| ![Customize: pick a character or upload a photo](docs/screenshots/customize.webp) | ![Phone layout](docs/screenshots/phone.webp) |

## Get the app
| Device | How |
|---|---|
| **Windows 10 / 11** | [Download WebDrop-Windows.zip](https://github.com/RifqaShajiaa25/HOLLPEKER/releases/latest/download/WebDrop-Windows.zip), right-click → **Extract all**, open the folder and run **WebDrop.exe**. If Windows shows *"Windows protected your PC"*, click **More info → Run anyway** (the app isn't code-signed). It runs in the tray and drops reminders over your desktop. |
| **Android 8 or newer** | [Download WebDrop-Android.apk](https://github.com/RifqaShajiaa25/HOLLPEKER/releases/latest/download/WebDrop-Android.apk) on the phone and open it. If asked, allow your browser to **install unknown apps**; if Play Protect warns about an unknown developer, tap **More details → Install anyway** (the app isn't on the Play Store). Open WebDrop, allow notifications, then switch on **Display over other apps** when asked (or in **Settings → Over other apps**). At reminder time the character pops up over whatever app you're using, even when WebDrop is closed. Without that permission you still get a normal notification, and tapping it plays the character. |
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
- **Over other apps** (Android app): at reminder time an exact alarm wakes the app and the same characters appear in a
  transparent window on top of whatever app is open. Done and Snooze tapped there are saved and synced into the app the
  next time it opens. Alarms are set again after a restart.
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
- **Mobile:** Capacitor 8 with Local Notifications, plus a small native Android plugin (Java) for the over-other-apps
  window: `AlarmManager` exact alarms, a `TYPE_APPLICATION_OVERLAY` window and a WebView that runs the same overlay page as
  the desktop app.
- **Stats:** Firebase anonymous auth plus Firestore over plain REST (no Firebase SDK), batched and sent when online.
- **Graphics:** character layers cut with rembg, upscaled with EDSR, then animated with CSS transforms, clip-paths and WAAPI.

## Run it
```bash
npm install
npm run web        # web app at http://localhost:5173
npm run desktop    # desktop app (Electron)
npm run dist:win   # Windows installer → dist/
```
**Android** (needs the Android SDK, or Android Studio): `npx cap sync android`, then `cd android && ./gradlew assembleDebug`.
The APK is written to `android/app/build/outputs/apk/debug/`. `npm run android` opens the project in Android Studio instead.
After changing anything in `web/`, run `npx cap sync` before rebuilding. (iPhone: `npm run cap:add:ios` then `npm run ios`;
iOS doesn't allow drawing over other apps, so there it uses notifications only.)

### Publish it with GitHub Pages
The included workflow (`.github/workflows/pages.yml`) publishes `web/` on every push to `main`:
1. Repo **Settings → Pages → Source: GitHub Actions**.
2. Repo **Settings → Secrets and variables → Actions → New repository secret**: add `FIREBASE_API_KEY` and
   `FIREBASE_PROJECT_ID` (optional, turns on usage counting on the live site).
3. Push, or run the workflow from the **Actions** tab. The app is live at `https://<user>.github.io/<repo>/`.

The Windows zip and the Android APK are shared on the repo's **Releases** page.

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
| **Android app** | The over-other-apps window only loads WebDrop's own bundled `overlay.html` (same strict CSP), can't navigate anywhere else, and its JavaScript bridge exposes just two calls: Done/Snooze and close. File and content access are off. Permissions are only what the features need: notifications, exact alarms, start after restart, display over other apps. The release signing key is kept out of the repo. |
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
  js/platform.js       notifications: web / Electron / Capacitor (+ Android overlay)
  js/store.js          offline storage + on-device accounts
  js/stats.js          anonymous, offline-first usage counting
  sw.js                offline cache + notification buttons
  overlay.html         transparent overlay page (desktop app and Android app)
electron/            desktop shell: tray, autostart, overlay window, IPC
android/             Android app (Capacitor) + native over-other-apps plugin
  app/src/main/java/com/webdrop/reminders/
    OverlayPlugin.java   JS ↔ native: permission, schedule, test, queued taps
    OverlayStore.java    exact alarms + Done/Snooze queue
    OverlayReceiver.java fires at reminder time / re-arms after restart
    OverlayWindow.java   transparent window running web/overlay.html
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
