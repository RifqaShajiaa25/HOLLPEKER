/* WebDrop — built-in characters (original artwork, drawn as SVG so it is crisp at any size
   and needs no network). Works in the browser (window.WD.mascot) and in Node (require). */
(function (root) {
  const PRESETS = {
    vantage: { name: 'Vantage', kind: 'hero', colors: {} },
    kai:     { name: 'Kai & Mochi', kind: 'buddy' },
    mira:    { name: 'Pinky', kind: 'peek' },
    lia:     { name: 'Lia', kind: 'side' },
    frost:   { name: 'Frost', kind: 'hero', colors: { accent: '#1f8fff', accentHi: '#7cc4ff', accentLo: '#06264d', lens: '#e8faff', lensGlow: '#56ccf2' } },
    ember:   { name: 'Ember', kind: 'hero', colors: { base: '#2a1c18', baseHi: '#5e4436', baseLo: '#0b0605', accent: '#ff7a00', accentHi: '#ffb15c', accentLo: '#5a2400', lens: '#fff1c1', lensGlow: '#ffd166', trim: '#e9d8c4' } },
    webby: { name: 'Webby', body: '#e62b3c', head: '#1f3a93', legs: '#101736' },
    blu:   { name: 'Blu',   body: '#2f6bff', head: '#e62b3c', legs: '#0c1230' },
    minty: { name: 'Minty', body: '#14c79b', head: '#1b3550', legs: '#0b1a26' },
    sunny: { name: 'Sunny', body: '#ffb703', head: '#5b2a86', legs: '#24123a' },
  };

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map(v =>
      Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt))));
    return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
  }

  // Realistic hero: an original spider-themed character hanging upside-down from his line.
  function heroSvg(o = {}) {
    const C = Object.assign({
      base: '#1b1f28', baseHi: '#4a5468', baseLo: '#07080b',
      accent: '#c8102e', accentHi: '#ff5a6e', accentLo: '#55050f',
      lens: '#ffd27a', lensGlow: '#ff9f1c', trim: '#c9d1de',
    }, o);
    let gid = 0; const defs = [];
    const f = n => n.toFixed(1);
    // tapered, cylinder-shaded limb segment
    function seg(a, b, wa, wb, col, hi, lo) {
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
      const id = 'g' + (gid++), w = Math.max(wa, wb) / 2;
      defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${f((a[0]+b[0])/2 - nx*w)}" y1="${f((a[1]+b[1])/2 - ny*w)}" x2="${f((a[0]+b[0])/2 + nx*w)}" y2="${f((a[1]+b[1])/2 + ny*w)}">
  <stop offset="0" stop-color="${hi}"/><stop offset=".3" stop-color="${col}"/><stop offset=".75" stop-color="${col}"/><stop offset="1" stop-color="${lo}"/></linearGradient>`);
      const A1 = [a[0] + nx * wa / 2, a[1] + ny * wa / 2], A2 = [a[0] - nx * wa / 2, a[1] - ny * wa / 2];
      const B1 = [b[0] + nx * wb / 2, b[1] + ny * wb / 2], B2 = [b[0] - nx * wb / 2, b[1] - ny * wb / 2];
      // slight muscle bulge on one side
      const m = [(a[0]+b[0])/2, (a[1]+b[1])/2], bulge = (wa + wb) * .12;
      const M1 = [m[0] + nx * ((wa + wb) / 4 + bulge), m[1] + ny * ((wa + wb) / 4 + bulge)];
      return `<path d="M${f(A1[0])} ${f(A1[1])} Q${f(M1[0])} ${f(M1[1])} ${f(B1[0])} ${f(B1[1])} A${f(wb/2)} ${f(wb/2)} 0 0 1 ${f(B2[0])} ${f(B2[1])} L${f(A2[0])} ${f(A2[1])} A${f(wa/2)} ${f(wa/2)} 0 0 1 ${f(A1[0])} ${f(A1[1])}Z" fill="url(#${id})" stroke="${C.baseLo}" stroke-width="1.2" filter="url(#vol)"/>`;
    }
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const B = [C.base, C.baseHi, C.baseLo], R = [C.accent, C.accentHi, C.accentLo];
  
    // skeleton (upright)
    const shL = [68, 112], elL = [50, 54], haL = [60, -16];
    const shR = [172, 112], elR = [192, 58], haR = [180, -10];
    const hipL = [104, 226], knL = [66, 292], ftL = [130, 314];
    const hipR = [138, 226], knR = [141, 306], ftR = [143, 382];
  
    const arm = (sh, el, ha) => {
      const cuff = lerp(el, ha, .55);
      return seg(sh, el, 30, 21, ...B) + seg(el, cuff, 22, 18, ...B) + seg(cuff, ha, 18.5, 14.5, ...R) +
        `<circle cx="${el[0]}" cy="${el[1]}" r="6" fill="${C.baseHi}" opacity=".35"/>` +
        `<ellipse cx="${ha[0]}" cy="${ha[1] - 4}" rx="11" ry="13" fill="url(#fist)" stroke="${C.accentLo}" stroke-width="1.6" filter="url(#vol)"/>` +
        `<path d="M${ha[0]-7} ${ha[1]-8} h14" stroke="${C.accentLo}" stroke-width="1.4" opacity=".7"/>`;
    };
    const leg = (hip, kn, ft, boot = .42) => {
      const b0 = lerp(kn, ft, boot);
      return seg(hip, kn, 36, 24, ...B) + seg(kn, b0, 24, 21, ...B) + seg(b0, ft, 21.5, 16, ...R) +
        `<path d="M${f(b0[0]-11)} ${f(b0[1])} h22" stroke="${C.trim}" stroke-width="2" opacity=".8"/>` +
        `<ellipse cx="${kn[0]}" cy="${kn[1]}" rx="12" ry="10" fill="url(#pad)" stroke="${C.baseLo}" stroke-width="1.4"/>`;
    };
  
    const body = `
  <!-- bent leg (behind) -->
  ${leg(hipL, knL, ftL, .5)}
  <ellipse cx="${ftL[0] + 4}" cy="${ftL[1] + 2}" rx="13" ry="8" transform="rotate(12 ${ftL[0]} ${ftL[1]})" fill="url(#fist)" stroke="${C.accentLo}" stroke-width="1.6"/>
  <!-- arms -->
  ${arm(shL, elL, haL)}
  ${arm(shR, elR, haR)}
  <!-- straight leg -->
  ${leg(hipR, knR, ftR)}
  <path d="M131 380 Q130 396 146 398 Q160 398 158 388 Q156 378 146 378 Z" fill="url(#fist)" stroke="${C.accentLo}" stroke-width="1.6"/>
  <!-- neck -->
  <path d="M107 80 L108 104 L132 104 L133 80 Z" fill="url(#torso)" stroke="${C.baseLo}" stroke-width="2"/>
  <!-- torso (V-taper) -->
  <ellipse cx="120" cy="170" rx="58" ry="70" fill="#000" opacity=".35" filter="url(#ao)"/>
  <path id="tor" filter="url(#vol)" d="M66 100 Q120 86 174 100 Q190 108 184 136 Q168 178 156 212 Q152 230 138 232 L102 232 Q88 230 84 212 Q72 178 56 136 Q50 108 66 100 Z" fill="url(#torso)" stroke="${C.baseLo}" stroke-width="2.4"/>
  <path d="M66 100 Q120 86 174 100 Q190 108 184 136 Q168 178 156 212 Q152 230 138 232 L102 232 Q88 230 84 212 Q72 178 56 136 Q50 108 66 100 Z" fill="url(#weave)"/>
  <!-- accent V harness -->
  <path d="M70 104 L120 170 L170 104 L160 100 L120 152 L80 100 Z" fill="url(#accentG)" stroke="${C.accentLo}" stroke-width="1.4"/>
  <path d="M84 206 L120 182 L156 206 L152 214 L120 194 L88 214 Z" fill="url(#accentG)" stroke="${C.accentLo}" stroke-width="1.2" opacity=".9"/>
  <g fill="none" stroke="#000" stroke-width="1" opacity=".55"><path d="M60 128 Q90 150 96 210M180 128 Q150 150 144 210"/><path d="M100 96 Q120 104 140 96"/></g>
  <g fill="none" stroke="${C.baseHi}" stroke-width=".8" opacity=".35"><path d="M61 130 Q91 152 97 211M179 130 Q149 152 143 211"/></g>
  <!-- deltoids -->
  <ellipse cx="66" cy="116" rx="19" ry="21" fill="url(#delt)" stroke="${C.baseLo}" stroke-width="2" filter="url(#vol)"/>
  <ellipse cx="174" cy="116" rx="19" ry="21" fill="url(#delt)" stroke="${C.baseLo}" stroke-width="2" filter="url(#vol)"/>
  <!-- muscle definition -->
  <g fill="none" stroke="${C.baseLo}" stroke-width="1.8" opacity=".6" stroke-linecap="round">
  <path d="M88 132 Q104 146 120 138 Q136 146 152 132"/><path d="M120 156 V206"/>
  <path d="M106 164 Q112 167 117 164M123 164 Q128 167 134 164M107 180 Q112 183 117 180M123 180 Q128 183 133 180"/>
  <path d="M76 150 Q82 170 88 190M164 150 Q158 170 152 190" opacity=".5"/>
  </g>
  <path d="M140 108 Q158 114 160 134" stroke="${C.baseHi}" stroke-width="3" fill="none" opacity=".45" stroke-linecap="round"/>
  <!-- chest sigil: faceted hexagon with fang -->
  <g transform="translate(120 124)" filter="url(#glow)">
  <path d="M0 -11 L10 -5.5 L10 5.5 L0 11 L-10 5.5 L-10 -5.5 Z" fill="${C.baseLo}" stroke="${C.trim}" stroke-width="2"/>
  <path d="M-4 -5 L0 6 L4 -5" fill="none" stroke="${C.lens}" stroke-width="2.2" stroke-linejoin="round"/>
  </g>
  <!-- belt -->
  <path d="M96 216 L144 216 L146 234 L94 234 Z" fill="${C.baseLo}" stroke="#000" stroke-width="1.5"/>
  <rect x="112" y="218" width="16" height="14" rx="3" fill="${C.trim}"/><rect x="116" y="222" width="8" height="6" rx="1.5" fill="${C.baseLo}"/>
  <!-- head / mask -->
  <path d="M120 12 C148 12 153 40 151 58 C149 80 136 95 120 97 C104 95 91 80 89 58 C87 40 92 12 120 12 Z" fill="url(#head)" stroke="${C.baseLo}" stroke-width="2.6" filter="url(#vol)"/>
  <path d="M120 97 C106 95 97 86 93 76 Q120 86 147 76 C143 86 134 95 120 97 Z" fill="${C.baseLo}" opacity=".55"/>
  <!-- crimson brow ridge -->
  <path d="M94 44 Q106 38 120 46 Q134 38 146 44 L146 50 Q134 44 120 52 Q106 44 94 50 Z" fill="url(#accentG)" stroke="${C.accentLo}" stroke-width="1.2"/>
  <!-- lenses -->
  <g filter="url(#glow)">
  <path d="M94 53 Q108 52 118 62 Q115 72 106 73 Q97 68 93 59 Z" fill="url(#lens)" stroke="#000" stroke-width="2.6"/>
  <path d="M146 53 Q132 52 122 62 Q125 72 134 73 Q143 68 147 59 Z" fill="url(#lens)" stroke="#000" stroke-width="2.6"/>
  </g>
  <path d="M134 20 Q146 28 148 44" stroke="#fff" stroke-width="3" fill="none" opacity=".22" stroke-linecap="round"/>`;
  
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-26 -6 246 440">
  <defs>
  ${defs.join('\n')}
  <linearGradient id="torso" x1="0" x2="1"><stop offset="0" stop-color="${C.baseLo}"/><stop offset=".45" stop-color="${C.base}"/><stop offset=".78" stop-color="${C.baseHi}"/><stop offset="1" stop-color="${C.base}"/></linearGradient>
  <linearGradient id="accentG" x1="0" x2="1"><stop offset="0" stop-color="${C.accentLo}"/><stop offset=".55" stop-color="${C.accent}"/><stop offset=".85" stop-color="${C.accentHi}"/><stop offset="1" stop-color="${C.accent}"/></linearGradient>
  <radialGradient id="delt" cx=".62" cy=".38" r=".7"><stop offset="0" stop-color="${C.baseHi}"/><stop offset=".6" stop-color="${C.base}"/><stop offset="1" stop-color="${C.baseLo}"/></radialGradient>
  <radialGradient id="pad" cx=".6" cy=".35" r=".7"><stop offset="0" stop-color="${C.baseHi}"/><stop offset="1" stop-color="${C.baseLo}"/></radialGradient>
  <radialGradient id="head" cx=".64" cy=".72" r=".8"><stop offset="0" stop-color="${C.baseHi}"/><stop offset=".55" stop-color="${C.base}"/><stop offset="1" stop-color="${C.baseLo}"/></radialGradient>
  <radialGradient id="fist" cx=".62" cy=".4" r=".75"><stop offset="0" stop-color="${C.accentHi}"/><stop offset=".55" stop-color="${C.accent}"/><stop offset="1" stop-color="${C.accentLo}"/></radialGradient>
  <linearGradient id="lens" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".45" stop-color="${C.lens}"/><stop offset="1" stop-color="${C.lensGlow}"/></linearGradient>
  <pattern id="weave" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0h3v3H0zM3 3h3v3H3z" fill="#fff" opacity=".035"/></pattern>
  <filter id="vol" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
<feGaussianBlur in="SourceAlpha" stdDeviation="3.2" result="b"/>
<feSpecularLighting in="b" surfaceScale="4" specularConstant=".9" specularExponent="16" lighting-color="#dbe6ff" result="sp"><fePointLight x="300" y="470" z="230"/></feSpecularLighting>
<feComposite in="sp" in2="SourceAlpha" operator="in" result="spi"/>
<feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="4" result="n"/>
<feColorMatrix in="n" type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .09 0" result="g"/>
<feComposite in="g" in2="SourceAlpha" operator="in" result="gi"/>
<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gi"/><feMergeNode in="spi"/></feMerge>
</filter>
<filter id="ao" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
  <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <g transform="rotate(180 97 201)">
  <path d="M143 396 V408" stroke="#e8f1ff" stroke-width="2.4"/>
  ${body}
  </g>
  </svg>`;
  }

  function svg(presetKey) {
    const p = PRESETS[presetKey] || PRESETS.kai;
    if (p.kind === 'hero') return heroSvg(p.colors);
    if (p.kind === 'side') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 288"><image href="img/lia/thumb.webp" width="240" height="288"/></svg>`;
    }
    if (p.kind === 'peek') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 288"><image href="img/mira/thumb.webp" width="240" height="288"/></svg>`;
    }
    if (p.kind === 'buddy') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 412"><image href="img/kai/thumb.webp" width="240" height="412"/></svg>`;
    }
    const b = p.body, h = p.head, l = p.legs;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 230">
<defs>
<radialGradient id="ab" cx=".35" cy=".3" r=".85"><stop offset="0" stop-color="${shade(b, .45)}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="${shade(b, -.45)}"/></radialGradient>
<radialGradient id="hd" cx=".38" cy=".28" r=".9"><stop offset="0" stop-color="${shade(h, .4)}"/><stop offset=".6" stop-color="${h}"/><stop offset="1" stop-color="${shade(h, -.5)}"/></radialGradient>
<g id="legs" fill="none" stroke="${l}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
<path d="M82 108 Q44 70 24 96 Q15 108 19 122"/>
<path d="M78 120 Q34 106 16 136 Q10 148 15 160"/>
<path d="M80 134 Q40 144 27 174 Q22 186 30 194"/>
<path d="M86 146 Q58 170 55 198 Q55 209 63 214"/>
</g>
</defs>
<path d="M100 0 V30" stroke="#e8f1ff" stroke-width="2.5"/>
<use href="#legs"/><use href="#legs" transform="translate(200 0) scale(-1 1)"/>
<circle cx="100" cy="80" r="56" fill="url(#ab)"/>
<path d="M56 92 Q100 116 144 92" stroke="${shade(b, -.35)}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".55"/>
<path d="M66 64 Q100 80 134 64" stroke="${shade(b, -.35)}" stroke-width="5" fill="none" stroke-linecap="round" opacity=".4"/>
<ellipse cx="78" cy="54" rx="17" ry="10" fill="#fff" opacity=".35" transform="rotate(-32 78 54)"/>
<circle cx="100" cy="160" r="44" fill="url(#hd)"/>
<ellipse cx="84" cy="155" rx="14" ry="17" fill="#fff"/><ellipse cx="116" cy="155" rx="14" ry="17" fill="#fff"/>
<circle cx="86" cy="159" r="8.5" fill="#0b1020"/><circle cx="114" cy="159" r="8.5" fill="#0b1020"/>
<circle cx="89.5" cy="155" r="3.2" fill="#fff"/><circle cx="117.5" cy="155" r="3.2" fill="#fff"/>
<ellipse cx="69" cy="178" rx="7.5" ry="4.5" fill="#ff7a9a" opacity=".75"/><ellipse cx="131" cy="178" rx="7.5" ry="4.5" fill="#ff7a9a" opacity=".75"/>
<path d="M91 182 Q100 191 109 182" stroke="#0b1020" stroke-width="3.6" fill="none" stroke-linecap="round"/>
</svg>`;
  }

  function url(presetKey) {
    const kind = (PRESETS[presetKey] || {}).kind;
    if (kind === 'buddy') return 'img/kai/thumb.webp';
    if (kind === 'peek') return 'img/mira/thumb.webp';
    if (kind === 'side') return 'img/lia/thumb.webp';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg(presetKey));
  }

  const api = { PRESETS, svg, url };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else { root.WD = root.WD || {}; root.WD.mascot = api; }
})(typeof window !== 'undefined' ? window : globalThis);
