/* WebDrop — tiny synthesized sounds (no audio files, works offline). */
(function (root) {
  let ctx = null;
  const ac = () => {
    if (!ctx) { const C = root.AudioContext || root.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };

  /** "thwip" — a filtered noise whoosh plus a soft chime */
  function thwip() {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    const len = Math.floor(c.sampleRate * 0.28);
    const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    const src = c.createBufferSource(); src.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6;
    bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(4200, t + 0.22);
    const g = c.createGain(); g.gain.setValueAtTime(0.55, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    src.connect(bp).connect(g).connect(c.destination); src.start(t);

    [880, 1320].forEach((f, i) => {
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine'; o.frequency.value = f;
      og.gain.setValueAtTime(0, t + 0.25 + i * 0.12);
      og.gain.linearRampToValueAtTime(0.12, t + 0.27 + i * 0.12);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.9 + i * 0.12);
      o.connect(og).connect(c.destination); o.start(t + 0.25 + i * 0.12); o.stop(t + 1 + i * 0.12);
    });
  }

  /** low "thud" when the line catches — the impact beat */
  function impact() {
    const c = ac(); if (!c) return;
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + .25);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + .35);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + .4);
  }

  function speak(text) {
    try {
      if (!root.speechSynthesis) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/\p{Extended_Pictographic}/gu, ''));
      u.rate = 1.02; u.pitch = 1.15;
      speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }

  root.WD = root.WD || {};
  root.WD.sound = { thwip, impact, speak, unlock: ac };
})(window);
