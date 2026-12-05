/* WebDrop — anonymous user counting with Firebase (no SDK, plain REST, offline-first).
   - Each install signs in with Firebase Anonymous Auth: a random ID, no name/email/password.
   - Once per day (when online) it records "active today" plus a few counters in Firestore.
   - Offline? Nothing breaks: counts wait on the device and are sent when the network is back.
   - Turned on only when web/js/firebase-config.js has your apiKey + projectId, and the user
     has not switched it off in Settings. Reminder text, names and photos are never sent. */
(function (root) {
  const KEY = 'webdrop:stats';
  const cfg = () => root.WD_FIREBASE || {};
  // automated test browsers (Playwright, Selenium…) set navigator.webdriver: never count them as users,
  // except against a local emulator (authHost set), which is how the counting itself is tested
  const robot = () => !!(root.navigator && navigator.webdriver) && !cfg().authHost;
  const configured = () => !!(cfg().apiKey && cfg().projectId) && !robot();
  const AUTH = () => cfg().authHost || 'https://identitytoolkit.googleapis.com';
  const TOKEN = () => cfg().tokenHost || 'https://securetoken.googleapis.com';
  const FS = () => cfg().firestoreHost || 'https://firestore.googleapis.com';
  const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  let st = load(), info = { platform: 'web', version: '' }, enabled = true, busy = false, lastTry = 0, timer = null;
  function load() { try { return Object.assign({ pending: {} }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { return { pending: {} }; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage full or blocked */ } }

  // The desktop app sends requests from its main process (no browser CORS limits on file://).
  async function http(url, body, token) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const bridge = root.electronAPI && root.electronAPI.http;
    if (bridge) {
      const r = await bridge({ url, method: 'POST', headers, body: JSON.stringify(body) });
      if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status));
      return r.json;
    }
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  async function token() {
    const now = Date.now();
    if (st.idToken && st.exp > now + 60000) return st.idToken;
    if (st.refreshToken) {
      try {
        const r = await http(`${TOKEN()}/v1/token?key=${encodeURIComponent(cfg().apiKey)}`, { grant_type: 'refresh_token', refresh_token: st.refreshToken });
        st.idToken = r.id_token; st.refreshToken = r.refresh_token; st.uid = r.user_id; st.exp = now + (+r.expires_in || 3600) * 1000; save();
        return st.idToken;
      } catch (e) { /* refresh token revoked: make a new anonymous user */ }
    }
    const r = await http(`${AUTH()}/v1/accounts:signUp?key=${encodeURIComponent(cfg().apiKey)}`, { returnSecureToken: true });
    st.idToken = r.idToken; st.refreshToken = r.refreshToken; st.uid = r.localId; st.exp = now + (+r.expiresIn || 3600) * 1000;
    st.firstDay = st.firstDay || day(); save();
    return st.idToken;
  }

  function os() {
    const u = (root.navigator && navigator.userAgent) || '';
    return /android/i.test(u) ? 'Android' : /iphone|ipad|ipod/i.test(u) ? 'iOS' : /windows/i.test(u) ? 'Windows' : /mac os/i.test(u) ? 'macOS' : /linux/i.test(u) ? 'Linux' : 'Other';
  }

  /** send what is waiting (at most once per 10 min unless it is a new day) */
  async function flush(force) {
    if (!enabled || !configured() || busy) return false;
    if (root.navigator && navigator.onLine === false) return false;
    const today = day(), pend = st.pending || {}, has = Object.values(pend).some(n => n > 0);
    if (!force && st.lastDay === today && !has) return false;
    if (!force && Date.now() - lastTry < 10 * 60000 && st.lastDay === today) return false;
    busy = true; lastTry = Date.now();
    try {
      const tok = await token(), pid = cfg().projectId, base = `projects/${pid}/databases/(default)/documents`;
      const newDay = st.lastDay !== today;
      // at most 500 of each per write (the security rules refuse bigger jumps); the rest goes next time
      const sent = {}; Object.keys(pend).forEach(k => { sent[k] = Math.min(pend[k] || 0, 500); });
      const writes = [{
        update: { name: `${base}/installs/${st.uid}`, fields: {
          platform: { stringValue: info.platform }, os: { stringValue: os() }, version: { stringValue: info.version },
          firstDay: { stringValue: st.firstDay || today }, lastDay: { stringValue: today }, lastSeen: { timestampValue: new Date().toISOString() } } },
        updateMask: { fieldPaths: ['platform', 'os', 'version', 'firstDay', 'lastDay', 'lastSeen'] },
        updateTransforms: [
          { fieldPath: 'daysActive', increment: { integerValue: String(newDay ? 1 : 0) } },
          ...['done', 'snooze', 'drops'].map(k => ({ fieldPath: k, increment: { integerValue: String(sent[k] || 0) } })),
        ],
      }];
      if (newDay) writes.push({ update: { name: `${base}/days/${today}/active/${st.uid}`, fields: { platform: { stringValue: info.platform }, at: { timestampValue: new Date().toISOString() } } } });
      await http(`${FS()}/v1/${base}:commit`, { writes }, tok);
      // success: keep anything that was counted while we were sending
      Object.keys(sent).forEach(k => { st.pending[k] = Math.max(0, (st.pending[k] || 0) - sent[k]); });
      st.lastDay = today; st.lastOk = Date.now(); save();
      return true;
    } catch (e) {
      return false;                        // offline / not set up yet — try again later
    } finally { busy = false; }
  }

  function start(o) {
    info = Object.assign(info, o || {});
    enabled = !(o && o.enabled === false);
    if (timer) return;
    setTimeout(() => flush(), 3000);
    timer = setInterval(() => flush(), 30 * 60000);
    if (root.addEventListener) root.addEventListener('online', () => setTimeout(() => flush(true), 1500));
  }
  function bump(k) { st.pending[k] = (st.pending[k] || 0) + 1; save(); }
  function setEnabled(on) { enabled = !!on; if (on) flush(true); }
  function status() { return { configured: configured(), enabled, uid: st.uid || null, lastDay: st.lastDay || null, lastOk: st.lastOk || null, pending: Object.assign({}, st.pending) }; }

  root.WD = root.WD || {};
  root.WD.stats = { start, bump, flush, setEnabled, status };
})(window);
