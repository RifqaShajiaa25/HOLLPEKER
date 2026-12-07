/* WebDrop — one notification API over three runtimes:
   native  (iOS / Android via Capacitor LocalNotifications — fires when app is closed, offline)
   desktop (Windows / macOS via Electron — background tray service + over-the-desktop overlay)
   web     (browser / installed PWA — fires while the app is open; uses Notification Triggers where supported) */
(function (root) {
  const cap = root.Capacitor;
  const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const LN = isNative && cap.Plugins && cap.Plugins.LocalNotifications;
  // Android only: draws the character over other apps (native code in android/app/src/main/java)
  const OV = isNative && cap.getPlatform && cap.getPlatform() === 'android'
    ? (cap.Plugins && cap.Plugins.Overlay) || (cap.registerPlugin && cap.registerPlugin('Overlay')) : null;
  const desktop = root.electronAPI;
  const kind = isNative ? 'native' : desktop ? 'desktop' : 'web';
  const hasTriggers = kind === 'web' && 'Notification' in root && 'showTrigger' in Notification.prototype && 'TimestampTrigger' in root;
  const listeners = [];
  const emit = (type, payload) => listeners.forEach(fn => fn(type, payload));

  async function swReg() {
    try { return 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : null; } catch (e) { return null; }
  }

  async function permission() {
    if (kind === 'native') { try { return (await LN.checkPermissions()).display; } catch (e) { return 'unsupported'; } }
    if (kind === 'desktop') return 'granted';
    return 'Notification' in root ? Notification.permission : 'unsupported';
  }

  async function requestPermission() {
    if (kind === 'native') {
      const r = await LN.requestPermissions();
      try { // Android 12+: exact alarms so reminders are on time while the phone sleeps
        const ex = LN.checkExactNotificationSetting && await LN.checkExactNotificationSetting();
        if (ex && ex.exact_alarm && ex.exact_alarm !== 'granted') await LN.changeExactNotificationSetting();
      } catch (e) { /* older OS */ }
      return r.display;
    }
    if (kind === 'desktop') return 'granted';
    if (!('Notification' in root)) return 'unsupported';
    return Notification.requestPermission();
  }

  async function sync(list, payload) {
    if (kind === 'native') {
      try {
        const pending = await LN.getPending();
        if (pending.notifications.length) await LN.cancel({ notifications: pending.notifications.map(n => ({ id: n.id })) });
        if (OV) {
          const on = !(payload && payload.settings && payload.settings.overlay === false);
          OV.sync({ items: on ? list.slice(0, 60).map((o, i) => Object.assign({ nid: 1000 + i }, o)) : [], payload: payload || {} }).catch(() => {});
        }
        if (!list.length) return;
        await LN.schedule({
          notifications: list.slice(0, 60).map((o, i) => ({ // iOS keeps max 64 pending
            id: 1000 + i, title: o.title, body: o.body,
            schedule: { at: new Date(o.at), allowWhileIdle: true },
            actionTypeId: 'WD_ACTIONS', extra: { key: o.key, reminderId: o.reminderId, at: o.at },
          })),
        });
      } catch (e) { console.warn('native schedule failed', e); }
      return;
    }
    if (kind === 'desktop') { desktop.sync(list, payload); return; }
    if (hasTriggers && Notification.permission === 'granted') {
      const reg = await swReg();
      if (!reg) return;
      const old = await reg.getNotifications({ includeTriggered: true });
      old.forEach(n => n.data && n.data.wdScheduled && n.close());
      list.slice(0, 50).forEach(o => reg.showNotification(o.title, {
        body: o.body, tag: o.key, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
        showTrigger: new TimestampTrigger(o.at), data: Object.assign({ wdScheduled: true }, o),
      }));
    }
  }

  /** Show a system notification right now (web only — native/desktop are fired by the OS / background service). */
  async function notify(o) {
    if (kind !== 'web' || hasTriggers) return;
    if (!('Notification' in root) || Notification.permission !== 'granted') return;
    if (!document.hidden && document.hasFocus()) return; // the character is already on screen
    const opts = { body: o.body, tag: o.key, renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: o, vibrate: [80, 40, 80] };
    const reg = await swReg();
    if (reg) reg.showNotification(o.title, Object.assign(opts, { actions: [{ action: 'done', title: 'Done ✓' }, { action: 'snooze', title: 'Snooze' }] }));
    else try { new Notification(o.title, opts); } catch (e) { /* mobile browsers need the SW */ }
  }

  function setAutoStart(on) { if (kind === 'desktop') desktop.setAutoStart(on); }
  function testOverlay(item, payload) { if (kind === 'desktop') desktop.test(item, payload); }

  // --- incoming actions (notification buttons, overlay buttons) ---
  if (kind === 'native') {
    LN.registerActionTypes({ types: [{ id: 'WD_ACTIONS', actions: [{ id: 'done', title: 'Done ✓' }, { id: 'snooze', title: 'Snooze' }] }] }).catch(() => {});
    LN.addListener('localNotificationReceived', n => emit('received', Object.assign({ title: n.title, body: n.body }, n.extra)));
    LN.addListener('localNotificationActionPerformed', e => {
      const n = e.notification || {};
      emit('action', { action: e.actionId === 'tap' ? 'open' : e.actionId, item: Object.assign({ title: n.title, body: n.body }, n.extra) });
    });
  }
  if (kind === 'desktop') desktop.onAction((action, item) => emit('action', { action, item }));
  if (kind === 'web' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data && e.data.type === 'wd-action') emit('action', { action: e.data.action, item: e.data.item });
    });
  }

  /** Android "over other apps": permission, a test drop, and Done/Snooze taps made while the app was closed */
  const overlay = OV ? {
    status: () => OV.status().catch(() => ({ granted: false })),
    openSettings: () => OV.openSettings().catch(() => {}),
    test: (item, payload) => OV.test({ item, payload, delay: 5 }),
    async drain() {
      try {
        const r = await OV.drain();
        (r.actions || []).forEach(e => emit('action', { action: e.action, item: Object.assign({}, e.item, e.snoozeAt ? { snoozeAt: e.snoozeAt } : {}) }));
      } catch (e) { /* nothing queued */ }
    },
  } : null;

  const label = {
    native: OV
      ? 'Reminders are scheduled on your phone — the character appears over whatever app you’re using (or as a notification), even when WebDrop is closed or you are offline.'
      : 'Reminders are scheduled with your phone’s notification system — they arrive even when WebDrop is closed or you are offline.',
    desktop: 'WebDrop keeps running in the system tray, so the character drops onto your desktop even when the window is closed — no internet needed.',
    web: hasTriggers
      ? 'This browser can schedule reminders in advance, so they arrive even while WebDrop is closed.'
      : 'In a browser tab, reminders fire while WebDrop is open (even in the background). Install the phone or desktop app for alerts when it is fully closed.',
  }[kind];

  root.WD = root.WD || {};
  root.WD.platform = { kind, overlay, permission, requestPermission, sync, notify, setAutoStart, testOverlay, label, on: fn => listeners.push(fn) };
})(window);
