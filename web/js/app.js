/* WebDrop — application UI */
(function () {
  'use strict';
  const { store: S, schedule: SCH, platform: P, sound: SND, mascot: M } = window.WD;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const MIN = 60000;
  const VERSION = '1.0.0';

  let user = null, data = null, view = 'home', deferredInstall = null, countdownTimer = null, activeDrop = null, previewDrop = null;

  // ------------------------------------------------------------------ data
  const rid = () => 'r_' + S.randomId(5);
  const defaults = () => ({
    reminders: [
      { id: rid(), emoji: '💧', title: 'Drink water', message: 'Time to drink water! 💧', type: 'interval', every: 60, from: '09:00', to: '21:00', days: [], enabled: true },
      { id: rid(), emoji: '🧘', title: 'Stretch break', message: 'Stand up and stretch! 🕸️', type: 'times', times: ['11:00', '16:00'], days: [1, 2, 3, 4, 5], enabled: true },
      { id: rid(), emoji: '🌙', title: 'Bedtime', message: 'Phone down. Heroes need sleep too 🌙', type: 'times', times: ['22:30'], days: [], enabled: false },
    ],
    oneoffs: [],
    character: { preset: 'kai', image: null, uploads: [], name: 'Kai & Mochi', size: 120, v: 3, swing: 1, thread: '#e8f1ff', bubble: '#ffffff', bubbleInk: '#0b1020', position: 'right', flip: false, round: false, voice: false },
    settings: { sound: true, vibrate: true, theme: 'dark', quiet: { on: false, from: '23:00', to: '07:00' }, showFor: 8, snooze: 10, overlay: true, autostart: true, stats: true, peeks: true },
    inbox: [], done: {}, lastSeen: Date.now(),
  });

  function load() {
    const d = defaults(), saved = S.get('data:' + user.id, null);
    data = saved ? Object.assign(d, saved, {
      character: Object.assign(d.character, saved.character),
      settings: Object.assign(d.settings, saved.settings, { quiet: Object.assign(d.settings.quiet, (saved.settings || {}).quiet) }),
    }) : d;
    if (!data.character.v) { // move old installs to the new realistic default hero
      if (!data.character.image && data.character.preset === 'webby') Object.assign(data.character, { preset: 'vantage', name: 'Vantage' });
      data.character.v = 2;
    }
    if (data.character.v < 3) { // Kai & Mochi is the new default character
      if (!data.character.image && data.character.preset === 'vantage') Object.assign(data.character, { preset: 'kai', name: 'Kai & Mochi' });
      data.character.v = 3;
    }
    if (data.character.preset === 'mira' && data.character.name === 'Mira') data.character.name = 'Pinky';   // renamed
    clean(data);
  }
  // Keep only well-formed values, so a hand-edited or malicious backup file can't inject markup or scripts.
  const IMG = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/, COLOR = /^#[0-9a-f]{3,8}$/i;
  function clean(d) {
    const c = d.character, def = defaults().character;
    if (c.image && !IMG.test(c.image)) c.image = null;
    c.uploads = (Array.isArray(c.uploads) ? c.uploads : []).filter(u => typeof u === 'string' && IMG.test(u)).slice(0, 4);
    if (!M.PRESETS[c.preset]) c.preset = def.preset;
    c.name = String(c.name || def.name).slice(0, 40);
    ['thread', 'bubble', 'bubbleInk'].forEach(k => { if (!COLOR.test(c[k] || '')) c[k] = def[k]; });
    const str = (v, n) => String(v == null ? '' : v).slice(0, n);
    ['reminders', 'oneoffs', 'inbox'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
    d.reminders.concat(d.oneoffs).forEach(x => { x.title = str(x.title, 80); x.message = str(x.message, 200); x.emoji = str(x.emoji, 8); });
    d.inbox.forEach(x => { x.title = str(x.title, 80); x.body = str(x.body, 200); x.emoji = str(x.emoji, 8); });
    return d;
  }
  function saveName() {
    const i = $('#nameIn'); if (!i) return;
    const n = i.value.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (n === user.name) return;
    user = S.updateProfile(user.email, { name: n }) || user;
    toast(n ? `Nice to meet you, ${n.split(' ')[0]}!` : 'Name removed'); refreshIf('settings');
  }
  function save() {
    if (!S.set('data:' + user.id, data)) toast('Storage is full — remove an uploaded character.');
  }
  const allRules = () => data.reminders.concat(data.oneoffs);

  function syncSchedule() {
    const horizon = P.kind === 'desktop' ? 7 : 4;
    const limit = P.kind === 'native' ? 60 : 400;
    P.sync(SCH.upcoming(allRules(), Date.now(), horizon, limit, data.settings).map(x => { const k = ruleChar(x.reminderId); return k ? Object.assign({}, x, { char: k }) : x; }), overlayPayload());
  }
  function commit() { save(); syncSchedule(); visits(); }
  // Lia sometimes leans in from the left edge, Pinky pops up on the taskbar, to say hi
  function visits() {
    if (!WD.side || !data) return;
    const c = data.character, k = !c.image && (M.PRESETS[c.preset] || {}).kind;
    const char = k === 'side' ? c.preset : k === 'peek' ? 'mira' : null;
    if (!char || data.settings.peeks === false) return WD.side.visits(null);
    if (WD.side._char === char) return;
    WD.side._char = char;
    WD.side.visits({ char, show: char === 'mira' && WD.peek ? () => WD.peek({ ambient: true }) : null, first: 7000, min: 35000, max: 80000, enabled: () => !!data && data.settings.peeks !== false });
  }

  const charSrc = (c = data.character) => c.image || M.url(c.preset);
  // built-in heroes are posable (they act); uploaded photos use the classic swing
  const charFigure = (c = data.character) => {
    const p = !c.image && M.PRESETS[c.preset];
    if (!p) return null;
    if (p.kind === 'buddy' || p.kind === 'peek') return { kind: p.kind };
    if (p.kind === 'side') return { kind: 'side', char: c.preset };
    return p.kind === 'hero' ? Object.assign({}, p.colors) : null;
  };
  /** the character a reminder uses: '' = your default, a preset key, or 'upl:N' (an uploaded photo) */
  function ruleChar(id) { const r = id && allRules().find(x => x.id === id); return (r && r.character) || ''; }
  function charByKey(k) {
    const c = data.character;
    if (!k) return c;
    if (k.startsWith('upl:')) { const u = c.uploads[+k.slice(4)]; return u ? Object.assign({}, c, { image: u, name: c.name }) : c; }
    const p = M.PRESETS[k]; return p ? Object.assign({}, c, { preset: k, image: null, name: p.name, round: false }) : c;
  }
  const charOf = o => charByKey(ruleChar(o && o.reminderId));
  function overlayPayload() {
    const c = data.character;
    const chars = {};
    allRules().forEach(r => { if (r.character && !chars[r.character]) { const cc = charByKey(r.character); chars[r.character] = { image: charSrc(cc), figure: charFigure(cc), round: cc.round, name: cc.name }; } });
    return { chars, character: { image: charSrc(), figure: charFigure(), size: c.size, swing: c.swing, thread: c.thread, bubble: c.bubble, bubbleInk: c.bubbleInk, position: c.position, flip: c.flip, round: c.round, voice: c.voice },
      settings: { sound: data.settings.sound, overlay: data.settings.overlay, showFor: data.settings.showFor, snooze: data.settings.snooze } };
  }

  // ------------------------------------------------------------------ helpers
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2400);
  }
  const todayKey = (d = new Date()) => d.toISOString().slice(0, 10);
  const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
  const timeStr = ts => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const unread = () => data.inbox.filter(n => !n.read).length;

  function applyTheme() {
    const dark = true;   // WebDrop is designed for its dark look
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('meta[name="theme-color"]').content = dark ? '#05070f' : '#eef2fb';
  }

  function badge() {
    const n = unread(), b = $('#alertBadge');
    b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
    if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  }

  // ------------------------------------------------------------------ firing
  function addInbox(o, status) {
    if (data.inbox.some(n => n.key === o.key)) return;
    // count every reminder that reached the user (in the app, on the desktop overlay or as a phone notification)
    if (status === 'delivered' && WD.stats && !String(o.key).startsWith('test@')) WD.stats.bump('drops');
    const r = allRules().find(x => x.id === o.reminderId);
    data.inbox.unshift({ key: o.key, reminderId: o.reminderId, title: o.title, body: o.body, at: o.at, status, read: false, emoji: (r && r.emoji) || '🕸️' });
    data.inbox = data.inbox.slice(0, 200);
  }

  function setStatus(key, status) {
    const n = data.inbox.find(x => x.key === key);
    if (n) { n.status = status; n.read = true; }
  }

  function playDrop(o) {
    if (activeDrop) activeDrop.dismiss('replaced');
    const c = charOf(o), s = data.settings;
    if (s.sound) SND.thwip();
    if (s.vibrate && navigator.vibrate) navigator.vibrate([60, 40, 120]);
    if (c.voice) setTimeout(() => SND.speak(o.body || o.title), 900);
    if (pip) floatDrop(o);
    // web: drop in the moment you come back. Phone / desktop apps already delivered it (over other apps or as a
    // notification), so it is not replayed when you open the app later
    if (document.hidden) { if (P.kind === 'web') pendingDrop = o; return; }
    activeDrop = WD.drop({
      image: charSrc(c), figure: charFigure(c), title: o.title, text: o.body || o.title, container: null,
      size: c.size, swing: c.swing, thread: c.thread, bubble: c.bubble, bubbleInk: c.bubbleInk, position: c.position, flip: c.flip, round: c.round,
      duration: s.showFor * 1000,
      snoozeText: `Snoozed ⏰ I’ll be back at ${timeStr(Date.now() + s.snooze * MIN)}`, snoozeLabel: `Snooze ${s.snooze}m`,
      doneText: `Done ✓ ${(data.done[todayKey()] || 0) + 1} done today`,
      onImpact: () => { if (s.sound) SND.impact(); cameraShake(); },
      onAction: a => (a === 'snooze' ? snooze(o) : markDone(o)),
      onDone: () => { activeDrop = null; },
    });
  }

  // ---------------- floating hero (always-on-top window, keeps working when the tab is minimized)
  let pip = null, pipIdle = null, pipDrop = null, pendingDrop = null;
  const canFloat = () => 'documentPictureInPicture' in window && P.kind === 'web';

  async function openFloating() {
    if (!canFloat()) { toast('Floating hero needs Chrome or Edge on a computer'); return; }
    if (pip) { pip.focus && pip.focus(); return; }
    try { pip = await documentPictureInPicture.requestWindow({ width: 300, height: 440 }); }
    catch (e) { toast('Could not open the floating window'); return; }
    const d = pip.document;
    Array.from(document.styleSheets).forEach(ss => {
      try { const st = d.createElement('style'); st.textContent = Array.from(ss.cssRules).map(r => r.cssText).join('\n'); d.head.appendChild(st); }
      catch (e) { if (ss.href) { const l = d.createElement('link'); l.rel = 'stylesheet'; l.href = ss.href; d.head.appendChild(l); } }
    });
    d.documentElement.dataset.theme = document.documentElement.dataset.theme;
    d.title = 'WebDrop';
    d.body.className = 'pip-body';
    d.body.innerHTML = '<div class="pip-stage" id="pipStage"></div><div class="pip-bar"><span class="pip-dot"></span><span id="pipNext">On duty</span></div>';
    pipIdleShow();
    pipNextTick();
    pip.addEventListener('pagehide', () => { pip = pipIdle = pipDrop = null; refreshIf('home', 'settings'); });
    refreshIf('home', 'settings');
    toast('Floating hero is on — minimize this tab, he stays on screen');
  }

  function pipOpts(extra, c = data.character) {
    return Object.assign({ image: charSrc(c), figure: charFigure(c), container: pip.document.getElementById('pipStage'), size: Math.min(c.size, 120), swing: c.swing,
      thread: c.thread, bubble: c.bubble, bubbleInk: c.bubbleInk, position: 'center', flip: c.flip, round: c.round }, extra);
  }
  function pipIdleShow() { if (!pip) return; if (pipIdle) pipIdle.el.remove(); pipIdle = WD.drop(pipOpts({ stay: true })); }
  function pipNextTick() {
    if (!pip) return;
    const n = SCH.upcoming(allRules(), Date.now(), 8, 1, data.settings)[0], el = pip.document.getElementById('pipNext');
    if (el) el.textContent = n ? `Next: ${n.title} · ${timeStr(n.at)}` : 'No reminders scheduled';
  }
  function floatDrop(o) {
    if (!pip) return;
    if (pipIdle) { pipIdle.el.remove(); pipIdle = null; }
    if (pipDrop) pipDrop.dismiss('replaced');
    pipDrop = WD.drop(pipOpts({ title: o.title, text: o.body || o.title, position: 'right', size: Math.min(data.character.size, 96),
      duration: Math.max(12, data.settings.showFor) * 1000,
      snoozeText: `Back at ${timeStr(Date.now() + data.settings.snooze * MIN)} ⏰`, snoozeLabel: `Snooze ${data.settings.snooze}m`,
      onImpact: () => data.settings.sound && SND.impact(),
      onAction: a => (a === 'snooze' ? snooze(o) : markDone(o)),
      onDone: () => { pipDrop = null; pipIdleShow(); pipNextTick(); } }, charOf(o)));
  }
  function closeFloating() { if (pip) pip.close(); }

  function cameraShake() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = $('#shell'); if (!el || el.hidden) return;
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  }

  function markDone(o) {
    setStatus(o.key, 'done');
    const k = todayKey(); data.done[k] = (data.done[k] || 0) + 1;
    save(); badge(); refreshIf('home', 'alerts');
    toast(`Done ✓ · ${data.done[k]} done today`);
    if (WD.stats) WD.stats.bump('done');
  }

  /** at: when it comes back (set when Snooze was tapped on the Android overlay while the app was closed) */
  function snooze(o, at) {
    const mins = data.settings.snooze;
    const src = allRules().find(r => r.id === o.reminderId);
    const back = at || Date.now() + mins * MIN;
    // a snooze from the overlay that already came back while the app was closed is not repeated
    if (back > Date.now()) data.oneoffs.push({ id: 's_' + S.randomId(5), type: 'once', at: back, title: o.title, message: o.body, emoji: (src && src.emoji) || '⏰', character: (src && src.character) || '', enabled: true });
    setStatus(o.key, 'snoozed');
    commit(); badge(); refreshIf('home', 'alerts');
    toast(back > Date.now() ? `Snoozed ⏰ comes back at ${timeStr(back)}` : 'Snoozed ⏰');
    if (WD.stats) WD.stats.bump('snooze');
  }

  /** Record everything that came due since we last looked; animate fresh ones on the web. */
  function catchUp() {
    if (!data) return;
    pipNextTick();
    const now = Date.now(), from = Math.max(data.lastSeen || now, now - 3 * 86400000);
    if (now - from < 1000) return;
    const due = SCH.between(allRules(), from, now, data.settings);
    data.lastSeen = now;
    const before = data.oneoffs.length;
    data.oneoffs = data.oneoffs.filter(r => r.at > now);
    if (due.length) {
      const fresh = due.filter(o => now - o.at < 2 * MIN);
      due.forEach(o => addInbox(o, P.kind === 'web' && !fresh.includes(o) ? 'missed' : 'delivered'));
      if (fresh.length && P.kind === 'web') {
        const last = fresh[fresh.length - 1];
        playDrop(last); if (!pip) P.notify(last);
      }
      badge(); refreshIf('home', 'alerts');
    }
    if (before !== data.oneoffs.length) commit(); else save();
  }

  P.on((type, payload) => {
    if (!data) return;
    if (type === 'received') { // native, app in foreground
      const o = { key: payload.key, at: payload.at, reminderId: payload.reminderId, title: payload.title, body: payload.body };
      addInbox(o, 'delivered'); save(); badge(); playDrop(o);
    }
    if (type === 'action') {
      const it = payload.item || {};
      const o = { key: it.key, at: it.at, reminderId: it.reminderId, title: it.title, body: it.body };
      // Android can hand the same notification tap over again (e.g. reopening the app from Recents): only act once
      const seen = o.key && data.inbox.find(n => n.key === o.key);
      const answered = seen && seen.status !== 'delivered';
      if (o.key) addInbox(o, 'delivered');
      if (payload.action === 'snooze') { if (!answered) snooze(o, it.snoozeAt); }
      else if (payload.action === 'done') { if (!answered) markDone(o); }
      else {
        const fresh = !answered && !(seen && seen.played) && (!o.at || Date.now() - o.at < 12 * 3600000);
        const n = o.key && data.inbox.find(x => x.key === o.key);
        if (n) { n.played = true; n.read = true; }
        save(); badge(); go('home');
        if (o.title && fresh) { pendingDrop = null; setTimeout(() => playDrop(o), 500); }
      }
    }
  });

  // ------------------------------------------------------------------ routing
  function go(v) {
    view = v;
    $$('.nav-btn').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    clearInterval(countdownTimer);
    if (previewDrop) { previewDrop.el.remove(); previewDrop = null; }
    const el = $('#view');
    el.innerHTML = VIEWS[v]();
    el.classList.remove('view-enter'); void el.offsetWidth; el.classList.add('view-enter');
    el.scrollTop = 0;
    AFTER[v] && AFTER[v]();
    $('.fab') && $('.fab').remove();
    if (v === 'reminders') document.body.insertAdjacentHTML('beforeend', '<button class="fab" data-act="new" aria-label="New reminder" type="button">+</button>');
  }
  function refreshIf(...vs) { if (vs.includes(view)) { const st = $('#view').scrollTop; go(view); $('#view').scrollTop = st; } }

  const ICON = {
    edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  };

  // ------------------------------------------------------------------ views
  const TEMPLATES = [
    { emoji: '💧', title: 'Drink water', message: 'Time to drink water! 💧', type: 'interval', every: 60, from: '09:00', to: '21:00', days: [] },
    { emoji: '👀', title: 'Eye break', message: 'Look 20 feet away for 20 seconds 👀', type: 'interval', every: 20, from: '09:00', to: '18:00', days: [1, 2, 3, 4, 5] },
    { emoji: '🧘', title: 'Stretch', message: 'Stand up and stretch! 🕸️', type: 'interval', every: 120, from: '10:00', to: '18:00', days: [1, 2, 3, 4, 5] },
    { emoji: '💊', title: 'Medicine', message: 'Take your medicine 💊', type: 'times', times: ['09:00', '21:00'], days: [] },
    { emoji: '🚶', title: 'Walk', message: 'Quick walk — swing by outside 🚶', type: 'times', times: ['13:30'], days: [] },
  ];

  const VIEWS = {
    home() {
      const now = Date.now(), sod = new Date().setHours(0, 0, 0, 0);
      const today = SCH.between(allRules(), sod - 1, sod + 86400000 - 1, data.settings);
      const left = today.filter(o => o.at > now);
      const iosHint = /iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone && P.kind === 'web';
      return `
      <section class="hero glass">
        <div class="hero-stage" id="heroStage"></div>
        <div class="greet"><small>${greeting()}</small><h2><button class="name-btn" data-act="editName" type="button" title="Change your name">${user.name ? esc(user.name.split(' ')[0]) : 'Hi there'} 👋</button></h2>${user.name ? '' : '<button class="add-name" data-act="editName" type="button">✎ Add your name</button>'}</div>
        <div>
          <div class="next-label">Next drop-in</div>
          <div class="next-title" id="nextTitle">—</div>
          <div class="countdown" id="countdown">--:--</div>
          <div class="hero-actions">
            <button class="btn primary" data-act="test" type="button">🕸️ Drop test</button>
            <button class="btn" data-go="reminders" type="button">My reminders</button>
            ${canFloat() ? `<button class="btn blue" data-act="${pip ? 'unfloat' : 'float'}" type="button">${pip ? '✕ Close floating hero' : '🪟 Float on screen'}</button>` : ''}
          </div>
        </div>
      </section>
      <div class="stats">
        <div class="stat glass"><b>${data.reminders.filter(r => r.enabled).length}</b><span>Active</span></div>
        <div class="stat glass"><b>${left.length}</b><span>Left today</span></div>
        <div class="stat glass"><b>${data.done[todayKey()] || 0}</b><span>Done today</span></div>
      </div>
      ${deferredInstall ? `<div class="install-banner glass card"><p><b>Install WebDrop</b><br><span class="muted">Get it on your home screen — works offline.</span></p><button class="btn blue sm" data-act="install" type="button">Install</button></div>` : ''}
      ${canFloat() && !pip && !/Mobi|Android/i.test(navigator.userAgent) ? `<div class="install-banner glass card float-banner"><div class="fb-ico">🪟</div><p><b>Want him to drop in while you work?</b><br><span class="muted">Browsers can’t draw over other apps, so turn on the <b>floating hero</b>: a small window that stays on top even when this tab is minimized. For drops right over your whole desktop, use the WebDrop desktop app.</span></p><button class="btn blue sm" data-act="float" type="button">Float on screen</button></div>` : ''}
      ${iosHint ? `<div class="install-banner glass card"><p><b>Add to Home Screen</b><br><span class="muted">Tap Share ⎋ then “Add to Home Screen” to use WebDrop like an app.</span></p></div>` : ''}
      <div class="grid2">
        <div class="card glass"><h3>Quick add</h3><div class="chips">
          ${TEMPLATES.map((t, i) => `<button class="chip" data-act="quick" data-i="${i}" type="button">${t.emoji} ${esc(t.title)}</button>`).join('')}
        </div></div>
        <div class="card glass"><h3>Coming up today</h3><div class="list-mini">
          ${left.length ? left.slice(0, 5).map(o => `<div class="item"><span class="time-pill">${timeStr(o.at)}</span><span>${esc(o.title)}</span></div>`).join('')
            : '<p class="muted" style="margin:0">Nothing else today — enjoy the swing. 🕸️</p>'}
        </div></div>
      </div>`;
    },

    reminders() {
      const list = data.reminders;
      return `
      <div class="page-head"><div><h1>Reminders</h1><p>${list.filter(r => r.enabled).length} of ${list.length} active</p></div>
        <button class="btn primary sm" data-act="new" type="button">+ New</button></div>
      ${list.length ? list.map(r => `
        <div class="rem glass${r.enabled ? '' : ' off'}">
          <div class="rem-ico">${esc(r.emoji || '🕸️')}${r.character ? `<img class="rem-char" src="${charSrc(charByKey(r.character))}" alt="" title="${esc(charByKey(r.character).name)}">` : ''}</div>
          <div class="rem-main"><b>${esc(r.title)}</b><span>${esc(SCH.describe(r))}</span></div>
          <label class="switch" title="On / off"><input type="checkbox" data-toggle="${r.id}" ${r.enabled ? 'checked' : ''} aria-label="Enable ${esc(r.title)}"><i></i></label>
          <button class="icon-btn" data-edit="${r.id}" aria-label="Edit" type="button">${ICON.edit}</button>
        </div>`).join('')
        : `<div class="empty glass card"><img src="${charSrc()}" alt=""><p>No reminders yet.<br>Tap <b>+</b> to add your first one.</p></div>`}
      ${data.oneoffs.length ? `<div class="group-label">Snoozed</div>${data.oneoffs.map(r => `
        <div class="rem glass"><div class="rem-ico">⏰</div><div class="rem-main"><b>${esc(r.title)}</b><span>Comes back at ${timeStr(r.at)}</span></div>
        <button class="icon-btn" data-unsnooze="${r.id}" aria-label="Cancel snooze" type="button">${ICON.x}</button></div>`).join('')}` : ''}`;
    },

    customize() {
      const c = data.character;
      const presets = Object.entries(M.PRESETS);
      const opt = (label, hint, ctl) => `<div class="opt"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><div class="ctl">${ctl}</div></div>`;
      const sw = (path, on, label) => `<label class="switch"><input type="checkbox" data-bind="${path}" ${on ? 'checked' : ''} aria-label="${label}"><i></i></label>`;
      return `
      <div class="page-head"><div><h1>Customize</h1><p>Make the hero yours — upload any photo.</p></div></div>
      <div class="cust">
        <div class="preview-col">
          <div class="device" id="device"><div class="clock"><b id="devClock"></b><span id="devDate"></span></div></div>
          <div class="row" style="margin-top:12px">
            <button class="btn primary block" data-act="preview" type="button">▶ Play drop</button>
            ${P.kind === 'desktop' ? '<button class="btn block" data-act="desktopTest" type="button">Try on desktop</button>' : ''}
          </div>
        </div>
        <div class="stack">
          <div class="card glass"><h3>Character</h3>
            <div class="presets">
              ${presets.map(([k, p]) => `<button class="preset${!c.image && c.preset === k ? ' on' : ''}" data-preset="${k}" type="button"><img src="${M.url(k)}" alt="">${p.name}</button>`).join('')}
              ${c.uploads.map((u, i) => `<div class="preset${c.image === u ? ' on' : ''}" role="button" tabindex="0" data-upl="${i}"><img class="ph" src="${esc(u)}" alt="">Photo ${i + 1}<button class="x" data-rmupl="${i}" aria-label="Remove photo" type="button">×</button></div>`).join('')}
              <button class="upload" data-act="upload" type="button"><b>+</b>Upload photo</button>
            </div>
            <input type="file" id="fileIn" accept="image/*" hidden>
            <p class="muted" style="font-size:12.5px;margin:12px 0 0">Tip: a PNG with a transparent background looks best. For a face photo, turn on <b>Round frame</b>.</p>
          </div>
          <div class="card glass"><h3>Look &amp; motion</h3>
            ${opt('Name', '', `<input type="text" data-bind="character.name" value="${esc(c.name)}" maxlength="20" style="width:150px">`)}
            ${opt('Size', '', `<input type="range" min="70" max="200" data-bind="character.size" value="${c.size}">`)}
            ${opt('Swing', 'How wild the swing is', `<input type="range" min="0" max="2" step=".1" data-bind="character.swing" value="${c.swing}">`)}
            ${opt('Drop position', '', `<select data-bind="character.position">${['left', 'center', 'right', 'random'].map(p => `<option ${c.position === p ? 'selected' : ''} value="${p}">${p[0].toUpperCase() + p.slice(1)}</option>`).join('')}</select>`)}
            ${opt('Round frame', 'Great for face photos', sw('character.round', c.round, 'Round frame'))}
            ${opt('Hang upside-down', 'Flip the image', sw('character.flip', c.flip, 'Upside down'))}
          </div>
          <div class="card glass"><h3>Colors &amp; voice</h3>
            ${opt('Web thread', '', `<input type="color" data-bind="character.thread" value="${c.thread}">`)}
            ${opt('Speech bubble', '', `<input type="color" data-bind="character.bubble" value="${c.bubble}">`)}
            ${opt('Bubble text', '', `<input type="color" data-bind="character.bubbleInk" value="${c.bubbleInk}">`)}
            ${opt('Read reminders aloud', 'Uses your device voice, works offline', sw('character.voice', c.voice, 'Voice'))}
            <div class="row" style="margin-top:10px"><button class="btn ghost sm" data-act="resetLook" type="button">Reset to default</button></div>
          </div>
        </div>
      </div>`;
    },

    alerts() {
      const groups = {};
      const sod = new Date().setHours(0, 0, 0, 0);
      data.inbox.forEach(n => { const g = n.at >= sod ? 'Today' : n.at >= sod - 86400000 ? 'Yesterday' : 'Earlier'; (groups[g] = groups[g] || []).push(n); });
      return `
      <div class="page-head"><div><h1>Alerts</h1><p>${unread()} unread</p></div>
        ${data.inbox.length ? '<button class="btn ghost sm" data-act="clearInbox" type="button">Clear all</button>' : ''}</div>
      <div class="perm glass" id="permCard"><span class="dot"></span><div style="flex:1"><b id="permTitle">Checking notifications…</b><p>${esc(P.label)}</p>
        <div class="row wrap" style="margin-top:10px"><button class="btn blue sm" data-act="perm" id="permBtn" type="button" hidden>Enable notifications</button>
        <button class="btn sm" data-act="test" type="button">Send a test</button></div></div></div>
      ${data.inbox.length ? Object.entries(groups).map(([g, items]) => `<div class="group-label">${g}</div>` + items.map(n => `
        <div class="note glass${n.read ? '' : ' unread'}"><div class="ico">${esc(n.emoji)}</div>
          <div class="t"><b>${esc(n.title)}</b><span>${esc(n.body)} · ${timeStr(n.at)}</span></div>
          <span class="tag ${n.status}">${n.status}</span></div>`).join('')).join('')
        : `<div class="empty glass card"><img src="${charSrc()}" alt=""><p>No alerts yet.<br>When ${esc(data.character.name)} drops in, it shows up here.</p></div>`}`;
    },

    settings() {
      const s = data.settings;
      const opt = (label, hint, ctl) => `<div class="opt"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><div class="ctl">${ctl}</div></div>`;
      const sw = (path, on, label) => `<label class="switch"><input type="checkbox" data-bind="${path}" ${on ? 'checked' : ''} aria-label="${label}"><i></i></label>`;
      const initials = user.name ? user.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase() : '🙂';
      return `
      <div class="page-head"><div><h1>Settings</h1><p>Version ${VERSION} · ${{ web: 'Web app', native: 'Mobile app', desktop: 'Desktop app' }[P.kind]}</p></div></div>
      <div class="profile glass"><div class="avatar">${esc(initials)}</div><div style="flex:1;min-width:0"><label class="name-edit"><span class="sr-only">Your name</span><input id="nameIn" maxlength="40" autocomplete="nickname" placeholder="Add your name" value="${esc(user.name)}"></label><span>${user.guest ? 'Data stays on this device' : esc(user.email)}</span></div>
        <button class="btn sm" data-act="saveName" type="button">Save</button></div>
      <div class="grid2">
        <div class="card glass"><h3>Notifications</h3>
          ${opt('Sound', '“Thwip” when the hero drops in', sw('settings.sound', s.sound, 'Sound'))}
          ${opt('Vibration', 'On phones', sw('settings.vibrate', s.vibrate, 'Vibration'))}
          ${opt('Stay on screen', `${s.showFor} seconds`, `<input type="range" min="4" max="30" data-bind="settings.showFor" value="${s.showFor}">`)}
          ${opt('Peek-a-boo visits', 'Lia leans in from the side and Pinky pops up on the taskbar now and then to say hi', sw('settings.peeks', s.peeks !== false, 'Peek-a-boo visits'))}
          ${opt('Snooze length', '', `<select data-bind="settings.snooze">${[5, 10, 15, 30, 60].map(m => `<option value="${m}" ${s.snooze === m ? 'selected' : ''}>${m} min</option>`).join('')}</select>`)}
        </div>
        <div class="card glass"><h3>Privacy</h3>
          ${opt('Anonymous usage count', 'Lets us count how many people use WebDrop. Sends only a random ID, the platform and Done/Snooze totals — never your name, email, reminders or photos. Works offline; sends when you’re online.', sw('settings.stats', s.stats !== false, 'Anonymous usage count'))}
        </div>
        <div class="card glass"><h3>Quiet hours</h3>
          ${opt('Do not disturb', 'No drop-ins during these hours', sw('settings.quiet.on', s.quiet.on, 'Quiet hours'))}
          ${opt('From', '', `<input type="time" data-bind="settings.quiet.from" value="${s.quiet.from}" style="width:130px">`)}
          ${opt('To', '', `<input type="time" data-bind="settings.quiet.to" value="${s.quiet.to}" style="width:130px">`)}
        </div>
        ${P.kind === 'desktop' ? `<div class="card glass"><h3>Desktop</h3>
          ${opt('Drop over desktop', 'Show the hero on top of all windows', sw('settings.overlay', s.overlay, 'Overlay'))}
          ${opt('Start with computer', 'Keeps reminders running after restart', sw('settings.autostart', s.autostart, 'Autostart'))}
        </div>` : ''}
        ${P.overlay ? `<div class="card glass"><h3>Over other apps</h3>
          ${opt('Show over other apps', 'At reminder time the character appears on top of whatever app you’re using. Tap anywhere else to send them off.', sw('settings.overlay', s.overlay, 'Show over other apps'))}
          ${opt('Permission', '<span id="ovState">Checking…</span>', '<button class="btn sm" data-act="ovPerm" type="button">Open settings</button>')}
          <button class="btn sm block" style="margin-top:10px" data-act="ovTest" type="button">Test it: go to your home screen</button>
        </div>` : ''}
        <div class="card glass"><h3>Your data</h3>
          <div class="row wrap"><button class="btn sm" data-act="export" type="button">Export backup</button>
          <button class="btn sm" data-act="import" type="button">Import backup</button>
          <button class="btn sm danger" data-act="reset" type="button">Reset everything</button></div>
          <input type="file" id="importIn" accept="application/json" hidden>
          <p class="muted" style="font-size:12.5px;margin:12px 0 0">Everything is stored on this device only. No internet required.</p>
          ${deferredInstall ? '<button class="btn blue block" style="margin-top:14px" data-act="install" type="button">Install WebDrop app</button>' : ''}
        </div>
      </div>
      <button class="btn block danger" style="margin-top:14px" data-act="logout" type="button">Sign out</button>`;
    },
  };

  // things that need the DOM after render
  const AFTER = {
    settings() {
      if (!P.overlay) return;
      P.overlay.status().then(r => {
        const el = $('#ovState'); if (!el) return;
        el.textContent = r.granted ? 'Allowed ✓' : 'Turn on “Display over other apps” for WebDrop';
      });
    },
    home() {
      const c = data.character;
      previewDrop = WD.drop({ image: charSrc(), figure: charFigure(), container: $('#heroStage'), stay: true, size: Math.min(c.size, 72), swing: Math.min(c.swing, 1), thread: c.thread, position: 'right', flip: c.flip, round: c.round });
      const tick = () => {
        const n = SCH.upcoming(allRules(), Date.now(), 8, 1, data.settings)[0];
        const t = $('#nextTitle'), cd = $('#countdown');
        if (!t) return;
        if (!n) { t.textContent = 'No reminders scheduled'; cd.textContent = '--:--'; return; }
        t.textContent = n.title + ' · ' + timeStr(n.at);
        const d = Math.max(0, n.at - Date.now()), h = Math.floor(d / 3600000), m = Math.floor(d / 60000) % 60, s = Math.floor(d / 1000) % 60;
        cd.textContent = h >= 24 ? `in ${Math.round(h / 24)} days` : (h ? h + ':' : '') + String(m).padStart(h ? 2 : 1, '0') + ':' + String(s).padStart(2, '0');
      };
      tick(); countdownTimer = setInterval(tick, 1000);
    },
    customize() {
      renderPreview();
      const clock = () => { const d = new Date(); const a = $('#devClock'); if (!a) return; a.textContent = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, ''); $('#devDate').textContent = d.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' }); };
      clock(); countdownTimer = setInterval(clock, 15000);
    },
    async alerts() {
      const p = await P.permission();
      const ok = p === 'granted';
      const card = $('#permCard'); if (!card) return;
      card.classList.toggle('ok', ok);
      $('#permTitle').textContent = ok ? 'Notifications are on' : p === 'denied' ? 'Notifications are blocked' : p === 'unsupported' ? 'This browser has no notifications' : 'Notifications are off';
      $('#permBtn').hidden = ok || p === 'unsupported' || p === 'denied';
      if (p === 'denied') $('#permTitle').insertAdjacentHTML('afterend', '<p>Allow them in your browser or system settings for this site.</p>');
      setTimeout(() => { data.inbox.forEach(n => (n.read = true)); save(); badge(); }, 1500);
    },
  };

  function renderPreview(play) {
    const dev = $('#device'); if (!dev) return;
    $$('.wd-rig', dev).forEach(e => e.remove());
    const c = data.character;
    const base = { image: charSrc(), figure: charFigure(), container: dev, size: Math.round(c.size * .8), swing: c.swing, thread: c.thread, bubble: c.bubble, bubbleInk: c.bubbleInk, position: c.position === 'random' ? 'right' : c.position, flip: c.flip, round: c.round };
    if (play) {
      if (data.settings.sound) SND.thwip();
      WD.drop(Object.assign({}, base, { text: 'Time to drink water! 💧', title: c.name, duration: 3500, actions: false, onDone: () => renderPreview() }));
    } else {
      WD.drop(Object.assign({}, base, { stay: true, text: `Hi, I'm ${c.name}!` }));
    }
  }

  // ------------------------------------------------------------------ reminder editor
  const EMOJIS = ['💧', '🧘', '💊', '👀', '🚶', '🌙', '📚', '🍎', '☕', '🏋️', '📞', '🕸️'];
  function openEditor(r) {
    const isNew = !r;
    const e = r ? JSON.parse(JSON.stringify(r)) : { id: rid(), character: '', emoji: '💧', title: '', message: '', type: 'times', times: ['09:00'], every: 60, from: '09:00', to: '21:00', days: [], enabled: true };
    if (!e.times || !e.times.length) e.times = ['09:00'];
    const modal = $('#modal');
    const draw = () => {
      modal.innerHTML = `<form class="sheet" id="remForm" novalidate>
        <h2>${isNew ? 'New reminder' : 'Edit reminder'}</h2>
        <label class="field"><span>Title</span><input name="title" value="${esc(e.title)}" placeholder="Drink water" maxlength="40" required></label>
        <label class="field"><span>What should your character say?</span><input name="message" value="${esc(e.message)}" placeholder="Time to drink water! 💧" maxlength="90"></label>
        <div class="field"><span>Character for this reminder</span><div class="char-pick">
          <button type="button" data-char="" class="${!e.character ? 'on' : ''}"><img src="${charSrc()}" alt=""><span>Default<small>${esc(data.character.name)}</small></span></button>
          ${Object.entries(M.PRESETS).map(([k, p]) => `<button type="button" data-char="${k}" class="${e.character === k ? 'on' : ''}"><img src="${M.url(k)}" alt=""><span>${esc(p.name)}</span></button>`).join('')}
          ${data.character.uploads.map((u, i) => `<button type="button" data-char="upl:${i}" class="${e.character === 'upl:' + i ? 'on' : ''}"><img src="${esc(u)}" alt="" class="ph"><span>Photo ${i + 1}</span></button>`).join('')}
        </div></div>
        <div class="field"><span>Icon</span><div class="emoji-pick">${EMOJIS.map(x => `<button type="button" data-emoji="${x}" class="${e.emoji === x ? 'on' : ''}">${x}</button>`).join('')}</div></div>
        <div class="field"><span>Repeat</span><div class="seg"><button type="button" data-type="times" class="${e.type !== 'interval' ? 'on' : ''}">At set times</button><button type="button" data-type="interval" class="${e.type === 'interval' ? 'on' : ''}">Every few minutes</button></div></div>
        ${e.type === 'interval' ? `<div class="inline3">
            <label class="field"><span>Every</span><select name="every">${[5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240].map(m => `<option value="${m}" ${+e.every === m ? 'selected' : ''}>${m < 60 ? m + ' min' : m / 60 + ' h'}</option>`).join('')}</select></label>
            <label class="field"><span>From</span><input type="time" name="from" value="${e.from}"></label>
            <label class="field"><span>Until</span><input type="time" name="to" value="${e.to}"></label></div>`
        : `<div class="field"><span>Times</span><div class="times">${e.times.map((t, i) => `<div class="row"><input type="time" data-time="${i}" value="${t}">${e.times.length > 1 ? `<button type="button" class="icon-btn" data-rmtime="${i}" aria-label="Remove time">${ICON.x}</button>` : ''}</div>`).join('')}
            <button type="button" class="btn ghost sm" data-addtime>+ Add time</button></div></div>`}
        <div class="field" style="margin-top:14px"><span>Days <small style="text-transform:none;letter-spacing:0">(none = every day)</small></span><div class="days">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => `<button type="button" data-day="${i}" class="${e.days.includes(i) ? 'on' : ''}" aria-pressed="${e.days.includes(i)}">${d}</button>`).join('')}</div></div>
        <p class="form-error" id="remErr"></p>
        <div class="row"><button type="button" class="btn ghost" data-close>Cancel</button>${isNew ? '' : `<button type="button" class="btn danger" data-delete>${ICON.trash.replace('<svg', '<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"')} Delete</button>`}<button type="submit" class="btn primary" style="margin-left:auto">Save</button></div>
      </form>`;
    };
    const readForm = () => {
      const f = $('#remForm'); if (!f) return;
      e.title = f.title.value; e.message = f.message.value;
      if (f.every) { e.every = +f.every.value; e.from = f.from.value; e.to = f.to.value; }
      $$('[data-time]', f).forEach(i => (e.times[+i.dataset.time] = i.value));
    };
    draw(); modal.hidden = false;
    setTimeout(() => { const t = $('#remForm [name=title]'); t && isNew && t.focus(); }, 60);
    modal.onclick = ev => {
      const t = ev.target;
      if (t === modal || t.closest('[data-close]')) return close();
      const b = t.closest('button'); if (!b) return;
      readForm();
      if (b.dataset.emoji) e.emoji = b.dataset.emoji;
      else if (b.hasAttribute('data-char')) e.character = b.dataset.char;
      else if (b.dataset.type) e.type = b.dataset.type;
      else if (b.dataset.day) { const d = +b.dataset.day; e.days = e.days.includes(d) ? e.days.filter(x => x !== d) : e.days.concat(d); }
      else if (b.hasAttribute('data-addtime')) e.times.push('12:00');
      else if (b.dataset.rmtime) e.times.splice(+b.dataset.rmtime, 1);
      else if (b.hasAttribute('data-delete')) {
        if (!confirm(`Delete “${e.title}”?`)) return;
        data.reminders = data.reminders.filter(x => x.id !== e.id); commit(); close(); go('reminders'); toast('Reminder deleted'); return;
      } else return;
      draw();
    };
    modal.onsubmit = ev => {
      ev.preventDefault(); readForm();
      e.title = e.title.trim();
      if (!e.title) { $('#remErr').textContent = 'Give your reminder a title.'; return; }
      if (e.type === 'interval' && SCH.hm(e.to) <= SCH.hm(e.from)) { $('#remErr').textContent = '“Until” must be later than “From”.'; return; }
      if (!e.message.trim()) e.message = e.title;
      e.times = Array.from(new Set(e.times.filter(Boolean))).sort();
      const i = data.reminders.findIndex(x => x.id === e.id);
      if (i >= 0) data.reminders[i] = e; else data.reminders.unshift(e);
      commit(); close(); go('reminders'); toast(isNew ? 'Reminder added 🕸️' : 'Saved');
      ensurePermission();
    };
    function close() { modal.hidden = true; modal.innerHTML = ''; modal.onclick = modal.onsubmit = null; }
    openEditor.close = close;
  }

  async function ensurePermission() {
    const p = await P.permission();
    if (p === 'default' || p === 'prompt' || p === 'prompt-with-rationale') {
      const r = await P.requestPermission();
      if (r === 'granted') { toast('Notifications enabled'); syncSchedule(); }
    }
    // Android: offer once to let the character appear over other apps
    if (P.overlay && data.settings.overlay && !S.get('askedOverlay', false)) {
      const st = await P.overlay.status();
      S.set('askedOverlay', true);
      if (!st.granted && confirm('Let the character pop up over other apps at reminder time?\n\nOn the next screen, switch on “Allow display over other apps” for WebDrop, then come back.')) P.overlay.openSettings();
    }
  }

  // ------------------------------------------------------------------ images
  function readImage(file, max = 512) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('Please choose an image file.'));
      const fr = new FileReader();
      fr.onerror = () => reject(new Error('Could not read that file.'));
      fr.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('That image format is not supported.'));
        img.onload = () => {
          const s = Math.min(1, max / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(img.width * s)); cv.height = Math.max(1, Math.round(img.height * s));
          const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, cv.width, cv.height);
          let transparent = false;
          try { const px = cx.getImageData(0, 0, cv.width, cv.height).data; for (let i = 3; i < px.length; i += 16) if (px[i] < 250) { transparent = true; break; } } catch (e) { /* ignore */ }
          resolve(transparent ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', .86));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  // ------------------------------------------------------------------ events
  function setPath(path, value) {
    const keys = path.split('.'); let o = data;
    keys.slice(0, -1).forEach(k => (o = o[k]));
    o[keys[keys.length - 1]] = value;
  }

  function onBind(ev, live) {
    const el = ev.target.closest('[data-bind]'); if (!el) return;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'range' || el.type === 'number' || (el.tagName === 'SELECT' && /^\d+$/.test(v))) v = Number(v);
    setPath(el.dataset.bind, v);
    const path = el.dataset.bind;
    if (path === 'settings.showFor') { const sm = el.closest('.opt').querySelector('small'); if (sm) sm.textContent = v + ' seconds'; }
    if (path.startsWith('character.')) {
      if (!live || el.type === 'range') renderPreview();
    }
    if (!live) {
      if (path === 'settings.autostart') P.setAutoStart(v);
      if (path === 'settings.stats' && WD.stats) WD.stats.setEnabled(v);
      if (path === 'settings.peeks' && WD.side) { WD.side._char = null; visits(); }
      if (path.startsWith('settings.quiet') || path.startsWith('character') || path.startsWith('settings')) commit(); else save();
    }
  }

  function bindGlobal() {
    $$('.nav-btn').forEach(b => b.addEventListener('click', () => go(b.dataset.view)));
    const vw = $('#view');
    vw.addEventListener('input', e => onBind(e, true));
    vw.addEventListener('change', e => onBind(e, false));

    document.addEventListener('click', async e => {
      const t = e.target;
      const goto = t.closest('[data-go]'); if (goto) return go(goto.dataset.go);
      const tog = t.closest('[data-toggle]');
      if (tog) { const r = data.reminders.find(x => x.id === tog.dataset.toggle); r.enabled = tog.checked; commit(); tog.closest('.rem').classList.toggle('off', !r.enabled); return; }
      const ed = t.closest('[data-edit]'); if (ed) return openEditor(data.reminders.find(x => x.id === ed.dataset.edit));
      const un = t.closest('[data-unsnooze]'); if (un) { data.oneoffs = data.oneoffs.filter(x => x.id !== un.dataset.unsnooze); commit(); return go('reminders'); }
      const pr = t.closest('[data-preset]'); if (pr) { Object.assign(data.character, { preset: pr.dataset.preset, image: null, name: M.PRESETS[pr.dataset.preset].name, round: false }); commit(); return refreshIf('customize'); }
      const rm = t.closest('[data-rmupl]');
      if (rm) { e.stopPropagation(); const u = data.character.uploads.splice(+rm.dataset.rmupl, 1)[0]; if (data.character.image === u) data.character.image = null; commit(); return refreshIf('customize'); }
      const up = t.closest('[data-upl]'); if (up) { data.character.image = data.character.uploads[+up.dataset.upl]; commit(); return refreshIf('customize'); }
      const a = t.closest('[data-act]'); if (!a) return;
      SND.unlock();
      switch (a.dataset.act) {
        case 'test': {
          const r = data.reminders.find(x => x.enabled) || { id: 'test', title: 'Test', message: 'Time to drink water! 💧' };
          const o = { key: 'test@' + Date.now(), at: Date.now(), reminderId: r.id, title: r.title, body: r.message };
          if (P.kind === 'desktop' && data.settings.overlay) P.testOverlay(o, overlayPayload()); else playDrop(o);
          break;
        }
        case 'quick': {
          const tpl = TEMPLATES[+a.dataset.i];
          data.reminders.unshift(Object.assign({ id: rid(), enabled: true }, JSON.parse(JSON.stringify(tpl))));
          commit(); toast(`${tpl.emoji} ${tpl.title} added`); refreshIf('home'); ensurePermission();
          break;
        }
        case 'new': openEditor(null); break;
        case 'preview': renderPreview(true); break;
        case 'float': openFloating(); break;
        case 'unfloat': closeFloating(); break;
        case 'desktopTest': P.testOverlay({ key: 'test@' + Date.now(), at: Date.now(), reminderId: 'test', title: data.character.name, body: 'Time to drink water! 💧' }, overlayPayload()); break;
        case 'upload': $('#fileIn').click(); break;
        case 'resetLook': { const d = defaults().character; d.uploads = data.character.uploads; data.character = d; commit(); refreshIf('customize'); break; }
        case 'perm': { const r = await P.requestPermission(); toast(r === 'granted' ? 'Notifications enabled ✓' : 'Notifications not allowed'); syncSchedule(); refreshIf('alerts'); break; }
        case 'clearInbox': if (confirm('Clear all alerts?')) { data.inbox = []; save(); badge(); go('alerts'); } break;
        case 'install': if (deferredInstall) { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; refreshIf('home', 'settings'); } break;
        case 'ovPerm': P.overlay.openSettings(); break;
        case 'ovTest': {
          const st = await P.overlay.status();
          if (!st.granted) { toast('First allow “Display over other apps”'); P.overlay.openSettings(); break; }
          const r = data.reminders.find(x => x.enabled) || { id: 'test', title: 'Test', message: 'Time to drink water! 💧' };
          await P.overlay.test({ key: 'test', at: Date.now(), reminderId: r.id, title: r.title, body: r.message, char: ruleChar(r.id) || undefined }, overlayPayload());
          toast('Now go to your home screen — the character shows up in 5 seconds');
          break;
        }
        case 'editName': go('settings'); setTimeout(() => { const i = $('#nameIn'); if (i) { i.focus(); i.select(); } }, 60); break;
        case 'saveName': saveName(); break;
        case 'export': {
          const blob = new Blob([JSON.stringify({ app: 'webdrop', version: VERSION, data }, null, 2)], { type: 'application/json' });
          const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `webdrop-backup-${todayKey()}.json` });
          document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 2000);
          break;
        }
        case 'import': $('#importIn').click(); break;
        case 'reset': if (confirm('Reset all reminders, characters and settings on this device?')) { data = defaults(); commit(); applyTheme(); badge(); go('home'); toast('Fresh start!'); } break;
        case 'logout': S.logout(); data = null; user = null; P.sync([], {}); location.reload(); break;
      }
    });

    document.addEventListener('keydown', e => { if (e.target.id === 'nameIn' && e.key === 'Enter') e.target.blur(); });
    document.addEventListener('change', async e => {
      if (e.target.id === 'nameIn') return saveName();
      if (e.target.id === 'fileIn' && e.target.files[0]) {
        try {
          const url = await readImage(e.target.files[0]);
          const c = data.character;
          c.uploads = [url].concat(c.uploads).slice(0, 4);
          c.image = url; c.name = c.name || 'My hero';
          commit(); refreshIf('customize'); toast('Looking good! 📸');
        } catch (err) { toast(err.message); }
      }
      if (e.target.id === 'importIn' && e.target.files[0]) {
        try {
          const j = JSON.parse(await e.target.files[0].text());
          if (j.app !== 'webdrop' || !j.data || !Array.isArray(j.data.reminders)) throw new Error('Not a WebDrop backup file.');
          data = clean(Object.assign(defaults(), j.data, { character: Object.assign(defaults().character, j.data.character) })); commit(); applyTheme(); badge(); go('home'); toast('Backup restored ✓');
        } catch (err) { toast(err.message || 'Could not import that file.'); }
      }
    });

    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden && openEditor.close) openEditor.close(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      catchUp();
      if (P.overlay && data) { P.overlay.drain(); refreshIf('settings'); }
      const p = pendingDrop; pendingDrop = null;
      if (p && Date.now() - p.at < 30 * MIN && !pip) setTimeout(() => playDrop(p), 450);
    });
  }

  // ------------------------------------------------------------------ auth
  function showAuth() {
    $('#auth').hidden = false;
    $('#authChar').src = M.url('kai');
    let mode = 'login';
    const setMode = m => {
      mode = m;
      $$('[data-auth]').forEach(b => b.classList.toggle('on', b.dataset.auth === m));
      $$('.reg-only').forEach(x => (x.hidden = m !== 'register'));
      $('#authSubmit').textContent = m === 'login' ? 'Sign in' : 'Create account';
      $('#authForm').password.autocomplete = m === 'login' ? 'current-password' : 'new-password';
      $('#authError').textContent = '';
    };
    $$('[data-auth]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.auth)));
    $('#authForm').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, btn = $('#authSubmit');
      btn.disabled = true;
      try {
        const vals = { name: f.name.value, email: f.email.value, password: f.password.value };
        user = mode === 'login' ? await S.login(vals) : await S.register(vals);
        enterApp(true);
      } catch (err) { $('#authError').textContent = err.message; }
      btn.disabled = false;
    });
    $('#guestBtn').addEventListener('click', () => { user = S.guest(); enterApp(true); });
  }

  function enterApp(fresh) {
    $('#auth').hidden = true;
    load(); applyTheme();
    $('#shell').hidden = false;
    $('#navLogo').src = 'icons/icon.svg';
    badge(); catchUp(); syncSchedule();
    if (P.overlay) P.overlay.drain();   // Done / Snooze tapped over other apps while WebDrop was closed
    if (P.kind === 'desktop') P.setAutoStart(data.settings.autostart);
    if (WD.stats) WD.stats.start({ platform: P.kind, version: VERSION, enabled: data.settings.stats !== false });
    go('home');
    visits();
    if (fresh) setTimeout(() => toast(user.name ? `Welcome, ${user.name.split(' ')[0]}! 🕸️` : 'Welcome to WebDrop! 🕸️'), 400);
    setInterval(catchUp, 15000);
    // opened from a notification click (web)
    const q = new URLSearchParams(location.search);
    if (q.get('action')) {
      const n = data.inbox.find(x => x.key === q.get('key'));
      if (n && q.get('action') === 'snooze') snooze(n);
      else if (n && q.get('action') === 'done') markDone(n);
      else if (n && n.status === 'delivered' && !n.played) { n.played = true; n.read = true; save(); badge(); setTimeout(() => playDrop(n), 700); }   // tapped the notification: the character delivers that reminder
      else go('alerts');
      history.replaceState(null, '', location.pathname);
    }
  }

  // opening screen: "WEBDROP" in Text Pressure letters, the user's character drops onto the word
  function splashIntro(sp, onDone, how = 'thread', char = '') {   // how: 'thread' (hangs on a web), 'land' (no rope), 'peek' (from behind the word)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tag = $('#spTag');
    tag.innerHTML = Array.from(tag.textContent).map((c, i) => `<span style="--i:${i}">${c === '<' ? '&lt;' : c}</span>`).join('');
    const word = $('#spWord'), hang = sp.querySelector('.sp-hang'), img = $('#splashChar');
    sp.classList.add('sp-' + how);
    if (how === 'stand' && WD.peek && !matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(() => { if (sp.isConnected) WD.peek({ container: sp, ambient: true, size: .36 }); }, 900);
    if (how === 'side' && WD.sidepeek && !matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(() => { if (sp.isConnected) WD.sidepeek({ container: sp, char, ambient: true }); }, 900);
    const t0 = performance.now(), DUR = reduced ? 900 : 4800, MAX = 8000;
    const st = { len: -400, cw: 76, ih: 90, ang: 0, land: false, leaving: false, leaveAt: 0, lastMove: 0, x: innerWidth / 2 };
    const ease = k => k < 0 ? 0 : k > 1 ? 1 : 1 - Math.pow(1 - k, 3);
    const spring = k => k <= 0 ? 0 : k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(9 * k);
    const titleBox = () => tp.el.getBoundingClientRect();

    const tp = WD.pressure(word, {
      text: 'WebDrop', radius: .42, smoothing: .45, maxSize: 260, minSize: 40,
      textColor: '#f2f4ff', pressureColor: '#ff3b4e', classOf: i => (i < 3 ? 'web' : 'drop'),
      auto(now) {
        const t = (now - t0) / 1000, r = titleBox(), cy = r.top + r.height / 2;
        if (reduced) return { x: r.left + r.width / 2, y: cy };
        if (t < 1.75) return { x: r.left - r.width * .25 + r.width * 1.5 * ease((t - .35) / 1.4), y: cy };   // opening sweep
        return { x: st.x, y: cy };                                                                          // follow the character
      },
      onFrame(m) { if (m) { sp.style.setProperty('--mx', m.x + 'px'); sp.style.setProperty('--my', m.y + 'px'); } },
    });

    const size = () => {
      const r = titleBox(), fs = parseFloat(tp.el.style.fontSize) || 100;
      st.cw = Math.max(52, Math.min(118, fs * .72));
      const ratio = img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1.2;
      st.ih = st.cw * ratio;
      if (r.top - st.ih < 30) { st.ih = Math.max(40, r.top - 30); st.cw = st.ih / ratio; }
      st.target = Math.max(20, r.top - st.ih + fs * .1);
      if (how === 'peek') {                     // she leans over the word like a windowsill
        st.cw = Math.max(70, Math.min(200, fs * 1.05)); st.ih = st.cw * ratio;
        st.sill = r.top + r.height * .18;     // she leans on the top of the letters
        if (st.sill - st.ih * .52 < 20) { st.ih = (st.sill - 20) / .52; st.cw = st.ih / ratio; }
        st.target = st.sill - st.ih * .52; st.hidden = st.sill + 6;
        Object.assign(hang.style, { left: (innerWidth / 2 - st.cw / 2) + 'px', width: st.cw + 'px', height: st.sill + 'px' });
      }
      hang.style.setProperty('--cw', st.cw + 'px');
    };
    size(); img.addEventListener('load', size); addEventListener('resize', size);

    let raf = 0;
    const loop = now => {
      const t = (now - t0) / 1000;
      if (!st.leaving) {
        const dk = (t - 1.45) / .9;                                // the drop
        if (how === 'peek') st.len = reduced ? st.target : st.hidden + (st.target - st.hidden) * spring(dk);
        else st.len = reduced ? st.target : -st.ih - 40 + (st.target + st.ih + 40) * spring(dk);
        if (!st.land && (reduced || dk >= .32)) {
          st.land = true; sp.classList.add('landed');
          const r = titleBox(); if (!reduced) tp.ripple(innerWidth / 2, r.top + r.height * .35);
        }
        const amp = reduced || how !== 'thread' ? (how === 'peek' && !reduced && t > 2.4 ? 3 : 0) : (t < 1.45 ? 0 : 9 * Math.exp(-(t - 1.45) * .5) + 2.5);
        st.ang = amp * Math.sin((t - 1.45) * 2.6);
      } else {
        if (how === 'peek') st.len += (now - st.leaveAt) * .03;     // duck back down behind the word
        else st.len -= (now - st.leaveAt) * .045;                    // zip back up (or jump away)
        st.ang *= .9;
      }
      const rad = st.ang * Math.PI / 180;
      if (how === 'peek') {
        st.x = innerWidth / 2 + st.ang * st.cw * .02;
        hang.style.setProperty('--len', st.len + 'px');
        img.style.transform = `translate(-50%, 0) rotate(${(st.ang * Math.sin(t * 1.3)).toFixed(2)}deg)`;
      } else {
        st.x = innerWidth / 2 + Math.sin(rad) * (st.len + st.ih * .5);
        hang.style.setProperty('--len', st.len + 'px');
        hang.style.transform = `rotate(${(-st.ang).toFixed(2)}deg)`;
      }
      sp.style.setProperty('--prog', Math.min(1, (now - t0) / DUR).toFixed(3));
      if (!st.leaving && now - t0 > DUR && (now - st.lastMove > 1200 || now - t0 > MAX)) go();
      if (sp.isConnected) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    // moving the mouse keeps the show running a little longer (up to 8 s); a tap ripples, then continues
    const moved = () => { st.lastMove = performance.now(); };
    sp.addEventListener('pointermove', moved);
    sp.addEventListener('pointerdown', e => {
      if (st.leaving || e.target.closest('#skipSplash')) return;
      tp.ripple(e.clientX, e.clientY);
      setTimeout(go, reduced ? 0 : 380);
    });
    $('#skipSplash').addEventListener('click', e => { e.stopPropagation(); go(); });

    function go() {
      if (st.leaving) return;
      st.leaving = true; st.leaveAt = performance.now();
      tp.gain(0);
      sp.classList.add('out');
      onDone();
      setTimeout(() => { cancelAnimationFrame(raf); tp.destroy(); removeEventListener('resize', size); sp.remove(); }, 1000);
    }
  }

  // ------------------------------------------------------------------ boot
  function boot() {
    const prev = S.current();
    const stored = prev && S.get('data:' + prev.id, null);
    const sc = stored && stored.character;
    let preset = sc && sc.v && sc.preset || 'kai';
    if (sc && sc.v < 3 && preset === 'vantage') preset = 'kai';   // matches the move to the new default in load()
    $('#splashChar').src = (stored && stored.character && stored.character.image) || M.url(preset);
    if (stored && stored.settings) { data = stored; applyTheme(); data = null; }
    bindGlobal();
    const kind = (!(sc && sc.image) && (M.PRESETS[preset] || {}).kind) || 'thread';
    splashIntro($('#splash'), () => {
      user = S.current();
      if (user) enterApp(false); else showAuth();
    }, kind === 'buddy' ? 'land' : kind === 'peek' ? 'stand' : kind === 'side' ? 'side' : 'thread', preset);

    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol) && P.kind === 'web') {
      navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW registration failed', err));
    }
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; if (data) refreshIf('home', 'settings'); });
    const net = () => ($('#offline').hidden = navigator.onLine);
    addEventListener('online', net); addEventListener('offline', net); net();
  }

  boot();
})();
