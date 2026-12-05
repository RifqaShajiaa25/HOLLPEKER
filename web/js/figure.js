/* WebDrop — posable hero. A real skeleton (ankle → knee → hip → spine → neck → head,
   shoulders → elbows → hands) drawn as shaded SVG parts, so the hero can act:
   dive, fling out on the catch, settle into a hang, breathe, wave, salute and climb.
   Screen-space convention: the web line is attached to his right ankle at (0,0);
   a bone angle of 0° points straight down, positive angles point to the right. */
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const DEF = { base: '#1b1f28', baseHi: '#4a5468', baseLo: '#07080b', accent: '#c8102e', accentHi: '#ff5a6e', accentLo: '#55050f', lens: '#ffd27a', lensGlow: '#ff9f1c', trim: '#c9d1de' };
  const LEN = { shin: 74, thigh: 80, torso: 104, upper: 60, fore: 56 };
  const HIP = 17, SH_X = 50, SH_Y = 98;
  let uid = 0;

  // ---------------------------------------------------------------- poses (degrees)
  // shinR: abs; kneeR: thigh vs shin; hipR: torso vs thigh; thighL: rel to torso (0 = alongside the hooked leg);
  // shinL: rel to thighL; upperL/R: rel to torso (0 = hanging past the head); foreL/R: rel to upper; neck: head vs torso
  const P = {
    dive:   { shinR: 0, kneeR: 0,  hipR: 0,  thighL: 8,  shinL: 0,    upperL: -10,  foreL: 0,   upperR: 10,  foreR: 0,   neck: 0 },
    spread: { shinR: -4, kneeR: 6, hipR: 6,  thighL: 58, shinL: -75,  upperL: -118, foreL: 34,  upperR: 112, foreR: -28, neck: -8 },
    hang:   { shinR: 0, kneeR: 0,  hipR: 0,  thighL: 40, shinL: -118, upperL: -74,  foreL: 56,  upperR: 76,  foreR: -58, neck: 4 },
    climbA: { shinR: 0, kneeR: 14, hipR: -10, thighL: 30, shinL: -128, upperL: -128, foreL: 46,  upperR: 172, foreR: -8,  neck: -6 },
    climbB: { shinR: 0, kneeR: 14, hipR: -10, thighL: 30, shinL: -128, upperL: -172, foreL: 8,   upperR: 128, foreR: -46, neck: 6 },
    tuck:   { shinR: 0, kneeR: 70, hipR: -60, thighL: 20, shinL: -150, upperL: -160, foreL: 60,  upperR: 160, foreR: -60, neck: -20 },
  };
  // gestures blended on top of the current pose (only the listed joints)
  const G = {
    wave:   t => ({ upperR: 108, foreR: -40 + 32 * Math.sin(t * 13) }),
    salute: () => ({ upperR: 34, foreR: -146, neck: -6 }),
    byebye: t => ({ upperL: -108, foreL: 40 + 30 * Math.sin(t * 13) }),
  };

  const rad = d => d * Math.PI / 180;
  const dir = a => [Math.sin(rad(a)), Math.cos(rad(a))];
  const rot = (a, x, y) => { const c = Math.cos(rad(a)), s = Math.sin(rad(a)); return [x * c + y * s, -x * s + y * c]; };
  const add = (p, v, k = 1) => [p[0] + v[0] * k, p[1] + v[1] * k];

  function blend(a, b, k) { const o = {}; for (const j in a) o[j] = a[j] + ((b[j] == null ? a[j] : b[j]) - a[j]) * k; return o; }

  // ---------------------------------------------------------------- drawing helpers (local frame: bone runs from (0,0) down to (0,len))
  function capsule(len, w0, w1, fill, stroke, bulge = 0) {
    const m = (w0 + w1) / 4;
    return `<path d="M${-w0 / 2} 0 Q${-(m + bulge)} ${len / 2} ${-w1 / 2} ${len} A${w1 / 2} ${w1 / 2} 0 0 0 ${w1 / 2} ${len} Q${m + bulge * .4} ${len / 2} ${w0 / 2} 0 A${w0 / 2} ${w0 / 2} 0 0 0 ${-w0 / 2} 0Z" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>`;
  }
  const hl = (len, w, c) => `<path d="M${w * .2} ${len * .12} L${w * .16} ${len * .86}" stroke="${c}" stroke-width="${w * .16}" stroke-linecap="round" opacity=".4"/>`;

  function build(colors) {
    const C = Object.assign({}, DEF, colors || {});
    const id = 'wdf' + (++uid), u = n => `url(#${id}${n})`;
    const defs = `<defs>
      <linearGradient id="${id}b" x1="0" x2="1"><stop offset="0" stop-color="${C.baseLo}"/><stop offset=".45" stop-color="${C.base}"/><stop offset=".8" stop-color="${C.baseHi}"/><stop offset="1" stop-color="${C.base}"/></linearGradient>
      <linearGradient id="${id}r" x1="0" x2="1"><stop offset="0" stop-color="${C.accentLo}"/><stop offset=".5" stop-color="${C.accent}"/><stop offset=".82" stop-color="${C.accentHi}"/><stop offset="1" stop-color="${C.accent}"/></linearGradient>
      <radialGradient id="${id}f" cx=".62" cy=".38" r=".75"><stop offset="0" stop-color="${C.accentHi}"/><stop offset=".55" stop-color="${C.accent}"/><stop offset="1" stop-color="${C.accentLo}"/></radialGradient>
      <radialGradient id="${id}h" cx=".64" cy=".3" r=".8"><stop offset="0" stop-color="${C.baseHi}"/><stop offset=".55" stop-color="${C.base}"/><stop offset="1" stop-color="${C.baseLo}"/></radialGradient>
      <radialGradient id="${id}d" cx=".62" cy=".4" r=".7"><stop offset="0" stop-color="${C.baseHi}"/><stop offset=".6" stop-color="${C.base}"/><stop offset="1" stop-color="${C.baseLo}"/></radialGradient>
      <linearGradient id="${id}l" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fffaf0"/><stop offset=".45" stop-color="${C.lens}"/><stop offset="1" stop-color="${C.lensGlow}"/></linearGradient>
      <pattern id="${id}w" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0h3v3H0zM3 3h3v3H3z" fill="#fff" opacity=".045"/></pattern>
    </defs>`;

    // limbs ------------------------------------------------------------
    const leg = (bootAtStart) => ({
      thigh: capsule(LEN.thigh, 42, 29, u('b'), C.baseLo, 5) + hl(LEN.thigh, 36, C.baseHi) + capsule(LEN.thigh, 42, 29, u('w'), 'none', 5),
      shin: bootAtStart
        ? capsule(LEN.shin, 21, 29, u('b'), C.baseLo, 4) + capsule(LEN.shin * .5, 21, 25, u('r'), C.accentLo, 1) +
          `<path d="M-11 ${LEN.shin * .5} h22" stroke="${C.trim}" stroke-width="2"/><ellipse cx="0" cy="-5" rx="15" ry="11" fill="${u('f')}" stroke="${C.accentLo}" stroke-width="1.3"/>` +
          `<ellipse cx="0" cy="${LEN.shin}" rx="12" ry="10" fill="${u('d')}" stroke="${C.baseLo}" stroke-width="1.2"/>`
        : capsule(LEN.shin, 29, 21, u('b'), C.baseLo, 4) + `<g transform="translate(0 ${LEN.shin * .5})">${capsule(LEN.shin * .5, 25, 21, u('r'), C.accentLo, 1)}</g>` +
          `<path d="M-11 ${LEN.shin * .5} h22" stroke="${C.trim}" stroke-width="2"/><ellipse cx="3" cy="${LEN.shin + 5}" rx="11" ry="16" fill="${u('f')}" stroke="${C.accentLo}" stroke-width="1.3"/>` +
          `<ellipse cx="0" cy="0" rx="12" ry="10" fill="${u('d')}" stroke="${C.baseLo}" stroke-width="1.2"/>`,
    });
    const arm = {
      upper: `<circle cx="0" cy="0" r="21" fill="${u('d')}" stroke="${C.baseLo}" stroke-width="1.5"/>` + capsule(LEN.upper, 32, 23, u('b'), C.baseLo, 5) + hl(LEN.upper, 28, C.baseHi),
      fore: capsule(LEN.fore, 24, 18, u('b'), C.baseLo, 4) + `<g transform="translate(0 ${LEN.fore * .5})">${capsule(LEN.fore * .5, 21, 18, u('r'), C.accentLo, 1)}</g>` +
        `<path d="M-9 ${LEN.fore * .5} h18" stroke="${C.trim}" stroke-width="1.8"/>` +
        `<ellipse cx="0" cy="${LEN.fore + 8}" rx="12.5" ry="14" fill="${u('f')}" stroke="${C.accentLo}" stroke-width="1.3"/>` +
        `<path d="M-6 ${LEN.fore + 2} h12" stroke="${C.accentLo}" stroke-width="1.2" opacity=".7"/>`,
    };
    // torso: pelvis at (0,0), chest/shoulders toward +y --------------------
    const torso = `
      <path d="M-30 -6 Q-25 30 -33 58 Q-46 86 -60 100 Q0 118 60 100 Q46 86 33 58 Q25 30 30 -6 Q0 -12 -30 -6Z" fill="${u('b')}" stroke="${C.baseLo}" stroke-width="2"/>
      <path d="M-30 -6 Q-25 30 -33 58 Q-46 86 -60 100 Q0 118 60 100 Q46 86 33 58 Q25 30 30 -6 Q0 -12 -30 -6Z" fill="${u('w')}"/>
      <path d="M-48 98 L0 46 L48 98 L38 102 L0 60 L-38 102Z" fill="${u('r')}" stroke="${C.accentLo}" stroke-width="1.2"/>
      <path d="M-26 10 L0 26 L26 10 L24 2 L0 16 L-24 2Z" fill="${u('r')}" stroke="${C.accentLo}" stroke-width="1" opacity=".9"/>
      <g fill="none" stroke="${C.baseLo}" stroke-width="1.7" opacity=".6" stroke-linecap="round">
        <path d="M-30 86 Q-15 76 0 82 Q15 76 30 86"/><path d="M0 18 V62"/>
        <path d="M-13 50 Q-8 47 -3 50M3 50 Q8 47 13 50M-12 36 Q-7 33 -3 36M3 36 Q7 33 12 36"/>
      </g>
      <path d="M18 92 Q34 84 36 66" stroke="${C.baseHi}" stroke-width="3" fill="none" opacity=".4" stroke-linecap="round"/>
      <g transform="translate(0 76)"><path d="M0 -11 L10 -5.5 L10 5.5 L0 11 L-10 5.5 L-10 -5.5Z" fill="${C.baseLo}" stroke="${C.trim}" stroke-width="2"/>
        <path d="M-4 5 L0 -6 L4 5" fill="none" stroke="${C.lens}" stroke-width="2.2" stroke-linejoin="round"/></g>
      <path d="M-26 -8 L26 -8 L25 8 L-25 8Z" fill="${C.baseLo}"/><rect x="-8" y="-6" width="16" height="12" rx="3" fill="${C.trim}"/><rect x="-4" y="-3" width="8" height="6" rx="1.5" fill="${C.baseLo}"/>`;
    // head: neck base at (0,0), crown toward +y (he is upside down) ----------
    const head = `<g transform="scale(1.12)">
      <path d="M-11 -4 L-12 18 L12 18 L11 -4Z" fill="${u('b')}" stroke="${C.baseLo}" stroke-width="1.5"/>
      <path d="M0 80 C-29 80 -33 54 -31 38 C-29 18 -16 8 0 7 C16 8 29 18 31 38 C33 54 29 80 0 80Z" fill="${u('h')}" stroke="${C.baseLo}" stroke-width="2.4"/>
      <path d="M0 7 C-12 8 -22 15 -26 24 Q0 15 26 24 C22 15 12 8 0 7Z" fill="${C.baseLo}" opacity=".5"/>
      <path d="M-27 54 Q-14 60 0 52 Q14 60 27 54 L27 48 Q14 54 0 46 Q-14 54 -27 48Z" fill="${u('r')}" stroke="${C.accentLo}" stroke-width="1.1"/>
      <g class="wdf-eyes"><path d="M-26 46 Q-12 47 -2 38 Q-5 29 -13 28 Q-22 32 -27 40Z" fill="${u('l')}" stroke="#000" stroke-width="2.4"/>
      <path d="M26 46 Q12 47 2 38 Q5 29 13 28 Q22 32 27 40Z" fill="${u('l')}" stroke="#000" stroke-width="2.4"/></g>
      <path d="M14 74 Q26 66 28 52" stroke="#fff" stroke-width="3" fill="none" opacity=".2" stroke-linecap="round"/></g>`;

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '-210 -60 420 560');
    svg.setAttribute('class', 'wd-fig');
    svg.innerHTML = defs + `<g class="wdf-root">
      <g data-b="thighL">${leg(false).thigh}</g><g data-b="shinL">${leg(false).shin}</g>
      <g data-b="upperL">${arm.upper}</g><g data-b="foreL">${arm.fore}</g>
      <g data-b="torso">${torso}</g><g data-b="head">${head}</g>
      <g data-b="thighR">${leg(true).thigh}</g><g data-b="shinR">${leg(true).shin}</g>
      <g data-b="upperR">${arm.upper}</g><g data-b="foreR">${arm.fore}</g></g>`;
    const B = {}; svg.querySelectorAll('[data-b]').forEach(g => (B[g.dataset.b] = g));
    const rootG = svg.querySelector('.wdf-root'), eyes = svg.querySelector('.wdf-eyes');
    const set = (name, p, a) => B[name].setAttribute('transform', `translate(${p[0].toFixed(2)} ${p[1].toFixed(2)}) rotate(${(-a).toFixed(2)})`);

    /** apply a pose; turn = 0..1 (0 = side-on, 1 = facing you), blink = 0..1 */
    function apply(q, turn = 1, blink = 0, spin = null) {
      const ank = [0, 0];
      const aShin = q.shinR, aThigh = aShin + q.kneeR, aTorso = aThigh + q.hipR;
      const knee = add(ank, dir(aShin), LEN.shin);
      const hipR = add(knee, dir(aThigh), LEN.thigh);
      const pel = add(hipR, rot(aTorso, HIP, 0), -1);
      const hipL = add(pel, rot(aTorso, -HIP, 0));
      const aThL = aTorso + 180 + q.thighL, kneeL = add(hipL, dir(aThL), LEN.thigh), aShL = aThL + q.shinL;
      const shL = add(pel, rot(aTorso, -SH_X, SH_Y)), shR = add(pel, rot(aTorso, SH_X, SH_Y));
      const aUL = aTorso + q.upperL, aUR = aTorso + q.upperR;
      const elL = add(shL, dir(aUL), LEN.upper), elR = add(shR, dir(aUR), LEN.upper);
      set('shinR', ank, aShin); set('thighR', knee, aThigh); set('torso', pel, aTorso);
      set('head', add(pel, rot(aTorso, 0, LEN.torso)), aTorso + q.neck);
      set('thighL', hipL, aThL); set('shinL', kneeL, aShL);
      set('upperL', shL, aUL); set('foreL', elL, aUL + q.foreL);
      set('upperR', shR, aUR); set('foreR', elR, aUR + q.foreR);
      const sx = spin == null ? .5 + .5 * turn : Math.sign(spin || 1) * Math.max(.14, Math.abs(spin)); // spin: -1..1 turns him around the line
      rootG.setAttribute('transform', `scale(${sx.toFixed(3)} 1)`);
      eyes.setAttribute('transform', `translate(0 ${37 * blink}) scale(1 ${(1 - .85 * blink).toFixed(2)})`);
    }
    apply(P.hang);
    return { svg, apply };
  }

  root.WD = root.WD || {};
  root.WD.figure = { build, P, G, blend, HEIGHT: 340 };
})(window);
