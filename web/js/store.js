/* WebDrop — local, offline-first storage and on-device accounts.
   Everything lives on the device, so the app works with no network at all. */
(function (root) {
  const P = 'webdrop:';

  function get(key, fallback) {
    try {
      const v = localStorage.getItem(P + key);
      return v == null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function set(key, value) {
    try { localStorage.setItem(P + key, JSON.stringify(value)); return true; }
    catch (e) { console.warn('WebDrop: storage write failed', e); return false; }
  }
  function del(key) { try { localStorage.removeItem(P + key); } catch (e) { /* ignore */ } }

  const enc = s => new TextEncoder().encode(s);
  const hex = buf => Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');

  async function hashPassword(password, salt) {
    if (root.crypto && crypto.subtle) {
      const key = await crypto.subtle.importKey('raw', enc(password), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: enc(salt), iterations: 150000, hash: 'SHA-256' }, key, 256);
      return 'pbkdf2$' + hex(bits);
    }
    // Insecure-context fallback (e.g. plain http on a LAN): still never store the raw password.
    let h = 2166136261;
    const s = salt + ':' + password;
    for (let r = 0; r < 5000; r++) for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i) + r; h = Math.imul(h, 16777619) >>> 0; }
    return 'fnv$' + h.toString(16);
  }

  function randomId(n = 12) {
    const a = new Uint8Array(n);
    (root.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach((_, i) => (a[i] = Math.random() * 256));
    return hex(a);
  }

  const users = () => get('users', {});

  async function register({ name, email, password }) {
    name = (name || '').trim(); email = (email || '').trim().toLowerCase();
    if (name.length < 2) throw new Error('Please enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Please enter a valid email.');
    if ((password || '').length < 6) throw new Error('Password needs at least 6 characters.');
    const all = users();
    if (all[email]) throw new Error('An account with this email already exists on this device.');
    const salt = randomId(16);
    all[email] = { id: 'u_' + randomId(6), name, email, salt, hash: await hashPassword(password, salt), created: Date.now() };
    set('users', all);
    set('session', email);
    return publicUser(all[email]);
  }

  async function login({ email, password }) {
    email = (email || '').trim().toLowerCase();
    const u = users()[email];
    if (!u || (await hashPassword(password || '', u.salt)) !== u.hash) throw new Error('Email or password is incorrect.');
    set('session', email);
    return publicUser(u);
  }

  function guest() {
    set('session', '__guest');
    return { id: 'guest', name: get('guestName', ''), email: '', guest: true };
  }

  function current() {
    const s = get('session', null);
    if (!s) return null;
    if (s === '__guest') return { id: 'guest', name: get('guestName', ''), email: '', guest: true };
    const u = users()[s];
    return u ? publicUser(u) : null;
  }

  function updateProfile(email, patch) {
    if (!email) { set('guestName', (patch.name || '').trim()); return current(); }   // guest
    const all = users();
    if (!all[email]) return null;
    if (patch.name && patch.name.trim().length >= 2) all[email].name = patch.name.trim();
    set('users', all);
    return publicUser(all[email]);
  }

  function logout() { del('session'); }
  const publicUser = u => ({ id: u.id, name: u.name, email: u.email, guest: false });

  root.WD = root.WD || {};
  root.WD.store = { get, set, del, register, login, guest, current, logout, updateProfile, randomId };
})(window);
