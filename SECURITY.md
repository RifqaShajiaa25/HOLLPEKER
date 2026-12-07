# Security policy

If you find a security problem in WebDrop, please **don't open a public issue**.
Use GitHub's **"Report a vulnerability"** button (Security tab of this repository) to report it privately.
Include the steps to reproduce it and what an attacker could do with it.

## Scope
- The web app (`web/`), the desktop app (`electron/`), the Android app (`android/`) and the Firestore rules (`firestore.rules`).
- The stats dashboard (`admin/dashboard.html`).

## How the app is protected
See the **Security** section of the [README](README.md#security).

## If you run your own copy
- Keep `web/js/firebase-config.js` out of git (it already is in `.gitignore`).
- Put **your own** admin UID in `isAdmin()` in `firestore.rules`, then publish the rules.
- In Google Cloud console, restrict your browser API key to Identity Toolkit, Token Service and Cloud Firestore.
- Use a strong, unique password for the admin account.
- Keep your Android signing key (`.jks`) and its password private; never commit them.
