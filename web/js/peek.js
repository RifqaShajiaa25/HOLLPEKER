/* WebDrop — "Pinky": the girl in the colourful hoodie, built from the user's own render
   (cut out, upscaled 4x, plus painted layers for blinking and a big smile).
   WD.peek(opts) is her presenter: she pops up from behind the taskbar at the bottom-right of the
   screen (the Windows taskbar in the desktop app, the bottom bar on phones), smiles and tells you
   the reminder. Same options and return value as WD.drop / WD.present. ambient: true = a short hello.

   The speech-bubble text uses a port of the default effect of React Bits' "BlurText"
   (https://reactbits.dev, David Haz, MIT + Commons Clause), used here as part of WebDrop only. */
(function (root) {
  const IMG = [600, 1102];                    // body / blink layer size (px)
  const ASPECT = IMG[0] / IMG[1];
  let BASE = 'img/mira/';
  try { if (root.document) BASE = new URL('img/mira/', root.document.baseURI).href; } catch (e) {}
  const src = n => BASE + n + '.webp';
  try { if (root.Image) ['body', 'blink', 'smile'].forEach(n => { const i = new root.Image(); i.src = src(n); }); } catch (e) {}

  /* ------------------------------------------------------------------ sounds */
  let actx = null;
  function ac() { try { if (!actx) { const C = root.AudioContext || root.webkitAudioContext; if (!C) return null; actx = new C(); } if (actx.state === 'suspended') actx.resume(); return actx; } catch (e) { return null; } }
  function tone(freqs, gap, vol, len) {
    const c = ac(); if (!c) return;
    freqs.forEach((f, i) => {
      const t = c.currentTime + i * gap, o = c.createOscillator(), g = c.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .02);
    });
  }
  const chime = () => tone([784, 988, 1319], .09, .12, .45);       // she pops up
  const blip = () => tone([1046, 1568], .07, .1, .2);              // tap / hearts
  const yay = () => tone([784, 988, 1175, 1568], .08, .12, .35);   // done

  /* ------------------------------------------------------------------ React Bits BlurText (default "blur" effect) */
  function blurText(p, text, o) {
    o = Object.assign({ delay: 90, step: .35, blur: 10, distance: 14 }, o);
    const words = String(text).split(' ');
    p.textContent = '';
    const sr = document.createElement('span'); sr.className = 'wd-sr'; sr.textContent = text; p.appendChild(sr);
    const pieces = words.map((w, i) => {
      const s = document.createElement('span');
      s.className = 'wd-bt'; s.setAttribute('aria-hidden', 'true');
      s.textContent = i < words.length - 1 ? w + ' ' : w;
      s.style.opacity = 0; p.appendChild(s); return s;
    });
    return function play() {
      pieces.forEach((s, i) => {
        const kf = [
          { filter: `blur(${o.blur}px)`, opacity: 0, transform: `translateY(${-o.distance}px)` },
          { filter: `blur(${o.blur / 2}px)`, opacity: .5, transform: `translateY(${o.distance / 10}px)`, offset: .5 },
          { filter: 'blur(0px)', opacity: 1, transform: 'translateY(0)' },
        ];
        if (s.animate) s.animate(kf, { duration: o.step * 2000, delay: i * o.delay, easing: 'cubic-bezier(.33, 1, .68, 1)', fill: 'both' });
        else s.style.opacity = 1;
      });
    };
  }

  /* ------------------------------------------------------------------ presenter */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp01 = k => Math.max(0, Math.min(1, k));
  const smooth = k => { k = clamp01(k); return k * k * (3 - 2 * k); };
  const backOut = k => { k = clamp01(k); const c = 1.6; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  const env = (t, d, a = .25, b = .25) => t < 0 || t > d ? 0 : smooth(Math.min(t / a, (d - t) / b, 1));

  function peek(opts) {
    const o = Object.assign({ duration: 8000, actions: true, bubble: '#ffffff', bubbleInk: '#0b1020' }, opts);
    const host = o.container || document.body, local = !!o.container;
    const doc = host.ownerDocument || document, win = doc.defaultView || root;
    const W = local ? host.clientWidth : win.innerWidth, H = local ? host.clientHeight : win.innerHeight;
    const hasText = !!o.text && !o.ambient;

    // ---- where is the "taskbar"? the desktop overlay ends at the real taskbar; in the app it is the bottom nav (phones)
    let bar = 0;
    if (!local) {
      const nav = doc.querySelector('.nav');
      const r = nav && getComputedStyle(nav).display !== 'none' && nav.getBoundingClientRect();
      if (r && r.height > 0 && r.width > W * .5 && r.top > H * .6) bar = H - r.top + 2;
    }
    // ---- size: the top ~60% of her (head, shoulders, hoodie) stands above the bar
    const SHOW = .86, margin = local ? 6 : Math.max(14, W * .03);
    let visH = local ? H * (o.size || .8) : Math.min((H - bar) * .5, 440);
    let girlH = visH / SHOW, girlW = girlH * ASPECT;
    const maxW = local ? W * .5 : W * (W < 600 ? .5 : .26);
    if (girlW > maxW) { girlW = maxW; girlH = girlW / ASPECT; visH = girlH * SHOW; }
    const head = visH * .14, clipH = visH + head;
    const room = W - margin - girlW * .86;
    const beside = hasText && room >= 210;

    const wrap = doc.createElement('div');
    wrap.className = 'wd-present wd-peek wd-stand' + (local ? ' wd-local' : '') + (o.stay ? ' wd-stay' : '') + (o.ambient ? ' wd-ambient' : '');
    wrap.style.cssText = `--wd-bubble:${o.bubble};--wd-ink:${o.bubbleInk}`;
    const px = v => v.toFixed(1) + 'px';
    wrap.innerHTML = `
      <div class="p-shadow" style="right:${px(margin + girlW * .12)};bottom:${px(bar - 6)};width:${px(girlW * .76)}"></div>
      <div class="p-clip" style="right:${px(margin)};bottom:${px(bar)};width:${px(girlW)};height:${px(clipH)}">
        <div class="p-girl" style="top:${px(head)};width:${px(girlW)};height:${px(girlH)}">
          <img class="w-l" src="${src('body')}" alt="" draggable="false">
          <img class="w-l p-smile" src="${src('smile')}" alt="" draggable="false">
          <img class="w-l w-blink" src="${src('blink')}" alt="" draggable="false">
          <div class="wd-body p-hit"></div>
        </div>
      </div>
      <div class="w-fx" style="right:${px(margin)};bottom:${px(bar)};width:${px(girlW)};height:${px(clipH)}"></div>
      ${hasText ? `<div class="wd-body p-say ${beside ? 'beside' : 'above'}" style="${beside
          ? `right:${px(margin + girlW * .84)};bottom:${px(bar + visH * .5)};max-width:${px(Math.min(280, room - 12))}`
          : `right:${px(margin)};left:${px(12)};bottom:${px(bar + clipH + 6)}`}">
        <div class="wd-bubble ${beside ? 'wd-left' : 'p-up'}" role="alert">
          ${o.title && o.title !== o.text ? `<b>${esc(o.title)}</b>` : ''}<p class="w-say"></p>
          ${o.actions && !o.stay ? `<div class="wd-actions"><button type="button" data-wd="done">Done ✓</button><button type="button" data-wd="snooze">${esc(o.snoozeLabel || 'Snooze')}</button></div>` : ''}
        </div></div>` : ''}`;
    host.appendChild(wrap);
    if (!local && hasText) doc.documentElement.classList.add('wd-presenting');
    if (!o.ambient && !o.stay) setTimeout(chime, 300);
    const $ = q => wrap.querySelector(q);
    const girl = $('.p-girl'), smileEl = $('.p-smile'), blinkEl = $('.w-blink'), hit = $('.p-hit'), say = $('.p-say'), bubble = $('.wd-bubble'), fx = $('.w-fx'), shadow = $('.p-shadow');
    const reduced = root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const playText = hasText ? blurText($('.w-say'), o.text) : null;

    function burst(n, kind) {
      for (let i = 0; i < n; i++) {
        const e = doc.createElement('i');
        e.className = 'w-heart' + (kind === 'star' ? ' star' : '');
        e.textContent = kind === 'star' ? '✦' : '♥';
        e.style.cssText = `left:${(25 + Math.random() * 50).toFixed(0)}%;top:${(head + visH * (.15 + Math.random() * .25)).toFixed(0)}px;--dx:${((Math.random() - .65) * girlW * 1.1).toFixed(0)}px;--dy:${(-visH * (.4 + Math.random() * .4)).toFixed(0)}px;--rz:${((Math.random() - .5) * 60).toFixed(0)}deg;animation-delay:${(i * .07).toFixed(2)}s;font-size:${(girlW * (.08 + Math.random() * .05)).toFixed(0)}px`;
        fx.appendChild(e); setTimeout(() => e.remove(), 1700);
      }
    }

    // ---- timeline
    const RISE = .15;
    let t = 0, last = 0, raf = 0, timer = null, mode = 'enter', modeAt = 0, leaveAction = null, acted = false, hover = false;
    let gest = null, gestAt = 0, nextAct = 3.4, lastAct = '', nextBlink = 1.6, shown = false, look = 0, lookT = 0, smile = 0, held = 0;
    const G = { hello: 1.3, nod: 1.1, tilt: 2.2, giggle: 1.0, peekaboo: 1.7, yay: 1.6, sway: 2.6, hop: 1.0 };
    const ACTS = ['tilt', 'hop', 'sway', 'peekaboo', 'nod', 'sway', 'tilt'];
    const visit = o.ambient ? 5.6 : Infinity;

    function frame(now) {
      const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; t += dt;
      if (o.ambient && hover && mode !== 'leave') held += dt;
      let y = 0, rot = 0, sx = 1, sy = 1;
      // rise up from behind the taskbar, settle with a little bounce
      let up = mode === 'leave' ? 1 - smooth((t - modeAt - .1) / .5) : backOut((t - RISE) / .8);
      y += clipH * 1.02 * (1 - up);
      const land = t - RISE - .55; if (mode !== 'leave' && land > 0 && land < .35) { const k = Math.sin(land / .35 * Math.PI); sy -= k * .035; sx += k * .02; }
      // alive: breathing, a gentle sway, looking towards the pointer
      rot += Math.sin(t * 1.1) * 1.4 + look * 4;
      sy += Math.sin(t * 2.2) * .006;
      if (gest) {
        const g = t - gestAt, d = G[gest];
        if (g > d) gest = null;
        else if (g >= 0) {
          if (gest === 'hello' || gest === 'nod') { const k = Math.sin(clamp01(g / d) * Math.PI * 2) * env(g, d, .1, .2); y += k * visH * .03; rot -= k * 2.5; }
          else if (gest === 'tilt') rot += 7 * env(g, d, .35, .45) * (lastAct === 'tilt2' ? -1 : 1);
          else if (gest === 'sway') rot += Math.sin(g / d * Math.PI * 2) * 4.5 * env(g, d, .4, .4);
          else if (gest === 'giggle') { rot += Math.sin(g * 40) * 2.4 * env(g, d, .05, .3); y -= Math.abs(Math.sin(g * 12)) * visH * .02; }
          else if (gest === 'hop') { const j = Math.abs(Math.sin(g / .5 * Math.PI)) * (g < 1 ? 1 : 0); y -= j * head * .9; if (j < .15) { sy -= .03; sx += .02; } }
          else if (gest === 'peekaboo') { const k = g < .4 ? smooth(g / .4) : g < .95 ? 1 : 1 - backOut((g - .95) / .6); y += k * visH * .8; }
          else if (gest === 'yay') { const j = Math.abs(Math.sin(g / .4 * Math.PI)) * (g < 1.2 ? 1 : 0); y -= j * head; sy += j * .02; rot += Math.sin(g * 9) * 3 * env(g, d, .1, .3); }
        }
      }
      // she smiles as soon as she sees you, and keeps smiling
      const want = mode === 'leave' ? .6 : t > RISE + .55 ? 1 : 0;
      smile += (want - smile) * Math.min(1, dt * 5);
      smileEl.style.opacity = smile.toFixed(3);
      let b = 0;
      if (t > nextBlink) { const d = t - nextBlink; b = d < .11 || (d > .24 && d < .33 && nextBlink % 1 < .3) ? 1 : 0; if (d > .36) nextBlink = t + 2.2 + Math.random() * 3; }
      blinkEl.style.opacity = b;
      look += (lookT - look) * Math.min(1, dt * 4); lookT *= Math.pow(.5, dt);

      girl.style.transform = `translateY(${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
      shadow.style.opacity = (up * (1 - Math.min(.6, Math.max(0, -y) / visH * 3))).toFixed(3);

      if (!shown && hasText && mode !== 'leave' && t > RISE + .9) { shown = true; say.classList.add('on'); bubble.classList.add('wd-show'); setTimeout(playText, 120); }
      if (mode === 'enter' && t > RISE + .7 && !gest && t < RISE + .9) { gest = 'hello'; gestAt = t; burst(3, 'heart'); }
      if (mode === 'enter' && t > RISE + 2) mode = 'idle';
      if (mode === 'idle' && !gest && t > nextAct) {
        let a; do a = ACTS[Math.floor(Math.random() * ACTS.length)]; while (a === lastAct);
        lastAct = a === 'tilt' && Math.random() < .5 ? 'tilt2' : a; gest = a; gestAt = t; nextAct = t + G[a] + 1.8 + Math.random() * 2.4;
      }
      if (o.ambient && mode !== 'leave' && t - held > visit) leave('timeout');
      if (mode === 'leave' && t - modeAt > .75) return finish();
      raf = win.requestAnimationFrame(frame);
    }

    function finish() { if (!wrap.isConnected) return; wrap.remove(); o.onDone && o.onDone(leaveAction || 'timeout'); }
    function leave(action) {
      if (mode === 'leave') return;
      clearTimeout(timer);
      leaveAction = action || 'timeout';
      if (reduced) return finish();
      if (bubble) { bubble.classList.remove('wd-show'); say.classList.remove('on'); }
      mode = 'leave'; modeAt = t; gest = null;
    }

    // ---- interaction
    hit.addEventListener('click', () => { if (mode === 'leave') return; gest = 'giggle'; gestAt = t; burst(4, 'heart'); blip(); });
    if (say) say.addEventListener('click', e => {
      const btn = e.target.closest('[data-wd]'); if (!btn || acted) return;
      e.stopPropagation(); acted = true;
      const a = btn.dataset.wd;
      try { o.onAction && o.onAction(a); } catch (err) { console.error('WebDrop action failed', err); }
      bubble.classList.add('wd-ack');
      bubble.innerHTML = `<p>${esc(a === 'snooze' ? (o.snoozeText || 'Okay, I’ll come back ⏰') : (o.doneText || 'Yay, well done! ✓'))}</p>`;
      if (a === 'done') { gest = 'yay'; gestAt = t; burst(9, 'heart'); burst(5, 'star'); yay(); } else { gest = 'nod'; gestAt = t; blip(); }
      clearTimeout(timer); timer = setTimeout(() => leave(a), a === 'done' ? 1500 : 1100);
      setTimeout(() => { if (wrap.isConnected) { leaveAction = a; finish(); } }, 6000);   // safety net
    });
    const onMove = e => {
      const r = girl.getBoundingClientRect(); if (!r.width) return;
      lookT = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 600));
    };
    win.addEventListener('pointermove', onMove);
    const deadline = Date.now() + o.duration + 2600;
    [hit, say].forEach(el => el && el.addEventListener('pointerenter', () => { hover = true; if (!acted && mode !== 'leave' && hasText) clearTimeout(timer); o.onHover && o.onHover(true); }));
    [hit, say].forEach(el => el && el.addEventListener('pointerleave', () => {
      hover = false; o.onHover && o.onHover(false);
      if (hasText && !o.stay && mode !== 'leave' && !acted) { clearTimeout(timer); timer = setTimeout(() => leave('timeout'), Math.max(3500, deadline - Date.now())); }
    }));

    const cleanup = new MutationObserver(() => {
      if (wrap.isConnected) return;
      if (!local && !doc.querySelector('.wd-present:not(.wd-local):not(.wd-ambient)')) doc.documentElement.classList.remove('wd-presenting');
      win.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); clearTimeout(timer); cleanup.disconnect();
    });
    cleanup.observe(host, { childList: true });

    if (reduced) {
      girl.style.transform = 'none'; smileEl.style.opacity = 1; mode = 'idle';
      if (say) { shown = true; say.classList.add('on'); bubble.classList.add('wd-show'); playText && playText(); }
      if (o.ambient) timer = setTimeout(() => leave('timeout'), 4000);
    } else raf = win.requestAnimationFrame(frame);
    if (hasText && !o.stay) timer = setTimeout(() => leave('timeout'), o.duration + 2600);
    return { el: wrap, dismiss: leave };
  }

  const api = { peek, blurText, src, thumb: () => src('thumb') };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.WD = root.WD || {}; root.WD.mira = api; root.WD.peek = peek; }
})(typeof window !== 'undefined' ? window : globalThis);
