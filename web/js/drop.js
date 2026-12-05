/* WebDrop — the signature animation, driven by real physics:
   free-fall on the silk line, an elastic bounce when it catches, a damped pendulum swing,
   a slow twist on the line, a gentle breeze afterwards, and a hand-over-hand climb out.
   No dependencies: used in-app, in the floating window and in the desktop overlay. */
(function (root) {
  const reduce = () => root.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /**
   * opts: { image, text, title, container, size, swing, thread, bubble, bubbleInk, position,
   *         flip, round, duration(ms), stay(bool), actions(bool), onAction(fn), onDone(fn), onHover(fn) }
   */
  const ease = { out: k => 1 - Math.pow(1 - k, 3), inOut: k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, in: k => k * k * k };
  const clamp01 = k => Math.max(0, Math.min(1, k));

  /* ---------------------------------------------------------------- the acting hero
     Timing taken from the reference clip: he dives in head-first, flings his arms and leg out
     as the line catches, settles into a hang while turning to face you, breathes, looks at the
     message and waves; on Done he salutes, on Snooze he waves bye, then he pulls himself up
     hand over hand and zips out of frame. */
  const FALL = .66;  // hero fall speed: 1 = fast, ~.66 = moderate

  function actor(o) {
    const F = WD.figure;
    const host = o.container || document.body, local = !!o.container;
    const doc = host.ownerDocument || document, win = doc.defaultView || root;
    const W = local ? host.clientWidth : win.innerWidth, H = local ? host.clientHeight : win.innerHeight;
    let x = { left: .2, center: .5, right: .76 }[o.position];
    if (x == null) x = .18 + Math.random() * .64;
    const s = Math.max(.32, Math.min(o.size / 190, (H * .62) / F.HEIGHT, (W * .5) / 230)); // px per unit
    const figH = F.HEIGHT * s;
    const target = Math.max(20, Math.min(H * .2, 200) - (o.stay ? 10 : 0));
    const bubbleLeft = x > .5;
    const sw = Math.max(0, Number(o.swing) || 0);

    const rig = doc.createElement('div');
    rig.className = 'wd-rig wd-actor' + (local ? ' wd-local' : '') + (o.stay ? ' wd-stay' : '');
    rig.style.cssText = `left:${x * 100}%;width:${(110 * s).toFixed(1)}px;margin-left:${(-55 * s).toFixed(1)}px;--wd-thread:${o.thread};--wd-bubble:${o.bubble};--wd-ink:${o.bubbleInk};--wd-gap:${(70 * s + 10).toFixed(0)}px`;
    rig.innerHTML = `<div class="wd-thread"></div><div class="wd-body" style="height:${(figH * .8).toFixed(0)}px"><div class="wd-flash"></div>
      ${o.text ? `<div class="wd-bubble ${bubbleLeft ? 'wd-left' : 'wd-right'}" role="alert">
        ${o.title && o.title !== o.text ? `<b>${esc(o.title)}</b>` : ''}<p>${esc(o.text)}</p>
        ${o.actions && !o.stay ? `<div class="wd-actions"><button type="button" data-wd="done">Done ✓</button><button type="button" data-wd="snooze">${esc(o.snoozeLabel || 'Snooze')}</button></div>` : ''}
      </div>` : ''}</div>`;
    const fig = F.build(o.figure);
    fig.svg.style.cssText = `position:absolute;left:50%;top:${(-60 * s).toFixed(1)}px;width:${(420 * s).toFixed(1)}px;height:${(560 * s).toFixed(1)}px;margin-left:${(-210 * s).toFixed(1)}px;pointer-events:none`;
    const body = rig.querySelector('.wd-body'), thread = rig.querySelector('.wd-thread'), bubble = rig.querySelector('.wd-bubble');
    body.insertBefore(fig.svg, body.firstChild);
    host.appendChild(rig);

    const reduced = reduce();
    let lt = o.stay ? 3 : 0, real = 0, last = 0, raf = 0, timer = null, impact = false, shown = false, hold = false;
    let mode = 'enter', modeAt = 0, gesture = null, gestureAt = 0, leaveAction = null, acted = false;
    let L0 = -figH - 30, L = o.stay ? target : L0, climbFrom = 0, nextBlink = 2 + Math.random() * 2;
    // ---- behaviour: he keeps busy on the line instead of hanging still
    let act = null, actAt = 0, actFrom = target, rest = target, nextAct = (o.stay ? 3.4 : 2.4) + Math.random() * .6, lastAct = '';
    const ACTS = ['climb', 'bounce', 'spin', 'kick', 'look', 'climb', 'wave'];
    const DUR = { climb: 1.35, slide: 1.1, bounce: 1.5, spin: 1.7, kick: 2.2, look: 1.8, wave: 1.6 };
    function pickAct() {
      if (rest < target - 4) return 'slide';                  // after climbing up he always slides back down
      let a; do a = ACTS[Math.floor(Math.random() * ACTS.length)]; while (a === lastAct);
      return a;
    }
    function behave(q) {
      const P = F.P;
      if (!act) {
        if (lt >= nextAct && !hold) { act = pickAct(); actAt = lt; actFrom = rest; lastAct = act; }
        return { q, L: rest, spin: null, sway: 0 };
      }
      const k = lt - actAt, d = DUR[act], e = clamp01(k / d);
      rig.dataset.act = act;
      const env = Math.min(clamp01(k / .25), clamp01((d - k) / .25));   // fade gesture in & out
      let L = rest, spin = null, sway = 0;
      if (act === 'climb') {                                             // hand over hand up the line
        const n = 3, pull = d / n, i = Math.min(n - 1, Math.floor(k / pull)), f = clamp01((k - i * pull) / pull);
        const from = i === 0 ? q : (i % 2 ? P.climbA : P.climbB), to = i % 2 ? P.climbB : P.climbA;
        q = F.blend(from, to, ease.out(clamp01(f / .45)));
        const rise = Math.min(actFrom - 6, (target + 40) * .14);
        L = actFrom - rise * (i + ease.inOut(f));
        if (e >= 1) rest = L;
      } else if (act === 'slide') {                                      // let go a little and rappel back down
        const grip = Object.assign({}, P.hang, { upperR: 168, foreR: -6, upperL: -112, foreL: 30, thighL: 52, shinL: -96 });
        q = F.blend(q, grip, ease.inOut(Math.min(clamp01(k / .2), clamp01((d - k) / .35))));
        const f = clamp01(k / .55);
        L = k < .55 ? actFrom + (target - actFrom) * ease.in(f) * 1.06 : target + (target * .06 + 4) * Math.exp(-6 * (k - .55)) * Math.cos(11 * (k - .55));
        sway = 3 * Math.sin(k * 7) * (1 - e);
        if (e >= 1) rest = target;
      } else if (act === 'bounce') {                                      // bungee bob on the line
        L = rest + 16 * Math.exp(-2.2 * k) * Math.sin(10 * k) * env + 6 * env;
        q = F.blend(q, P.spread, .35 * env * (.5 + .5 * Math.sin(10 * k)));
      } else if (act === 'spin') {                                        // turns all the way round on the rope
        spin = Math.cos(Math.PI * 2 * ease.inOut(e));
        q = Object.assign({}, q, { upperL: q.upperL - 20 * env, upperR: q.upperR + 20 * env });
      } else if (act === 'kick') {                                        // pumps his legs to swing
        q = Object.assign({}, q, { thighL: q.thighL + 26 * Math.sin(6 * k) * env, shinL: q.shinL + 30 * Math.sin(6 * k + 1) * env, kneeR: q.kneeR + 10 * Math.max(0, Math.sin(6 * k + 3)) * env });
        sway = 9 * Math.sin(3 * k) * env;
      } else if (act === 'look') {                                        // looks around
        q = Object.assign({}, q, { neck: q.neck + 24 * Math.sin(3.2 * k) * env, upperL: q.upperL + 18 * env, foreL: q.foreL + 70 * env });
      } else if (act === 'wave') {
        q = F.blend(q, Object.assign({}, q, F.G.wave(k)), env);
      }
      if (e >= 1) { act = null; nextAct = lt + (rest < target - 4 ? .5 + Math.random() * .5 : .6 + Math.random() * 1.1); }
      return { q, L, spin, sway };
    }

    function pose() {
      const P = F.P;
      let q, turn = 1, sway = 0, spinNow = null;
      if (mode === 'enter') {
        const k = lt * FALL;   // FALL < 1 = a calmer, moderate fall
        q = k < .26 ? P.dive : k < .5 ? F.blend(P.dive, P.spread, ease.out(clamp01((k - .26) / .24))) : F.blend(P.spread, P.hang, ease.inOut(clamp01((k - .5) / .8)));
        turn = .3 + .7 * ease.out(clamp01(k / .75));
        const f = Math.exp(-6 * k) * (Math.cos(9 * k) + .667 * Math.sin(9 * k));   // accelerate in, overshoot on the catch, settle
        L = target + (L0 - target) * f;
        if (k > .3) sway = 10 * sw * Math.exp(-2.4 * (k - .3)) * Math.sin(6.5 * (k - .3));
        if (!impact && k >= .33) { impact = true; if (!o.stay) { rig.classList.add('wd-hit'); o.onImpact && o.onImpact(); } }
        if (k > 1.6) { mode = 'idle'; modeAt = lt; }
      } else if (mode === 'idle') {
        const b = behave(Object.assign({}, P.hang));
        q = b.q; L = b.L; spinNow = b.spin; sway += b.sway;
      } else { // leave: three pulls, then zip
        const k = lt - modeAt, pull = .3, n = 3;
        if (k < pull * n) {
          const i = Math.floor(k / pull), f = (k - i * pull) / pull;
          const from = i === 0 ? P.hang : (i % 2 ? P.climbA : P.climbB), to = i % 2 ? P.climbB : P.climbA;
          q = F.blend(from, to, ease.out(clamp01(f / .45)));
          L = climbFrom - (climbFrom * .17) * (i + ease.inOut(f));
        } else {
          const f = clamp01((k - pull * n) / .38);
          q = F.blend(P.climbA, P.tuck, ease.out(f));
          const top = climbFrom * (1 - .17 * n);
          L = top + (-figH - 40 - top) * ease.in(f);
          if (f >= 1) return false;
        }
        turn = 1 - .3 * clamp01((k - .9) / .3);
      }
      // life: breathing, idle sway, looking at the message
      const br = Math.sin(lt * 1.9);
      q = Object.assign({}, q);
      q.hipR += 1.4 * br; q.upperL -= 3 * br; q.upperR += 3 * br; q.neck += 2 * Math.sin(lt * 1.3);
      if (shown && mode !== 'leave') q.neck += (bubbleLeft ? 9 : -9) * clamp01((lt - 1.2) / .5);
      if (mode !== 'enter' && !hold) sway += 1.6 * sw * Math.sin(lt * .95);
      // gestures layered on top
      if (gesture) {
        const g = lt - gestureAt, dur = gesture === 'wave' ? 1.6 : .9;
        if (g > dur) gesture = null;
        else { const w = Math.min(clamp01(g / .22), clamp01((dur - g) / .22)); q = F.blend(q, Object.assign({}, q, F.G[gesture](g)), ease.inOut(w)); }
      }
      // blink
      let blink = 0;
      if (lt > nextBlink) { const b = lt - nextBlink; blink = b < .07 ? b / .07 : b < .14 ? 1 - (b - .07) / .07 : 0; if (b > .14) nextBlink = lt + 2.5 + Math.random() * 3; }
      fig.apply(q, turn, blink, spinNow);
      thread.style.height = Math.max(0, L).toFixed(1) + 'px';
      rig.style.transform = `translateY(${Math.min(0, L).toFixed(1)}px) rotate(${sway.toFixed(2)}deg)`;
      rig.style.setProperty('--wd-counter', (-sway * .85).toFixed(2) + 'deg');
      if (!shown && bubble && mode !== 'leave' && lt > 1.1) { shown = true; bubble.classList.add('wd-show'); if (!o.stay && !act) { gesture = 'wave'; gestureAt = lt; nextAct = Math.max(nextAct, lt + 1.8); } }
      return true;
    }

    function frame(now) {
      const dtr = Math.min(.05, (now - (last || now)) / 1000); last = now; real += dtr;
      // speed ramp: a beat of slow motion right as the line catches
      // a light speed-ramp beat as the line catches (kept subtle so the fall never drags)
      const kk = lt * FALL, ts = mode === 'enter' && kk > .28 && kk < .58 ? .7 + .3 * Math.abs((kk - .43) / .15) : 1;
      lt += dtr * Math.min(1, ts);
      if (!pose()) { rig.remove(); o.onDone && o.onDone(leaveAction || 'timeout'); return; }
      raf = win.requestAnimationFrame(frame);
    }

    function leave(action) {
      if (mode === 'leave') return;
      clearTimeout(timer);
      leaveAction = action || 'timeout';
      if (bubble) bubble.classList.remove('wd-show');
      if (reduced) { rig.remove(); o.onDone && o.onDone(leaveAction); return; }
      mode = 'leave'; modeAt = lt; climbFrom = L; hold = false;
    }

    if (reduced) { lt = 3; mode = 'idle'; L = target; if (bubble) { shown = true; bubble.classList.add('wd-show'); } pose(); }
    else raf = win.requestAnimationFrame(frame);
    if (!o.stay) rig.classList.add('wd-glint');

    rig.addEventListener('click', e => {
      const b = e.target.closest('[data-wd]');
      if (!b || acted) return;
      e.stopPropagation(); acted = true; hold = true;
      const a = b.dataset.wd;
      try { o.onAction && o.onAction(a); } catch (err) { console.error('WebDrop action failed', err); }
      bubble.classList.add('wd-ack');
      bubble.innerHTML = `<p>${esc(a === 'snooze' ? (o.snoozeText || 'Got it — I’ll be back ⏰') : (o.doneText || 'Nice work! ✓'))}</p>`;
      gesture = a === 'snooze' ? 'byebye' : 'salute'; gestureAt = lt;
      clearTimeout(timer); timer = setTimeout(() => leave(a), 1100);
    });
    body.addEventListener('pointerdown', () => { hold = true; });
    body.addEventListener('pointerenter', () => { hold = true; o.onHover && o.onHover(true); });
    body.addEventListener('pointerleave', () => { hold = false; o.onHover && o.onHover(false); });
    if (!o.stay) timer = setTimeout(() => leave('timeout'), o.duration + 1800);
    return { el: rig, dismiss: leave };
  }

  function drop(opts) {
    const o = Object.assign({ size: 110, swing: 1, thread: '#e8f1ff', bubble: '#ffffff', bubbleInk: '#0b1020',
      position: 'right', duration: 8000, actions: true }, opts);
    if (o.figure && o.figure.kind === 'buddy' && root.WD && WD.present) return WD.present(o);
    if (o.figure && o.figure.kind === 'peek' && root.WD && WD.peek) return WD.peek(o);
    if (o.figure && o.figure.kind === 'side' && root.WD && WD.sidepeek) return WD.sidepeek(Object.assign({}, o, { char: o.figure.char || 'lia' }));
    if (o.figure && root.WD && WD.figure) return actor(o);
    const host = o.container || document.body;
    const local = !!o.container;
    const doc = host.ownerDocument || document;
    const win = doc.defaultView || root;
    const W = local ? host.clientWidth : win.innerWidth, H = local ? host.clientHeight : win.innerHeight;

    let x = { left: .18, center: .5, right: .78 }[o.position];
    if (x == null) x = .15 + Math.random() * .7;
    const size = Math.max(50, Math.min(o.size, W * .45));
    const len = Math.max(40, Math.min(H * .42, 380) - (o.stay ? size * .35 : 0));
    const bubbleLeft = x > .5;

    const rig = doc.createElement('div');
    rig.className = 'wd-rig' + (local ? ' wd-local' : '') + (o.stay ? ' wd-stay' : '');
    rig.style.cssText = `left:${x * 100}%;width:${size}px;margin-left:${-size / 2}px;--wd-thread:${o.thread};--wd-bubble:${o.bubble};--wd-ink:${o.bubbleInk}`;
    rig.innerHTML = `
      <div class="wd-thread"></div>
      <div class="wd-body">
        <div class="wd-flash"></div>
        <img class="wd-char${o.round ? ' wd-round' : ''}${o.flip ? ' wd-flip' : ''}" alt="" draggable="false" src="${esc(o.image)}" style="width:${size}px;height:${o.round ? size + 'px' : 'auto'}">
        ${o.text ? `<div class="wd-bubble ${bubbleLeft ? 'wd-left' : 'wd-right'}" role="alert">
          ${o.title && o.title !== o.text ? `<b>${esc(o.title)}</b>` : ''}<p>${esc(o.text)}</p>
          ${o.actions && !o.stay ? `<div class="wd-actions"><button type="button" data-wd="done">Done ✓</button><button type="button" data-wd="snooze">${esc(o.snoozeLabel || 'Snooze')}</button></div>` : ''}
        </div>` : ''}
      </div>`;
    host.appendChild(rig);

    const thread = rig.querySelector('.wd-thread');
    const img = rig.querySelector('.wd-char');
    const bubble = rig.querySelector('.wd-bubble');
    const body = rig.querySelector('.wd-body');
    const sw = Math.max(0, Number(o.swing) || 0);

    // ---- physics state ----
    const G = 2400;                // px/s² gravity
    const K = 160, C = 7;          // line elasticity & damping
    let L = o.stay ? len : 0, Lv = 0, target = len;
    let th = o.stay ? .06 * sw : (Math.random() < .5 ? -1 : 1) * .22 * sw, om = 0; // pendulum angle / angular velocity
    let tw = 0, twv = 2.2 * sw;    // twist on the line
    let t = 0, hold = false, leaving = false, climbAt = 0, shown = false, raf = 0, last = 0, timer = null;
    let caught = !!o.stay, caughtAt = 0, impact = false, acted = false, real = 0;

    function step(dt) {
      t += dt;
      // line length: free fall, then elastic catch
      if (leaving) {
        if (t >= climbAt) { target = Math.max(0, target - 46); climbAt = t + .2; } // hand over hand
        const a = 520 * (target - L) - 30 * Lv;
        Lv += a * dt; L += Lv * dt;
      } else {
        const a = L < target ? G : G - K * (L - target) - C * Lv;
        Lv += a * dt; L += Lv * dt;
        if (!caught && L >= target) { caught = true; impact = true; }
        if (L > target && Math.abs(Lv) < 4 && Math.abs(L - target - G / K) < 1) { L = target + G / K; Lv = 0; }
      }
      // pendulum (gets livelier the more the line stretches)
      const r = Math.max(60, L + size * .6);
      const damp = hold ? 6 : 0.55;
      const breeze = Math.sin(t * .9) * .08 + Math.sin(t * 2.3 + 1) * .04;
      om += (-(G / r) * Math.sin(th) - damp * om + breeze * sw) * dt;
      th += om * dt;
      // twist decays toward a slow idle turn
      twv += (-.9 * tw - .5 * twv) * dt; tw += twv * dt;
    }

    function render() {
      thread.style.height = Math.max(0, L) + 'px';
      rig.style.transform = `rotate(${th}rad)`;
      const tx = Math.cos(tw * .9), sx = (.86 + .14 * Math.abs(tx)) * (tx < -.2 ? -1 : 1); // turning on the line
      const v = Math.abs(Lv), sy = 1 + Math.min(.22, v / 5200);                            // stretch at speed
      img.style.transform = `${o.flip ? 'rotate(180deg) ' : ''}scale(${(sx / Math.sqrt(sy)).toFixed(3)}, ${sy.toFixed(3)})`;
      img.style.filter = v > 700 ? `drop-shadow(0 10px 18px rgba(0,0,0,.45)) blur(${Math.min(2.2, v / 1100).toFixed(2)}px)` : '';
      rig.style.setProperty('--wd-counter', (-th * .85) + 'rad');
    }

    function frame(now) {
      const dtr = Math.min(.05, (now - (last || now)) / 1000); last = now; real += dtr;
      // editor's speed ramp: slow-motion for the beat when the line catches, then back to real time
      const since = caughtAt ? real - caughtAt : 0;
      const ts = !caughtAt || leaving ? 1 : since < .18 ? .28 : since < .7 ? .28 + .72 * ((since - .18) / .52) : 1;
      const dt = dtr * ts;
      for (let i = 0; i < 4; i++) step(dt / 4);
      if (impact) {
        impact = false; caughtAt = real;
        if (!o.stay) { rig.classList.add('wd-hit'); o.onImpact && o.onImpact(); }
      }
      render();
      if (!shown && bubble && L > target * .9 && t > .5) { shown = true; bubble.classList.add('wd-show'); }
      if (leaving && L < 2 && target === 0) { cancelAnimationFrame(raf); rig.remove(); o.onDone && o.onDone(leaving); return; }
      raf = win.requestAnimationFrame(frame);
    }

    if (reduce()) {
      L = len; th = 0; twv = 0; render();
      if (bubble) bubble.classList.add('wd-show');
    } else raf = win.requestAnimationFrame(frame);

    function leave(action) {
      if (leaving) return;
      clearTimeout(timer);
      if (bubble) bubble.classList.remove('wd-show');
      if (reduce()) { rig.remove(); o.onDone && o.onDone(action || 'timeout'); return; }
      leaving = action || 'timeout';
      hold = false; climbAt = Infinity;
      // the line snaps taut, then he climbs
      setTimeout(() => { target = L; climbAt = t + .15; Lv = -60; om += .6 * sw * (th > 0 ? -1 : 1); }, 220);
    }

    rig.addEventListener('click', e => {
      const b = e.target.closest('[data-wd]');
      if (!b || acted) return;
      e.stopPropagation(); acted = true; hold = true;
      const a = b.dataset.wd;
      try { o.onAction && o.onAction(a); } catch (err) { console.error('WebDrop action failed', err); }
      if (bubble) { // clear confirmation, then he leaves
        bubble.classList.add('wd-ack');
        bubble.innerHTML = `<p>${esc(a === 'snooze' ? (o.snoozeText || 'Got it — I’ll be back ⏰') : (o.doneText || 'Nice work! ✓'))}</p>`;
      }
      setTimeout(() => leave(a), 1000);
    });
    // hold still while the pointer / finger is on him so the buttons are easy to hit
    body.addEventListener('pointerdown', () => { hold = true; });
    body.addEventListener('pointerenter', () => { hold = true; o.onHover && o.onHover(true); });
    body.addEventListener('pointerleave', () => { hold = false; o.onHover && o.onHover(false); });
    if (!o.stay) { rig.classList.add('wd-glint'); timer = setTimeout(() => leave('timeout'), o.duration + 1600); }

    return { el: rig, dismiss: leave };
  }

  root.WD = root.WD || {};
  root.WD.drop = drop;
})(window);
