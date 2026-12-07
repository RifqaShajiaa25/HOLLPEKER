/* WebDrop overlay page logic (kept out of overlay.html so the page can use a strict CSP).
   Used by the desktop app (Electron) and by the Android app's "over other apps" window. */
(() => {
  const android = !window.electronOverlay && window.WDAndroid;
  const api = window.electronOverlay || (android && {
    setInteractive() {},
    action: (a, item) => WDAndroid.action(a, JSON.stringify(item)),
    finished: () => WDAndroid.finished(),
    onDrop: fn => { window.WDAndroidDrop = s => { try { fn(JSON.parse(s)); } catch (e) { WDAndroid.finished(); } }; },
  });
  if (!api) return;
  let current = null, interactive = false;
  // Android: the window covers the screen while the character is there, so a tap anywhere else sends them off
  if (android) document.addEventListener('pointerdown', e => { if (current && !e.target.closest('.wd-body, .wd-bubble')) current.dismiss('timeout'); });
  // The window lets clicks fall through to the desktop, except over the hero and his bubble.
  // Hit-test on every mouse move (more reliable on Windows than hover events).
  function setHit(on) { if (on !== interactive) { interactive = on; api.setInteractive(on); } }
  document.addEventListener('mousemove', e => {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    setHit(!!(el && el.closest('.wd-body')));
  });
  document.addEventListener('mouseleave', () => setHit(false));
  const hm = ts => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  api.onDrop(({ item, character, chars, settings: s }) => {
    // this reminder may use its own character
    const c = Object.assign({}, character, (chars && item.char && chars[item.char]) || {});
    const mins = s.snooze || 10;
    if (current) { const old = current; current = null; old.dismiss('replaced'); }   // the old one leaving must not close the window
    if (s.sound) WD.sound.thwip();
    if (c.voice) setTimeout(() => WD.sound.speak(item.body || item.title), 900);
    let me = null;
    me = current = WD.drop({
      image: c.image, figure: c.figure || null, title: item.title, text: item.body || item.title,
      size: c.size, swing: c.swing, thread: c.thread, bubble: c.bubble, bubbleInk: c.bubbleInk,
      position: c.position, flip: c.flip, round: c.round, duration: (s.showFor || 8) * 1000,
      snoozeLabel: `Snooze ${mins}m`, snoozeText: `Snoozed ⏰ I’ll be back at ${hm(Date.now() + mins * 60000)}`, doneText: 'Done ✓ Nice work!',
      onAction: a => api.action(a, item),
      onImpact: () => s.sound && WD.sound.impact(),
      onDone: () => { if (me && current !== me) return; current = null; setHit(false); api.finished(); },
    });
  });
})();
