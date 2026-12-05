/* WebDrop — Firebase settings for anonymous user counting (optional).
   1. Copy this file to firebase-config.js (same folder). firebase-config.js is git-ignored.
   2. Fill in the two values from Firebase console → Project settings → General → Your apps → Web app.
   Leave the file out (or the values empty) and WebDrop works exactly the same, just without counting.
   These values identify your Firebase project; they are not passwords. The Firestore security
   rules in firestore.rules are what protect the data. See FIREBASE-SETUP.md. */
window.WD_FIREBASE = {
  apiKey: '',
  projectId: '',
};
