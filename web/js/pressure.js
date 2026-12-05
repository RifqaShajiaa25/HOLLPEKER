/* WebDrop — Text Pressure.
   A plain-JavaScript port of the "TextPressure" component from React Bits (https://reactbits.dev),
   by David Haz, licensed MIT + Commons Clause; the effect itself comes from
   https://codepen.io/JuanFuentes/full/rgXKGQ. It is used here as part of WebDrop only.

   Each letter's weight, width and slant swell as the pointer (or a scripted "auto" point)
   gets close; taps send out ripples. Font: Roboto Flex (SIL OFL), bundled in web/fonts. */
(function (root) {
  const RIPPLE_LIFE = 1.3, MAX_RIPPLES = 6;
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

  function ripplePressure(ripples, p, now, span) {
    const band = Math.max(span * 0.14, 32);
    let total = 0;
    for (const r of ripples) {
      const age = (now - r.start) / 1000;
      if (age <= 0 || age >= RIPPLE_LIFE) continue;
      const off = (dist(r, p) - age * span * 1.25) / band;
      if (off <= -1 || off >= 1) continue;
      const fade = 1 - age / RIPPLE_LIFE;
      const swell = (1 - off * off) ** 2 * fade * fade * Math.min(1, age / 0.06);
      total = 1 - (1 - total) * (1 - swell);
    }
    return total;
  }

  /**
   * @param {HTMLElement} box   container; the title fills its width
   * @param {object} o  text, radius (0..1 of title width), smoothing, minSize, maxSize,
   *                    textColor, pressureColor, classOf(i) → extra span class,
   *                    auto() → {x,y} | null  (used while no real pointer is around),
   *                    onFrame(point, now)
   */
  function create(box, o) {
    o = Object.assign({ text: 'Pressure', radius: 0.5, smoothing: 0.5, minSize: 24, maxSize: 400,
      textColor: '#fff', pressureColor: '', classOf: () => '' }, o);
    const title = document.createElement('div');
    title.className = 'tp-title';
    title.setAttribute('aria-hidden', 'true');
    const spans = Array.from(o.text).map((c, i) => {
      const s = document.createElement('span');
      s.className = ('tp-ch ' + (o.classOf(i) || '')).trim();
      s.dataset.char = c; s.textContent = c; s.style.setProperty('--i', i);
      title.appendChild(s); return s;
    });
    box.appendChild(title);

    const cursor = { x: 0, y: 0, seen: false }, mouse = { x: 0, y: 0 }, ripples = [], applied = [];
    let gain = 1, gainTo = 1, raf = 0, last = 0, alive = true, primed = false;

    const fit = () => {
      const w = box.getBoundingClientRect().width;
      const size = Math.min(o.maxSize, Math.max(o.minSize, w / (spans.length / 2)));
      title.style.fontSize = size + 'px';
    };
    fit();
    const ro = root.ResizeObserver ? new ResizeObserver(fit) : null;
    if (ro) ro.observe(box);

    const track = (x, y) => { cursor.x = x; cursor.y = y; cursor.seen = true; };
    const onMove = e => track(e.clientX, e.clientY);
    const onTouch = e => { const t = e.touches[0]; if (t) track(t.clientX, t.clientY); };
    const onLeave = () => { cursor.seen = false; };
    addEventListener('mousemove', onMove);
    addEventListener('touchstart', onTouch, { passive: true });
    addEventListener('touchmove', onTouch, { passive: true });
    addEventListener('touchend', onLeave);
    addEventListener('touchcancel', onLeave);
    document.documentElement.addEventListener('mouseleave', onLeave);

    function tick(now) {
      raf = 0;
      if (!alive) return;
      const el = last ? Math.min(now - last, 64) : 1000 / 60;
      last = now;

      const auto = !cursor.seen && o.auto ? o.auto(now) : null;
      const target = cursor.seen ? cursor : auto;
      const tr = title.getBoundingClientRect();
      if (target) {
        if (!primed) { mouse.x = target.x; mouse.y = target.y; primed = true; }
        const lag = 1000 * o.smoothing * o.smoothing;
        const follow = lag > 1 ? 1 - Math.exp(-el / lag) : 1;
        mouse.x += (target.x - mouse.x) * follow;
        mouse.y += (target.y - mouse.y) * follow;
      }
      gain += (gainTo - gain) * (1 - Math.exp(-el / 180));
      while (ripples.length && now - ripples[0].start > RIPPLE_LIFE * 1000) ripples.shift();

      const maxDist = Math.max(tr.width * o.radius, 1);
      spans.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        const c = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
        let p = primed ? clamp01(1 - dist(mouse, c) / maxDist) : 0;
        if (ripples.length) p = 1 - (1 - p) * (1 - ripplePressure(ripples, c, now, tr.width));
        p *= gain;
        const wdth = Math.floor(25 + 126 * p), wght = Math.floor(100 + 900 * p), slnt = (-10 * p).toFixed(1);
        const tint = Math.round((1 - (1 - p) * (1 - p)) * 100);
        const color = o.pressureColor ? `color-mix(in oklab, ${o.pressureColor} ${tint}%, ${o.textColor})` : '';
        const set = `'wght' ${wght}, 'wdth' ${wdth}, 'slnt' ${slnt}`;
        const prev = applied[i];
        if (!prev || prev.set !== set || prev.color !== color) {
          s.style.fontVariationSettings = set;
          s.style.color = color;
          applied[i] = { set, color };
        }
      });
      if (o.onFrame) o.onFrame(primed ? mouse : null, now);
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    return {
      el: title, spans,
      ripple(x, y) { ripples.push({ x, y, start: performance.now() }); if (ripples.length > MAX_RIPPLES) ripples.shift(); },
      /** 1 = normal, 0 = every letter squeezed thin */
      gain(v) { gainTo = v; },
      destroy() {
        alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect();
        removeEventListener('mousemove', onMove); removeEventListener('touchstart', onTouch); removeEventListener('touchmove', onTouch);
        removeEventListener('touchend', onLeave); removeEventListener('touchcancel', onLeave);
        document.documentElement.removeEventListener('mouseleave', onLeave);
      },
    };
  }

  root.WD = root.WD || {};
  root.WD.pressure = create;
})(window);
