/* WebDrop — "Kai & Mochi": the boy in the orange puffer jacket and his Shiba Inu, built from
   the user's own 3D render (cut out, upscaled and split into layers: standing body, waving body,
   waving hand, dog and eyelids), animated like a stop-motion figurine.
   WD.present(opts) is the presenter: he hops to the centre of the screen, smiles, waves "Hi"
   and delivers the reminder. Same options/return value as WD.drop, so it plugs in anywhere. */
(function (root) {
  const SIZE = [646, 1108];                 // layer canvas (px)
  const WRIST = [119, 336], FEET = [249, 1085], DOG = [544, 1085];
  const ASPECT = SIZE[0] / SIZE[1];
  const pct = (v, i) => (v / SIZE[i] * 100).toFixed(2) + '%';
  let BASE = 'img/kai/';
  try { if (root.document) BASE = new URL('img/kai/', root.document.baseURI).href; } catch (e) {}
  const src = n => BASE + n + '.webp';
  // warm the cache so the first appearance is instant
  try { if (root.Image) ['stand', 'wave', 'hand', 'dog', 'blink', 'cuff'].forEach(n => { const i = new root.Image(); i.src = src(n); }); } catch (e) {}

  /* ------------------------------------------------------------------ little sounds */
  let actx = null;
  function ac() { try { if (!actx) { const C = root.AudioContext || root.webkitAudioContext; if (!C) return null; actx = new C(); } if (actx.state === 'suspended') actx.resume(); return actx; } catch (e) { return null; } }
  function bark() {
    const c = ac(); if (!c) return;
    [0, .17].forEach(off => {
      const t = c.currentTime + off, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(260, t + .11);
      f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.4;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + .13);
      o.connect(f).connect(g).connect(c.destination); o.start(t); o.stop(t + .15);
    });
  }
  function pop() {
    const c = ac(); if (!c) return;
    const t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(1180, t + .09);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .22);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + .24);
  }

  /* ------------------------------------------------------------------ presenter */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp01 = k => Math.max(0, Math.min(1, k));
  const smooth = k => { k = clamp01(k); return k * k * (3 - 2 * k); };
  const env = (t, d, a = .3, b = .3) => t < 0 || t > d ? 0 : smooth(Math.min(t / a, (d - t) / b, 1));

  function present(opts) {
    const o = Object.assign({ duration: 8000, actions: true, bubble: '#ffffff', bubbleInk: '#0b1020' }, opts);
    const host = o.container || document.body, local = !!o.container;
    const doc = host.ownerDocument || document, win = doc.defaultView || root;
    const W = local ? host.clientWidth : win.innerWidth, H = local ? host.clientHeight : win.innerHeight;
    const hasText = !!o.text;
    const side = hasText && local && H < 330;                 // short stages: message beside him
    let figH = local ? (side ? H * .9 : hasText ? H * .62 : H * .8) : Math.max(240, Math.min(H * .56, 520, W * .9 / ASPECT));
    if (side) figH = Math.min(figH, (W * .46) / ASPECT);
    figH = Math.max(80, figH);
    const figW = figH * ASPECT;
    const bubbleSpace = hasText && !side ? Math.min(170, H * .3) : 0;
    const top = Math.max(local ? 4 : bubbleSpace + 10, (H - figH - bubbleSpace) / 2 + bubbleSpace);
    const cxp = side ? W * .3 : W / 2;

    const wrap = doc.createElement('div');
    wrap.className = 'wd-present wd-kai' + (local ? ' wd-local' : '') + (o.stay ? ' wd-stay' : '');
    wrap.style.cssText = `--wd-bubble:${o.bubble};--wd-ink:${o.bubbleInk}`;
    const img = (n, cls) => `<img class="${cls}" src="${src(n)}" alt="" draggable="false">`;
    wrap.innerHTML = `
      <div class="wd-body wd-pfig" style="left:${(cxp - figW / 2).toFixed(1)}px;top:${top.toFixed(1)}px;width:${figW.toFixed(1)}px;height:${figH.toFixed(1)}px">
        <div class="k-shadow"></div>
        <div class="k-dog" style="transform-origin:${pct(DOG[0], 0)} ${pct(DOG[1], 1)}">${img('dog', 'k-l')}</div>
        <div class="k-man" style="transform-origin:${pct(FEET[0], 0)} ${pct(FEET[1], 1)}">
          <div class="k-wavepose">${img('cuff', 'k-l')}<div class="k-hand" style="transform-origin:${pct(WRIST[0], 0)} ${pct(WRIST[1], 1)}">${img('hand', 'k-l')}</div>${img('wave', 'k-l')}</div>
          <div class="k-standpose">${img('stand', 'k-l')}${img('blink', 'k-l k-blink')}</div>
        </div>
        <div class="wd-hipop">Hi!</div><div class="wd-woof">Woof!</div>
        ${hasText ? `<div class="wd-bubble ${side ? 'wd-side' : 'wd-top'}" role="alert">
          ${o.title && o.title !== o.text ? `<b>${esc(o.title)}</b>` : ''}<p>${esc(o.text)}</p>
          ${o.actions && !o.stay ? `<div class="wd-actions"><button type="button" data-wd="done">Done ✓</button><button type="button" data-wd="snooze">${esc(o.snoozeLabel || 'Snooze')}</button></div>` : ''}
        </div>` : ''}
      </div>`;
    host.appendChild(wrap);
    if (!local) {
      doc.documentElement.classList.add('wd-presenting');
      wrap.style.cssText += `;--wd-sx:${(cxp / W * 100).toFixed(1)}%;--wd-sy:${((top + figH * .55) / H * 100).toFixed(1)}%;--wd-sw:${(figH * 1.05).toFixed(0)}px;--wd-sh:${(figH * .85).toFixed(0)}px`;
    }
    const $ = s => wrap.querySelector(s);
    const fig = $('.wd-pfig'), man = $('.k-man'), dogEl = $('.k-dog'), hand = $('.k-hand'), wavePose = $('.k-wavepose'), standPose = $('.k-standpose');
    const blinkEl = $('.k-blink'), shadow = $('.k-shadow'), bubble = $('.wd-bubble'), hiPop = $('.wd-hipop'), woof = $('.wd-woof');
    const reduced = root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    // ---- timeline
    const walkDist = local ? Math.min(W * .45, figW * 1.4) : Math.min(W / 2 + figW / 2, 620);
    const WALK = o.stay ? 0 : 1.5;
    let t = 0, last = 0, raf = 0, timer = null, mode = 'enter', modeAt = 0, leaveAction = null, acted = false;
    let gest = 'hi', gestAt = o.stay ? .5 : WALK + .1, nextAct = WALK + 5, lastAct = '', nextBlink = WALK + 1.2, shown = false, dogAct = null, dogAt = 0;
    let look = 0, lookT = 0, lookUntil = 0, xNow = o.stay ? 0 : -walkDist, waving = false, popAt = -9;
    const G = { hi: 2.6, bye: 1.8, happy: 2.0, wave: 2.0, bounce: 1.3, sway: 2.4, dog: .1 };
    const ACTS = ['wave', 'bounce', 'sway', 'dog', 'wave', 'sway'];

    function setWave(on) {
      if (on === waving) return; waving = on; popAt = t;
      wavePose.style.opacity = on ? 1 : 0; standPose.style.opacity = on ? 0 : 1;
    }

    function frame(now) {
      const dt = Math.min(.05, (now - (last || now)) / 1000); last = now; t += dt;
      let y = 0, rot = 0, sx = 1, sy = 1, handRot = 0, wantWave = false;
      let dy = 0, drot = 0, dsx = 1;
      const breath = Math.sin(t * 2.2) * .006;
      // --- moving across: a toy-figurine waddle, the dog trotting beside him
      let hop = 0;
      if (mode === 'enter' && t < WALK) {
        const k = t / WALK, p = 1 - Math.pow(1 - k, 2);
        xNow = -walkDist * (1 - p); hop = 1 - k * .6;
        wrap.style.setProperty('--wd-in', clamp01(k * 3).toFixed(3));
      } else if (mode === 'enter') {
        xNow = 0; wrap.style.setProperty('--wd-in', 1);
        const k = t - WALK; if (k < .4) { const s = Math.sin(k / .4 * Math.PI); sy -= s * .045; sx += s * .03; } // lands
      }
      if (mode === 'leave') {
        const k = clamp01((t - modeAt - 1) / 1.5);
        if (k > 0) { xNow = walkDist * Math.pow(k, 1.6); hop = .4 + k * .6; wrap.style.setProperty('--wd-in', clamp01((1 - k) * 2.5).toFixed(3)); }
        if (k >= 1) return finish();
      }
      if (hop > 0) {
        const ph = t * 2 * Math.PI * 2.6;
        rot += Math.sin(ph) * 4 * hop; y -= Math.abs(Math.sin(ph)) * figH * .025 * hop;
        const pd = ph + 1.4; dy -= Math.abs(Math.sin(pd * 1.5)) * figH * .03 * hop; drot += Math.sin(pd * 1.5) * 4 * hop;
      }

      // --- gestures
      if (gest) {
        const g = t - gestAt, d = G[gest];
        if (g > d) gest = null;
        else if (g >= 0) {
          if (gest === 'hi' || gest === 'wave' || gest === 'bye') {
            wantWave = g < d - .15;
            const e = env(g, d, .25, .3), rate = gest === 'bye' ? 3.2 : 2.6;
            handRot = Math.sin(g * rate * Math.PI * 2) * 13 * e;
            rot += Math.sin(g * rate * Math.PI * 2 + 1) * .8 * e;
            if (gest === 'hi') hiPop.classList.toggle('on', g > .3 && g < 1.9);
          } else if (gest === 'happy') {
            wantWave = true;
            handRot = Math.sin(g * 3.4 * Math.PI * 2) * 14;
            const j = g < 1.3 ? Math.abs(Math.sin(g / .65 * Math.PI)) : 0;
            y -= j * figH * .09; if (j < .12 && g < 1.3) { sy -= .05; sx += .035; } else { sy += j * .03; }
            dy -= Math.abs(Math.sin(g / .45 * Math.PI)) * figH * .06 * (g < 1.8 ? 1 : 0); dsx = Math.cos(g * Math.PI * 2);
          } else if (gest === 'bounce') {
            const j = Math.abs(Math.sin(g / .65 * Math.PI)) * env(g, d, .05, .2);
            y -= j * figH * .035; sy += j * .02 - (j < .1 ? .02 : 0);
            dy -= j * figH * .025;
          } else if (gest === 'sway') {
            const e = env(g, d, .5, .5); rot += Math.sin(g * Math.PI * 1.6) * 3 * e;
            drot += Math.sin(g * Math.PI * 1.6 + 1) * 5 * e;
          } else if (gest === 'dog') {
            if (!dogAct) { dogAct = 'hop'; dogAt = t; }
          }
        }
      }
      // --- dog's own moves
      if (dogAct) {
        const g = t - dogAt, d = dogAct === 'bark' ? 1.1 : 1.4;
        if (g > d) { dogAct = null; woof.classList.remove('on'); }
        else {
          const j = Math.abs(Math.sin(g / .34 * Math.PI)) * (g < (dogAct === 'bark' ? .68 : 1.02) ? 1 : 0);
          dy -= j * figH * .045; drot += Math.sin(g * 9) * 6 * env(g, d, .1, .3);
          dsx *= 1 - j * .04;
        }
      }
      drot += Math.sin(t * 3.1) * .8;          // little idle wiggle
      // --- pointer: lean a little towards it
      look += (lookT - look) * Math.min(1, dt * 6);
      if (t < lookUntil) rot += look * 1.6;
      // --- blink (standing pose)
      let blink = 0;
      if (t > nextBlink) { const b = t - nextBlink; blink = b < .12 ? 1 : 0; if (b > .12) nextBlink = t + 2.4 + Math.random() * 3; }
      blinkEl.style.opacity = blink && !waving ? 1 : 0;

      setWave(wantWave || (mode === 'leave' && gest === 'bye'));
      // pose switch "pop" (hides the swap, reads like stop-motion)
      const pp = t - popAt; if (pp >= 0 && pp < .22) { const s = Math.sin(pp / .22 * Math.PI); sy += s * .03; sx -= s * .015; }

      man.style.transform = `translateY(${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${(sy + breath).toFixed(4)})`;
      hand.style.transform = `rotate(${handRot.toFixed(2)}deg)`;
      dogEl.style.transform = `translateY(${dy.toFixed(1)}px) rotate(${drot.toFixed(2)}deg) scale(${dsx.toFixed(3)}, 1)`;
      shadow.style.transform = `scale(${(1 - Math.min(.35, -y / figH * 2.5)).toFixed(3)}, 1)`;
      fig.style.transform = `translateX(${xNow.toFixed(1)}px)`;

      if (!shown && hasText && mode !== 'leave' && t > WALK + .45) { shown = true; bubble.classList.add('wd-show'); }
      if (mode === 'enter' && t > WALK + G.hi + .1) mode = 'idle';
      if (mode === 'idle' && !gest && !dogAct && t > nextAct) {
        let a; do a = ACTS[Math.floor(Math.random() * ACTS.length)]; while (a === lastAct);
        lastAct = a; gest = a; gestAt = t; nextAct = t + (G[a] || 1.4) + 2.2 + Math.random() * 2.5;
      }
      raf = win.requestAnimationFrame(frame);
    }

    function finish() { wrap.remove(); o.onDone && o.onDone(leaveAction || 'timeout'); }

    function leave(action) {
      if (mode === 'leave') return;
      clearTimeout(timer);
      leaveAction = action || 'timeout';
      if (reduced) return finish();
      if (action !== 'done') { gest = 'bye'; gestAt = t; }
      hiPop.classList.remove('on');
      mode = 'leave'; modeAt = t;
      setTimeout(() => { if (bubble) bubble.classList.remove('wd-show'); wrap.classList.add('wd-out'); }, action === 'done' ? 1300 : 900);
    }

    // ---- interaction
    fig.addEventListener('click', e => {
      const b = e.target.closest('[data-wd]');
      if (b) {
        if (acted) return;
        e.stopPropagation(); acted = true;
        const a = b.dataset.wd;
        try { o.onAction && o.onAction(a); } catch (err) { console.error('WebDrop action failed', err); }
        bubble.classList.add('wd-ack');
        bubble.innerHTML = `<p>${esc(a === 'snooze' ? (o.snoozeText || 'Got it — we’ll be back ⏰') : (o.doneText || 'Yay, nice work! ✓'))}</p>`;
        if (a === 'done') { gest = 'happy'; gestAt = t; }
        clearTimeout(timer); timer = setTimeout(() => leave(a), a === 'done' ? 700 : 900);
        setTimeout(() => { if (wrap.isConnected) { leaveAction = a; finish(); } }, 6000); // safety net: always gone after an action
        return;
      }
      if (e.target.closest('.wd-bubble') || mode === 'leave') return;
      const r = fig.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
      if (fx > .72 && fy > .68) { dogAct = 'bark'; dogAt = t; woof.classList.remove('on'); void woof.offsetWidth; woof.classList.add('on'); bark(); }
      else if (!gest || gest === 'bounce' || gest === 'sway') { gest = 'wave'; gestAt = t; pop(); }
    });
    const onMove = e => {
      const r = fig.getBoundingClientRect(); if (!r.width) return;
      const dx = e.clientX - (r.left + r.width * .43);
      lookT = Math.max(-1, Math.min(1, dx / 400)); lookUntil = t + 1.5;
    };
    win.addEventListener('pointermove', onMove);
    const deadline = Date.now() + o.duration + 2600;
    fig.addEventListener('pointerenter', () => { if (!acted && mode !== 'leave') clearTimeout(timer); o.onHover && o.onHover(true); });
    fig.addEventListener('pointerleave', () => {
      o.onHover && o.onHover(false);
      if (!o.stay && mode !== 'leave' && !acted) { clearTimeout(timer); timer = setTimeout(() => leave('timeout'), Math.max(3500, deadline - Date.now())); }
    });

    const cleanup = new MutationObserver(() => {
      if (wrap.isConnected) return;
      if (!local && !doc.querySelector('.wd-present:not(.wd-local)')) doc.documentElement.classList.remove('wd-presenting');
      win.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); clearTimeout(timer); cleanup.disconnect();
    });
    cleanup.observe(host, { childList: true });

    if (reduced) {
      setWave(true); wrap.style.setProperty('--wd-in', 1); mode = 'idle';
      if (bubble) { shown = true; bubble.classList.add('wd-show'); }
    } else { raf = win.requestAnimationFrame(frame); }
    if (!o.stay) timer = setTimeout(() => leave('timeout'), o.duration + 2600);
    return { el: wrap, dismiss: leave };
  }

  const api = { present, bark, src, thumb: () => src('thumb') };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.WD = root.WD || {}; root.WD.buddy = api; root.WD.present = present; }
})(typeof window !== 'undefined' ? window : globalThis);
