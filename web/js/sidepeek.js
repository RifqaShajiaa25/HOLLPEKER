/* WebDrop — side peek: a character leans out from behind the left edge of the screen.
   Used by "Lia" (built from the user's own picture: cut out, split into body / fingers /
   eyelid layers) for reminders and for little visits, and by "Mira" for her visits.

   WD.sidepeek(opts) — same options and return value as WD.drop / WD.present, plus:
     char: 'lia' | 'mira'   ambient: true → a short visit (no message), then she hides again
   She leans out around a pivot at her hips (not a slide), keeps part of her body off-screen,
   blinks, blushes, looks around, reacts to the pointer and taps, then leans back behind the edge. */
(function (root) {
  let BASE = 'img/';
  try { if (root.document) BASE = new URL('img/', root.document.baseURI).href; } catch (e) {}
  const CHARS = {
    // size: layer px · edge: x where the wall's edge is · hit: head+body box (x0,y0,x1,y1) · bubble: point right of her face
    lia:  { dir: 'lia/', size: [550, 941], edge: 90, hands: true, hit: [110, 30, 500, 700], grip: 690, face: [355, 280], cheeks: [[290, 300], [430, 330]], drop: 0, mask: false },
    mira: { dir: 'mira/', size: [600, 1102], edge: 4, hands: false, hit: [40, 60, 560, 760], face: [440, 420], cheeks: [[245, 520], [500, 500]], drop: .3, mask: true, scale: .62 },
  };
  const src = (c, n) => BASE + c.dir + n + '.webp';
  try { if (root.Image) ['body', 'hands', 'blink'].forEach(n => { const i = new root.Image(); i.src = src(CHARS.lia, n); }); } catch (e) {}

  /* ------------------------------------------------------------------ sounds */
  let actx = null;
  function ac() { try { if (!actx) { const C = root.AudioContext || root.webkitAudioContext; if (!C) return null; actx = new C(); } if (actx.state === 'suspended') actx.resume(); return actx; } catch (e) { return null; } }
  function tone(freqs, gap, vol, len) {
    const c = ac(); if (!c) return;
    freqs.forEach((f, i) => {
      const t = c.currentTime + i * gap, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02);
    });
  }

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp01 = k => Math.max(0, Math.min(1, k));
  const ease = k => { k = clamp01(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };      // in-out cubic
  const settle = k => { k = clamp01(k); return 1 - Math.exp(-5.5 * k) * Math.cos(7 * k) * (1 - k * .15); };   // soft overshoot
  const env = (t, d, a = .3, b = .3) => t < 0 || t > d ? 0 : ease(Math.min(t / a, (d - t) / b, 1));

  let live = null;          // one side peek at a time per page

  function sidepeek(opts) {
    const o = Object.assign({ duration: 8000, actions: true, bubble: '#ffffff', bubbleInk: '#0b1020', char: 'lia' }, opts);
    const C = CHARS[o.char] || CHARS.lia;
    const host = o.container || document.body, local = !!o.container;
    const doc = host.ownerDocument || document, win = doc.defaultView || root;
    if (live && live.el.isConnected && !local) live.dismiss('replaced', true);
    const W = local ? host.clientWidth : win.innerWidth, H = local ? host.clientHeight : win.innerHeight;
    const hasText = !!o.text && !o.ambient;

    // ---- size: tall enough to feel present, never more than ~60% of the width
    const visW = C.size[0] - C.edge, aspect = visW / C.size[1];
    let figH = Math.min(H * (local ? .8 : .78), (W * (W < 600 ? .62 : .42)) / aspect, local ? 9999 : 760);
    figH = Math.max(120, figH * (C.scale || 1));
    const s = figH / C.size[1];
    const strip = Math.max(local ? 6 : 12, C.edge * s);
    const bottom = -figH * C.drop;                                   // how far she reaches below the screen
    const figTop = H - figH - bottom;
    const px = v => v.toFixed(1) + 'px', P = (x, y) => [x * s, y * s];

    // bubble: beside her face if there is room, otherwise above her head
    const [fx, fy] = P(C.face[0] - C.edge, C.face[1]);
    const besideX = strip + fx + 70 * s + 14, roomRight = W - besideX - 12;
    const beside = roomRight >= 190;

    const wrap = doc.createElement('div');
    wrap.className = 'wd-present wd-sidepeek' + (local ? ' wd-local' : '') + (o.ambient ? ' wd-ambient' : '') + (o.stay ? ' wd-stay' : '');
    wrap.style.cssText = `--wd-bubble:${o.bubble};--wd-ink:${o.bubbleInk};--strip:${px(strip)}`;
    if (local && o.stay && !hasText) wrap.classList.add('sp-mirror');     // small previews: she peeks in from the right edge
    const [h0x, h0y] = P(C.hit[0], C.hit[1]), [h1x, h1y] = P(C.hit[2], C.hit[3]);
    const cheek = C.cheeks.map(([x, y]) => { const [a, b] = P(x, y); return `<i class="sp-blush" style="left:${px(a)};top:${px(b)};width:${px(70 * s)};height:${px(46 * s)}"></i>`; }).join('');
    const figBox = `left:${px(-C.edge * s)};top:${px(figTop)};width:${px(C.size[0] * s)};height:${px(figH)};transform-origin:${px(C.edge * s)} ${px((C.grip || C.size[1]) * s)}`;   // she pivots where she holds the edge
    wrap.innerHTML = `
      <div class="sp-slab"></div>
      <div class="sp-clip" style="left:${px(strip)}">
        <div class="sp-fig${C.mask ? ' sp-fade' : ''}" style="${figBox}">
          <img class="sp-l" src="${src(C, 'body')}" alt="" draggable="false">
          <img class="sp-l sp-blink" src="${src(C, 'blink')}" alt="" draggable="false">
          ${cheek}
          <div class="wd-body sp-hit" style="left:${px(h0x)};top:${px(h0y)};width:${px(h1x - h0x)};height:${px(h1y - h0y)}"></div>
          <div class="sp-doodle" style="left:${px((C.face[0] + 150) * s)};top:${px((C.face[1] - 120) * s)};width:${px(Math.max(34, 90 * s))}">
            <svg viewBox="0 0 60 80" aria-hidden="true"><path class="d1" d="M14 26 L24 6 M30 28 L48 18"/><path class="d2" d="M30 74 C10 60 6 46 16 40 C24 36 30 44 30 48 C30 44 38 36 46 40 C56 46 50 60 30 74Z"/></svg>
          </div>
        </div>
      </div>
      ${C.hands ? `<div class="sp-handclip" style="width:${px(strip + 40 * s)}"><div class="sp-hands" style="${figBox};left:${px(strip - C.edge * s)}"><img class="sp-l" src="${src(C, 'hands')}" alt="" draggable="false"></div></div>` : ''}
      ${hasText ? `<div class="wd-body sp-say ${beside ? 'beside' : 'above'}" style="${beside
          ? `left:${px(besideX)};top:${px(Math.max(10, figTop + fy - 90 * s))};max-width:${px(Math.min(280, roomRight))}`
          : `left:${px(12)};right:${px(12)};bottom:${px(H - figTop - 10 * s + 8)}`}">
        <div class="wd-bubble ${beside ? 'wd-right' : 'sp-up'}" role="alert">
          ${o.title && o.title !== o.text ? `<b>${esc(o.title)}</b>` : ''}<p class="sp-text"></p>
          ${o.actions && !o.stay ? `<div class="wd-actions"><button type="button" data-wd="done">Done ✓</button><button type="button" data-wd="snooze">${esc(o.snoozeLabel || 'Snooze')}</button></div>` : ''}
        </div></div>` : ''}`;
    host.appendChild(wrap);
    if (!local && hasText) doc.documentElement.classList.add('wd-presenting');
    const $ = q => wrap.querySelector(q);
    const fig = $('.sp-fig'), hands = $('.sp-hands'), handClip = $('.sp-handclip'), blinkEl = $('.sp-blink'), hit = $('.sp-hit'), say = $('.sp-say'), bubble = $('.wd-bubble'), doodle = $('.sp-doodle');
    const blush = wrap.querySelectorAll('.sp-blush');
    const reduced = root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (hasText) {
      const p = $('.sp-text');
      if (root.WD && WD.mira && WD.mira.blurText) { const play = WD.mira.blurText(p, o.text); wrap._play = play; } else p.textContent = o.text;
    }

    // ---- timeline (seconds)
    const IN = .35, REVEAL = 1.5;                  // slab arrives · slow lean-out
    const LEAN = IN + REVEAL + .7;                  // a little further in
    const visit = o.ambient ? 6.2 : Infinity;       // short visits leave by themselves
    let t = 0, last = 0, raf = 0, timer = null, leaving = false, leaveAt = 0, leaveAction = null, acted = false, hover = false;
    let nextBlink = IN + REVEAL + .4, look = 0, lookT = 0, giggleAt = -9, shown = false, held = 0, doodleAt = -9;

    function pose() {
      // r: how far out (0 hidden … 1 like the picture) · l: extra lean · a: extra angle
      let r, l = 0, a = 0, y = 0, k;
      const tt = t - held;
      if (!leaving) {
        r = ease((t - IN) / REVEAL);
        a += 2.6 * Math.sin(clamp01((t - IN - REVEAL * .7) / .9) * Math.PI) * (1 - clamp01((t - IN - REVEAL * .7) / .9));   // a soft overshoot as she arrives
        l = ease((tt - LEAN) / 1.1) * (1 - ease((tt - LEAN - 2.6) / 1.2) * .6);                    // lean further, pause, ease back a bit
        a += 2.2 * env(tt - (IN + REVEAL - .2), 1.6, .5, .6);                                     // head tilt as she arrives
        a += Math.sin(Math.max(0, tt - LEAN - 1.2) * 1.4) * 2.4 * env(tt - LEAN - 1.2, 3.2, .6, .6); // looking around
        a += Math.sin(t * 1.3) * .5;                                                              // alive: breathing sway
        y += Math.sin(t * 2.1) * figH * .003;
      } else {
        k = (t - leaveAt - .3) / .95;                 // she lets go of the edge first
        r = 1 - ease(k); l = lastL * (1 - ease(k * 1.8)); a = lastA * (1 - ease(k * 1.4)) - 4 * env(k, 1, .3, .4);
      }
      const g = t - giggleAt;
      if (g >= 0 && g < .9) { a += Math.sin(g * 34) * 1.6 * (1 - g / .9); y -= Math.abs(Math.sin(g * 11)) * figH * .01; }
      a += look * 2.5;
      return { r, l, a, y };
    }
    let lastL = 0, lastA = 0;

    function frame(now) {
      const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; t += dt;
      if (hover && !leaving && t - held > LEAN + 1.5 && o.ambient) held += dt;        // hovering keeps her around
      const { r, l, a, y } = pose();
      if (!leaving) { lastL = l; lastA = a; }
      const hide = 1 - r;
      // physical lean: she pivots at her hips behind the edge, the upper body swinging out first
      const x = -figH * aspect * .95 * hide;          // only to hide her; never pulls her body away from the edge
      const rot = -16 * hide + l * 4.5 + a;
      const sc = 1 + l * .03;
      const tf = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      fig.style.transform = tf;
      if (hands) {
        // the fingers are part of her body (same movement, so they never drift); once she is most of
        // the way out they unroll from the edge onto the wall, and roll back in before she leaves
        hands.style.transform = tf;
        const u = leaving ? 1 - ease((t - leaveAt) / .3) : ease((t - IN - REVEAL * .8) / .45);
        handClip.style.clipPath = `inset(0 0 0 ${(strip * (1 - ease(u))).toFixed(1)}px)`;
      }
      wrap.style.setProperty('--slab', (leaving ? 1 - clamp01((t - leaveAt - 1.1) / .35) : clamp01(t / IN)).toFixed(3));
      // blink (sometimes twice)
      let b = 0;
      if (t > nextBlink) { const d = t - nextBlink; b = d < .1 || (d > .2 && d < .3 && nextBlink % 1 < .35) ? 1 : 0; if (d > .32) nextBlink = t + 1.8 + Math.random() * 3.2; }
      blinkEl.style.opacity = b;
      // little expressions: blush while she leans in / is hovered, doodles pop at the pause
      const bl = clamp01(l * .7 + (hover ? .5 : 0) + (t - giggleAt < 1.2 ? .6 : 0));
      blush.forEach(e => (e.style.opacity = (bl * .55).toFixed(3)));
      if (doodleAt < 0 && !leaving && t - held > LEAN + .5) { doodleAt = t; doodle.classList.add('on'); }
      look += (lookT - look) * Math.min(1, dt * 3); lookT *= Math.pow(.4, dt);

      if (hasText && !shown && !leaving && t > IN + REVEAL * .8) { shown = true; say.classList.add('on'); bubble.classList.add('wd-show'); setTimeout(() => wrap._play && wrap._play(), 120); }
      if (o.ambient && !leaving && t - held > visit) leave('timeout');
      if (leaving && t - leaveAt > 1.5) return finish();
      raf = win.requestAnimationFrame(frame);
    }

    function finish() { if (!wrap.isConnected) return; wrap.remove(); o.onDone && o.onDone(leaveAction || 'timeout'); }
    function leave(action, now) {
      if (leaving) return;
      clearTimeout(timer);
      leaveAction = action || 'timeout';
      if (reduced || now) return finish();
      leaving = true; leaveAt = t; doodle.classList.remove('on');
      if (bubble) { bubble.classList.remove('wd-show'); say && say.classList.remove('on'); }
    }

    // ---- interaction
    hit.addEventListener('click', () => {
      if (leaving) return;
      giggleAt = t; doodle.classList.remove('on'); void doodle.offsetWidth; doodle.classList.add('on');
      tone([880, 1320], .08, .08, .22);
    });
    if (say) say.addEventListener('click', e => {
      const btn = e.target.closest('[data-wd]'); if (!btn || acted) return;
      e.stopPropagation(); acted = true;
      const a = btn.dataset.wd;
      try { o.onAction && o.onAction(a); } catch (err) { console.error('WebDrop action failed', err); }
      bubble.classList.add('wd-ack');
      bubble.innerHTML = `<p>${esc(a === 'snooze' ? (o.snoozeText || 'Okay, I’ll peek back later ⏰') : (o.doneText || 'Yay, well done! ✓'))}</p>`;
      giggleAt = t; doodle.classList.remove('on'); void doodle.offsetWidth; doodle.classList.add('on');
      if (a === 'done') tone([784, 988, 1319], .08, .1, .35); else tone([660, 520], .1, .08, .25);
      clearTimeout(timer); timer = setTimeout(() => leave(a), 1300);
      setTimeout(() => { if (wrap.isConnected) { leaveAction = a; finish(); } }, 6000);
    });
    const onMove = e => {
      const r = fig.getBoundingClientRect(); if (!r.width) return;
      lookT = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height * .3)) / 400));
    };
    win.addEventListener('pointermove', onMove);
    const deadline = Date.now() + o.duration + 2600;
    [hit, say].forEach(el => el && el.addEventListener('pointerenter', () => { hover = true; if (!acted && !leaving && hasText) clearTimeout(timer); o.onHover && o.onHover(true); }));
    [hit, say].forEach(el => el && el.addEventListener('pointerleave', () => {
      hover = false; o.onHover && o.onHover(false);
      if (hasText && !o.stay && !leaving && !acted) { clearTimeout(timer); timer = setTimeout(() => leave('timeout'), Math.max(3500, deadline - Date.now())); }
    }));

    const cleanup = new MutationObserver(() => {
      if (wrap.isConnected) return;
      if (!local && !doc.querySelector('.wd-present:not(.wd-local):not(.wd-ambient)')) doc.documentElement.classList.remove('wd-presenting');
      win.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); clearTimeout(timer); cleanup.disconnect();
      if (live && live.el === wrap) live = null;
    });
    cleanup.observe(host, { childList: true });

    if (reduced) {
      fig.style.transform = 'none'; if (hands) { hands.style.transform = 'none'; handClip.style.clipPath = 'none'; } wrap.style.setProperty('--slab', 1);
      if (say) { shown = true; say.classList.add('on'); bubble.classList.add('wd-show'); wrap._play && wrap._play(); }
      if (o.ambient) timer = setTimeout(() => leave('timeout'), 4000);
    } else raf = win.requestAnimationFrame(frame);
    if (hasText && !o.stay) timer = setTimeout(() => leave('timeout'), o.duration + 2600);
    const api = { el: wrap, dismiss: leave };
    if (!local) live = api;
    return api;
  }

  /* ------------------------------------------------------------------ little visits now and then */
  let visitTimer = null, visitOpts = null;
  function visits(opts) {          // opts: { char, enabled(), first, min, max } — or null to stop
    clearTimeout(visitTimer); visitOpts = opts;
    if (!opts) return;
    const plan = ms => { visitTimer = setTimeout(go, ms); };
    const go = () => {
      if (!visitOpts) return;
      const busy = document.hidden || (visitOpts.enabled && !visitOpts.enabled()) ||
        document.querySelector('.wd-present:not(.wd-local), .wd-rig:not(.wd-local), .modal, #splash');
      if (!busy) (visitOpts.show ? visitOpts.show() : sidepeek({ char: visitOpts.char, ambient: true }));
      plan((visitOpts.min || 30000) + Math.random() * ((visitOpts.max || 70000) - (visitOpts.min || 30000)));
    };
    plan(opts.first || 9000);
  }

  const api = { sidepeek, visits, CHARS, thumb: c => src(CHARS[c] || CHARS.lia, 'thumb') };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.WD = root.WD || {}; root.WD.side = api; root.WD.sidepeek = sidepeek; }
})(typeof window !== 'undefined' ? window : globalThis);
