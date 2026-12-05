# Turn on user counting (Firebase) — 10 minutes, free

WebDrop already has the counting built in. It stays **off** until you add your own Firebase keys.
Each install gets a random anonymous ID — no names, emails, reminder text or photos are ever sent.
The app works fully offline; counts are sent the next time the device is online.

## 1. Create the Firebase project
1. Go to **https://console.firebase.google.com** and sign in with a Google account.
2. Click **Create a project** (or **Add project**), name it `WebDrop`, click Continue.
3. Google Analytics: you can turn it **off**. Click **Create project**, then **Continue**.

## 2. Turn on anonymous sign-in
1. Left menu → **Build → Authentication** → **Get started**.
2. **Sign-in method** tab → click **Anonymous** → switch **Enable** on → **Save**.

## 3. Create the database
1. Left menu → **Build → Firestore Database** → **Create database**.
2. Pick a location near your users (e.g. `asia-south1` for India) → Next.
3. Choose **Start in production mode** → **Create**.
4. Open the **Rules** tab, delete everything there, paste the whole content of the file
   `firestore.rules` (in this project folder) and click **Publish**.
   These rules let each device write only its own counter (with checked values that can only go up a
   little at a time), and only your admin account can read anything. If you are setting up your own copy, put your own
   admin UID into `isAdmin()` in that file (see step 6).

## 4. Get your two keys
1. Click the ⚙️ gear (top left) → **Project settings** → **General**.
2. Under **Your apps** click the **</>** (Web) icon, name it `WebDrop`, click **Register app**
   (don't tick Firebase Hosting).
3. You'll see a `firebaseConfig` block. You only need two values: **apiKey** and **projectId**.
   (They are not secret — it's normal for them to be inside apps.)

## 5. Put the keys in the app
Copy `web/js/firebase-config.example.js` to `web/js/firebase-config.js` (same folder) and fill them in.
`firebase-config.js` is listed in `.gitignore`, so your project's settings never end up in the public repo:
```js
window.WD_FIREBASE = {
  apiKey: 'AIzaSy...your key...',
  projectId: 'webdrop-12345',
};
```
- **Website:** upload the updated file — done.
- **Windows / phone apps:** rebuild them (`npm run dist:win`, `npm run cap:sync`), or just send the two
  values to your developer to rebuild.

## 6. See your numbers — the stats dashboard
Open **`admin/dashboard.html`** in your browser (double-click it) and sign in. It shows:
total users, active today / 7 days / 30 days, new users per day, users per platform, and
**Reminders shown**, **Marked done** and **Snoozed** across all users.

One-time setup so only *you* can read the numbers:
1. Firebase console → **Authentication** → **Sign-in method** → **Add new provider** → turn on **Email/Password**.
2. **Authentication** → **Users** → **Add user** → type your email and a password. (This is your admin
   login; app users never get one.)
3. Copy that user's **User UID** from the list.
4. Open `firestore.rules`, put that UID inside `isAdmin()` (replacing the one there), then paste the whole file into
   Firestore → **Rules** → **Publish**.
5. Open `admin/dashboard.html` again and sign in with that email and password.

The `admin/` folder is not part of the app — don't upload it to your public website. Even if someone
gets the file, they can't sign in without your password, and the rules refuse every other account.

**Extra protection (recommended):** Google Cloud console → **APIs & Services → Credentials** → click your
"Browser key" → **API restrictions** → *Restrict key* → tick only **Identity Toolkit API**, **Token Service API**
and **Cloud Firestore API** → Save. Then the key can't be used for any other Google service.

### Or look in the Firebase console directly
| What | Where in the Firebase console |
|---|---|
| **Total users** (installs) | Authentication → **Users** (each row = one device) |
| **Active today / any day** | Firestore → `days` → pick the date → `active` (each doc = one active device) |
| Per-device details (platform, OS, days active, Done/Snooze totals) | Firestore → `installs` |
| Users on a platform | Firestore → `installs` → **Query builder** → filter `platform == desktop` (or `web`, `native`) |

**Cost:** the free (Spark) plan is plenty — each device writes about 1–2 small records per day
(free limit: 20,000 writes/day).

Users can switch counting off any time in **Settings → Privacy → Anonymous usage count**.
