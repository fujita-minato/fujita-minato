// Rebuild the self-contained profile banner with node scripts/pip-power/build.cjs.
const fs = require('node:fs');
const path = require('node:path');
const { Ink, Pip, Act } = require('./engine.js');
const glyphs = require('./glyphs.json');
const { ink, oval, star, R } = Ink;

const W = 880, H = 300, GY = 264, STAND = 694;
// Times are in seconds. HIT and OFF are when Pip connects and disconnects the plug.
const T = 14, FPS = 12, HIT = 2.35, OFF = 12.35;
const WORD_START = 3.2, WORD_DURATION = 1.5;
const WORDS = ['Requirements', 'Architecture', 'AWS cloud', 'Robotics', 'Monitoring', 'AI agents'];
const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
const lerp = (a, b, t) => a + (b - a) * t;

// Glyph data contains advance width (a), sketch (s) and solid outlines (b).
function letters(text, x, y, size, mode) {
  let s = '',
    k = 0;
  for (const c of text) {
    if (c === ' ') {
      x += size * 0.2;
      continue;
    }
    const g = glyphs[c],
      r = Ink.rng(k++ * 97 + c.charCodeAt(0)),
      t = R((r() - 0.5) * 3.4),
      dy = R((r() - 0.5) * 0.03 * size);
    s +=
      `<g transform="translate(${R(x)} ${R(y + dy)}) scale(${size / 1000}) rotate(${t} ${g.a / 2} -350)">` +
      (mode === 'sketch'
        ? `<path d="${g.s}" fill="none" stroke="#a5a196" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`
        : `<path d="${g.b[0]}" fill-rule="evenodd"/>`) +
      '</g>';
    x += (g.a * size) / 1000;
  }
  return [s, x];
}
const [solid, x1] = letters('Minato', 46, 172, 188),
  [sketch] = letters('Minato', 46, 172, 188, 'sketch'),
  DOT = [x1 + 32, 150],
  TIP = [DOT[0] + 21, DOT[1]];
const dot = (fill) =>
  ink(oval(...DOT, 23, 23, 9), {
    closed: true,
    fill,
    stroke: fill === '#4d4b46' ? '#a5a196' : 'var(--line)',
    w: 5,
    seed: 5,
    rough: 1,
  }) +
  `<path d="M${DOT[0]} ${DOT[1] - 8}h17M${DOT[0]} ${DOT[1] + 8}h17" stroke="${fill === '#4d4b46' ? '#a5a196' : '#232322'}" stroke-width="5" stroke-linecap="round"/>`;
const card = (bg, line) =>
  `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="20" fill="${bg}" stroke="${line}" stroke-width="11"/>`;

// Reuse a keyframe rule for layers visible for the same fraction of the loop.
const keyframes = new Map();
function show(start, end, inner, { keep = false, cls = '' } = {}) {
  const percent = R(((end - start) / T) * 1000) / 10;
  if (!keyframes.has(percent)) keyframes.set(percent, 'v' + keyframes.size);
  const classes = ['f', keep && 'keep', cls].filter(Boolean).join(' ');
  const delay = (start - T).toFixed(3);
  return `<g class="${classes}" style="animation-name:${keyframes.get(percent)};animation-delay:${delay}s">${inner}</g>`;
}

function gripPlug(x) {
  const p = Pip.rest();
  p.ox = TIP[0] - x + 32;
  p.oy = TIP[1] - GY;
  p.lh = [p.ox - 8, p.oy + 8];
  p.rh = [p.ox + 14, p.oy + 4];
  p.lb = p.rb = -1;
  p.lx = -1;
  p.grip = true;
  return p;
}

function target(t) {
  let p,
    X = STAND;
  if (t < 1.5) {
    X = lerp(W + 150, STAND, 1 - (1 - seg(t, 0.25, 1.45)) ** 1.7);
    p = Act.tug((W + 150 - X) / 52, -1);
    p.ox = 52;
    p.oy = -60;
    p.or = 8;
    p.k = 40;
  } else if (t < 1.98) {
    p = Act.idle(t);
    p.lh = [16, -60];
    p.rh = [46, -56];
    p.ox = 40;
    p.oy = -60;
    p.open = t > 1.68 && t < 1.8 ? 0.06 : 1;
    p.br = -3;
    p.k = 22;
  } else if (t < HIT - 0.09) {
    const u = seg(t, 1.98, HIT - 0.09);
    p = Pip.rest();
    p.sq = 1 - 0.16 * u;
    p.br = 13;
    p.lx = -1;
    p.ly = -0.5;
    p.ox = 60;
    p.oy = -90;
    p.lh = [46, -84];
    p.rh = [72, -88];
    p.k = 26;
  } else if (t < HIT + 0.8) {
    X = STAND - 30;
    p = gripPlug(X);
    p.br = -15;
    p.hr = -5 + (t > HIT ? Math.sin(t * 70) * 5 : 0);
    p.ly = -0.4;
    p.lf = [-30, 0];
    p.rf = [34, 0];
    p.ex = t > HIT ? 1.28 : 1;
    p.k = 60;
  } else if (t < OFF - 0.55) {
    X = STAND - 30 * (1 - seg(t, HIT + 0.8, HIT + 1.1));
    const c = (t - WORD_START) % WORD_DURATION;
    p = t < 4.6 || t > 10.4 ? Act.wave(t) : c < 0.5 ? Act.cheer(c) : Act.idle(t);
    if (!p.happy) {
      p.lx = -0.9;
      p.ly = 0.35;
      p.hr = -4;
    }
    p.k = 18;
  } else if (t < OFF) {
    X = STAND - 30;
    p = gripPlug(X);
    p.br = lerp(-15, 4, seg(t, OFF - 0.3, OFF));
    p.k = 30;
  } else {
    X = lerp(STAND - 30, W + 150, seg(t, OFF + 0.1, 13.75) ** 1.3);
    p = Act.run((X - STAND) / 48, 1, 12);
    p.ox = -44;
    p.oy = -52;
    p.or = 180;
    p.lh = [-40, -58];
    p.rh = [-14, -50];
    p.k = 34;
  }
  p.x = X;
  p.y += GY;
  return p;
}

// Simulate at 60 fps and keep every fifth frame for the 12 fps SVG.
const pose = { ...Pip.rest(), x: W + 170 };
let antennaVelocity = 0;
let pipOut = '';
for (let i = 0; i < T * 60; i++) {
  const t = i / 60,
    p = target(t),
    k = 1 - Math.exp(-p.k / 60);
  for (const n of Pip.NUM) pose[n] += (p[n] - pose[n]) * k;
  for (const n of Pip.VEC) for (const j of [0, 1]) pose[n][j] += (p[n][j] - pose[n][j]) * k;
  if (p.grip && t > HIT - 0.02) {
    pose.ox = p.ox;
    pose.oy = p.oy;
    pose.or = p.or;
  }
  if (Math.abs(t - OFF) < 0.01) pose.or = 0;
  const vx = (p.x - pose.x) * 60;
  Object.assign(pose, { x: p.x, y: p.y, happy: p.happy, open: p.open });
  const antennaTarget = Math.max(-38, Math.min(38, -vx * 0.045)) - pose.br * 0.8;
  antennaVelocity += ((antennaTarget - pose.ar) * 190 - antennaVelocity * 9) / 60;
  pose.ar += antennaVelocity / 60;
  if (i % (60 / FPS)) continue;
  const f = Pip.frame(pose),
    has = t < HIT + 0.8 || t >= OFF - 0.55,
    pr = (pose.or * Math.PI) / 180,
    plug = has
      ? `<use href="#pl" transform="translate(${R(pose.ox)} ${R(pose.oy)}) rotate(${R(pose.or)}) scale(.8)"/>`
      : '';
  const px = has ? pose.x + pose.ox + Math.cos(pr) * 15 : TIP[0] + 47,
    py = has ? pose.y + pose.oy + Math.sin(pr) * 15 : TIP[1],
    c =
      t < OFF + 0.1
        ? `M${R(px)} ${R(py)}C${R(px + 52)} ${R(py + 6)} ${R(px + 34)} ${GY - 2} ${R(px + 112)} ${GY - 1}Q${R((px + W) / 2 + 40)} ${R(GY + 6 - (t < 1.5 ? 22 * Math.abs(Math.sin(t * 13)) : 0))} ${W + 20} ${GY + 2}`
        : `M${R(px)} ${R(py)}Q${R(px + 26)} ${GY - 6} ${R(px + 90)} ${GY}L${W + 40} ${GY + 2}`;
  const limbs = f.legs + f.armL + f.armR;
  const socket = has ? '' : `<use href="#p2" transform="translate(${TIP[0] + 32} ${TIP[1]}) scale(.8)"/>`;
  const smile = f.smile ? `<path d="${f.smile}" class="s"/>` : '';
  pipOut += show(
    t,
    t + 1 / FPS,
    `<path class="r0" d="${c}"/><path class="r1" d="${c}"/>${socket}` +
      `<g transform="${f.root}"><path class="h" d="${limbs}"/><path class="l" d="${limbs}"/>` +
      `<use href="#bo" transform="${f.body}"/>` +
      `<g transform="${f.head}"><use href="#an" transform="${f.ant}"/><use href="#he"/>` +
      `<g transform="${f.screen}"><use href="#sc"/><path d="${f.eyes}" fill="var(--pip)"/>${smile}</g></g>` +
      `${plug}<path class="n" d="${f.handL}${f.handR}"/></g>`,
    {
      keep: t === 4,
      cls: t > HIT && t < HIT + 0.42 && Math.floor((t - HIT) * 12) % 2 === 0 ? 'zap' : '',
    },
  );
}

// A burst expands from the full stop to reveal the lit card.
let lit = '',
  clips = '';
const pts = star(0, 0, 0.8, 1.12, 17, 9),
  B = 7;
for (let i = 0; i < B; i++) {
  const q = (i + 0.6) / B,
    rad = 26 + (q * q * q * 0.55 + q * 0.45) * 1000,
    d = 'M' + pts.map((a) => R(DOT[0] + a[0] * rad) + ' ' + R(DOT[1] + a[1] * rad)).join('L') + 'Z';
  clips += `<clipPath id="k${i}"><path d="${d}"/></clipPath>`;
  lit += show(
    HIT + 0.06 + i / FPS,
    HIT + 0.06 + (i + 1) / FPS,
    `<g clip-path="url(#k${i})"><use href="#on"/></g><path d="${d}" fill="none" stroke="#c33b2b" stroke-width="13" stroke-linejoin="round" clip-path="url(#card)"/>`,
  );
}
const full = HIT + 0.06 + B / FPS;
lit += show(full, OFF, '<use href="#on"/>', { keep: true });
WORDS.forEach((w, i) => {
  const a = WORD_START + i * WORD_DURATION,
    [s] = letters(w, 48, 262, 74),
    g = (tr) => `<g fill="#c33b2b" transform="${tr}">${s}</g>`,
    last = i === WORDS.length - 1;
  lit +=
    show(a, a + 1 / FPS, g('translate(0 172) scale(1 .35)')) +
    show(a + 1 / FPS, a + 2 / FPS, g('translate(0 -36) scale(1 1.14)')) +
    show(a + 2 / FPS, last ? OFF : a + WORD_DURATION, g(''), { keep: w === 'Robotics' });
});

// With reduced motion only the three .keep layers (lit card, Robotics, waving Pip) are visible.
const css = [
  ':root{--ink:#232322;--line:#232322;--pip:#fffcf3;--red:#c33b2b;--halo:#f4f2eb}',
  '.f{visibility:hidden}.keep{visibility:visible}.b1,.b2{visibility:hidden}',
  '.h,.l,.s,.r0,.r1{fill:none;stroke-linecap:round;stroke-linejoin:round}',
  '.h{stroke:var(--halo);stroke-width:20}.l{stroke:var(--line);stroke-width:9.5}',
  '.s{stroke:var(--pip);stroke-width:7}.n{fill:var(--pip);stroke:var(--line);stroke-width:5.5}',
  '.r0{stroke:#232322;stroke-width:14}.r1{stroke:#c33b2b;stroke-width:7.5}',
  '.zap{--pip:#232322;--line:#fffcf3;--halo:#232322}',
  `@media(prefers-reduced-motion:no-preference){.f{animation-duration:${T}s;`,
  'animation-timing-function:step-end;animation-iteration-count:infinite}}',
  ...Array.from(keyframes, ([percent, name]) =>
    `@keyframes ${name}{0%{visibility:visible}${percent}%,100%{visibility:hidden}}`
  ),
].join('');

const svg = [
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" `,
  `aria-label="Pip the robot plugs in Minato’s name and it lights up: ${WORDS.join(', ')}">`,
  `<style>${css}</style><defs>`,
  `<clipPath id="card"><rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="24"/></clipPath>`,
  clips,
  `<g id="on">${card('#f4f2eb', '#c33b2b')}<g fill="#232322">${solid}</g>${dot('#c33b2b')}</g>`,
  `<g id="bo">${Pip.body}</g><g id="he">${Pip.head}</g>`,
  `<g id="sc">${Pip.screen}</g><g id="an">${Pip.antenna}</g>`,
  `<g id="pl">${Pip.plugHalo}${Pip.plug}</g><g id="p2">${Pip.plug}</g>`,
  '</defs><g clip-path="url(#card)">',
  card('#282826', '#4d4b46'), sketch, dot('#4d4b46'), lit, pipOut,
  '</g></svg>',
].join('');

fs.writeFileSync(path.resolve(__dirname, '../../assets/pip-power.svg'), svg);
