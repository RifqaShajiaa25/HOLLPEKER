/* WebDrop desktop overlay page logic (kept out of overlay.html so the page can use a strict CSP). */
(() => {
  const api = window.electronOverlay;
  let current = null, interactive = false;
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
    if (current) current.dismiss('replaced');
    if (s.sound) WD.sound.thwip();
    if (c.voice) setTimeout(() => WD.sound.speak(item.body || item.title), 900);
    current = WD.drop({
      image: c.image, figure: c.figure || null, title: item.title, text: item.body || item.title,
      size: c.size, swing: c.swing, thread: c.thread, bubble: c.bubble, bubbleInk: c.bubbleInk,
      position: c.position, flip: c.flip, round: c.round, duration: (s.showFor || 8) * 1000,
      snoozeLabel: `Snooze ${mins}m`, snoozeText: `Snoozed ⏰ I’ll be back at ${hm(Date.now() + mins * 60000)}`, doneText: 'Done ✓ Nice work!',
      onAction: a => api.action(a, item),
      onImpact: () => s.sound && WD.sound.impact(),
      onDone: () => { current = null; setHit(false); api.finished(); },
    });
  });
})();
