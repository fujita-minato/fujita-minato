// Seeded pen strokes, robot geometry and poses for the profile banner.
const Ink = (() => {
  const rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const noise = (seed) => {
    const r = rng(seed),
      v = Array.from({ length: 64 }, () => r() * 2 - 1);
    return (x) => {
      const i = Math.floor(x),
        f = x - i,
        u = f * f * (3 - 2 * f);
      return v[i & 63] * (1 - u) + v[(i + 1) & 63] * u;
    };
  };
  const R = (v) => Math.round(v * 10) / 10;
  // points are [x, y] on a smooth curve, or [x, y, 1] for a sharp corner
  function sample(pts, closed, step = 9) {
    const n = pts.length,
      out = [],
      at = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p1 = at(i),
        p2 = at(i + 1),
        p0 = p1[2] ? p1 : at(i - 1),
        p3 = p2[2] ? p2 : at(i + 2);
      const k = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
      for (let j = 0; j < k; j++) {
        const t = j / k,
          a = t * t,
          b = a * t,
          c = (m) =>
            0.5 *
            (2 * p1[m] +
              (p2[m] - p0[m]) * t +
              (2 * p0[m] - 5 * p1[m] + 4 * p2[m] - p3[m]) * a +
              (3 * p1[m] - p0[m] - 3 * p2[m] + p3[m]) * b);
        out.push([c(0), c(1), j === 0 && p1[2]]);
      }
    }
    if (!closed) out.push([pts[n - 1][0], pts[n - 1][1], 1]);
    return out;
  }
  function wobble(pts, closed, amp, seed) {
    const s = sample(pts, closed),
      nx = noise(seed),
      ny = noise(seed + 991),
      q = s.map((p, i) => [p[0] + nx(i * 0.45) * amp, p[1] + ny(i * 0.45) * amp, p[2]]);
    if (q.length < 3) return 'M' + q.map((p) => R(p[0]) + ' ' + R(p[1])).join('L');
    const mid = (a, b) => R((a[0] + b[0]) / 2) + ' ' + R((a[1] + b[1]) / 2);
    let d;
    if (closed) {
      d = 'M' + mid(q[q.length - 1], q[0]);
      q.forEach((p, i) => {
        const m = mid(p, q[(i + 1) % q.length]);
        d += p[2] ? 'L' + R(p[0]) + ' ' + R(p[1]) + 'L' + m : 'Q' + R(p[0]) + ' ' + R(p[1]) + ' ' + m;
      });
      return d + 'Z';
    }
    d = 'M' + R(q[0][0]) + ' ' + R(q[0][1]);
    for (let i = 1; i < q.length - 1; i++)
      d += q[i][2]
        ? 'L' + R(q[i][0]) + ' ' + R(q[i][1])
        : 'Q' + R(q[i][0]) + ' ' + R(q[i][1]) + ' ' + mid(q[i], q[i + 1]);
    return d + 'L' + R(q[q.length - 1][0]) + ' ' + R(q[q.length - 1][1]);
  }
  // A fixed pair of strokes per shape keeps the drawing stable between frames.
  function ink(
    pts,
    { closed = false, fill = 'none', stroke, w = 5, seed = 1, rough = 1, twice = true },
  ) {
    const outline = wobble(pts, closed, rough, seed * 17);
    const second = twice ? wobble(pts, closed, rough * 1.9, seed * 17 + 401) : '';
    const paint = fill === 'none' ? '' : `<path d="${outline}" fill="${fill}"/>`;
    const line =
      stroke === 'none'
        ? ''
        : `<path d="${outline}${second}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `<g><g>${paint}${line}</g></g>`;
  }
  const rect = (x, y, w, h) => [
    [x, y, 1],
    [x + w, y, 1],
    [x + w, y + h, 1],
    [x, y + h, 1],
  ];
  const oval = (cx, cy, rx, ry = rx, n = 8, a0 = 0) =>
    Array.from({ length: n }, (_, i) => {
      const a = a0 + (i / n) * Math.PI * 2;
      return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
    });
  const star = (cx, cy, r0, r1, n, seed = 3) => {
    const r = rng(seed);
    return Array.from({ length: n * 2 }, (_, i) => {
      const a = (i / n) * Math.PI,
        q = (i % 2 ? r0 : r1) * (0.86 + r() * 0.28);
      return [cx + Math.cos(a) * q, cy + Math.sin(a) * q, 1];
    });
  };
  return { rng, ink, rect, oval, star, R };
})();

const Pip = (() => {
  const { ink, R } = Ink;
  // origin = between the feet, y up is negative, about 200 units tall
  const HEAD = [
    [-60, -156],
    [0, -163],
    [62, -154],
    [77, -134],
    [74, -80],
    [56, -62],
    [0, -57],
    [-56, -62],
    [-74, -80],
    [-77, -136],
  ];
  const SCREEN = [
    [-46, -137],
    [0, -141],
    [48, -136],
    [57, -125],
    [54, -90],
    [45, -79],
    [0, -76],
    [-45, -79],
    [-54, -90],
    [-57, -125],
  ];
  const BODY = [
    [-27, -66, 1],
    [0, -69],
    [29, -66, 1],
    [36, -26, 1],
    [0, -20],
    [-34, -26, 1],
  ];
  const C = 'var(--pip)',
    K = 'var(--line)';
  const halo = (pts, w) =>
    ink(pts, { closed: true, stroke: 'var(--halo)', w, fill: 'var(--halo)', rough: 0, twice: false });
  const body =
    halo(BODY, 17) +
    ink(BODY, { closed: true, fill: C, stroke: K, w: 7, seed: 3 }) +
    ink(Ink.rect(-9, -50, 19, 13), { closed: true, fill: 'var(--red)', stroke: 'none', seed: 4 });
  const head = halo(HEAD, 19) + ink(HEAD, { closed: true, fill: C, stroke: K, w: 8, seed: 5 });
  const screen = ink(SCREEN, { closed: true, fill: K, stroke: K, w: 2, seed: 6 });
  const antenna =
    `<path d="M0 -156Q-3 -170 1 -182" fill="none" stroke="var(--halo)" stroke-width="18" stroke-linecap="round"/><circle cx="1" cy="-190" r="20" fill="var(--halo)"/>` +
    ink(
      [
        [0, -156],
        [-3, -170],
        [1, -182],
      ],
      { stroke: K, w: 8, seed: 7, rough: 0.5 },
    ) +
    ink(Ink.oval(1, -190, 14), {
      closed: true,
      fill: 'var(--red)',
      stroke: K,
      w: 5,
      seed: 8,
      rough: 0.7,
    });
  // The plug points left and its origin is the grip.
  const plugHalo = `<path d="M-40 0H16" stroke="var(--halo)" stroke-width="40" stroke-linecap="round"/>`;
  const plug =
    ink(
      [
        [-22, -9],
        [-44, -9],
      ],
      { stroke: K, w: 6, seed: 11, rough: 0.4 },
    ) +
    ink(
      [
        [-22, 9],
        [-44, 9],
      ],
      { stroke: K, w: 6, seed: 12, rough: 0.4 },
    ) +
    ink(
      [
        [-24, -18, 1],
        [2, -17],
        [18, -7],
        [18, 7],
        [2, 17],
        [-24, 18, 1],
      ],
      { closed: true, fill: 'var(--red)', stroke: K, w: 6, seed: 13, rough: 0.7 },
    );

  const rest = () => ({
    x: 0,
    y: 0,
    s: 1,
    rot: 0,
    sq: 1,
    by: 0,
    br: 0,
    hr: 0,
    hx: 0,
    hy: 0,
    ar: 0,
    lx: 0,
    ly: 0,
    open: 1,
    ex: 1,
    lh: [-46, -28],
    rh: [46, -28],
    lf: [-16, 0],
    rf: [16, 0],
    ld: -1,
    rd: 1,
    happy: 0,
    lb: 1,
    rb: 1,
    ox: 0,
    oy: 0,
    or: 0,
  });
  // Only these pose values ease toward their targets. The antenna has its own spring.
  const NUM = ['sq', 'by', 'br', 'hr', 'hy', 'lx', 'ly', 'ex', 'ld', 'rd', 'lb', 'rb', 'ox', 'oy', 'or'];
  const VEC = ['lh', 'rh', 'lf', 'rf'];
  // limbs are rubber hoses: a curve from joint to hand that bows when there is slack
  const hose = (a, b, L, side) => {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      q = Math.hypot(dx, dy) || 1,
      LL = Math.max(L, q * 1.12),
      sag = Math.sqrt(Math.max(0, LL * LL - q * q)) * 0.75 * side;
    return `M${R(a[0])} ${R(a[1])}Q${R((a[0] + b[0]) / 2 - (dy / q) * sag)} ${R((a[1] + b[1]) / 2 + (dx / q) * sag)} ${R(b[0])} ${R(b[1])}`;
  };
  const blob = (p, r) =>
    `M${R(p[0] - r)} ${R(p[1])}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  function frame(p) {
    const cb = Math.cos((p.br * Math.PI) / 180),
      sb = Math.sin((p.br * Math.PI) / 180),
      J = (x, y) => [x * cb - (y + 28) * sb, x * sb + (y + 28) * cb - 28 + p.by];
    p = { ...p, by: p.by - 12 };
    const legL =
        hose(J(-14, -26), [p.lf[0], p.lf[1] - 5], 34, p.ld < 0 ? 1 : -1) +
        `L${R(p.lf[0] + 13 * p.ld)} ${R(p.lf[1] - 5)}`,
      legR =
        hose(J(15, -26), [p.rf[0], p.rf[1] - 5], 34, p.rd < 0 ? 1 : -1) +
        `L${R(p.rf[0] + 13 * p.rd)} ${R(p.rf[1] - 5)}`;
    const armL = hose(J(-28, -54), p.lh, 58, p.lb),
      armR = hose(J(29, -54), p.rh, 58, -p.rb);
    const rx = 9.5 * p.ex,
      ry = Math.max(1.6, 13.5 * p.open * p.ex),
      ex = p.lx * 13,
      ey = -108 + p.ly * 9,
      E = (c) =>
        `M${R(c - rx)} ${R(ey)}a${R(rx)} ${R(ry)} 0 1 0 ${R(2 * rx)} 0a${R(rx)} ${R(ry)} 0 1 0 ${R(-2 * rx)} 0Z`,
      H = (c) => `M${R(c - 12)} ${R(ey + 5)}Q${R(c)} ${R(ey - 15)} ${R(c + 12)} ${R(ey + 5)}`;
    return {
      root: `translate(${R(p.x)} ${R(p.y)}) rotate(${R(p.rot)}) scale(${(p.s * (2 - p.sq)).toFixed(3)} ${(p.s * p.sq).toFixed(3)})`,
      body: `translate(0 ${R(p.by)}) rotate(${R(p.br)} 0 -28)`,
      head: `translate(${R(p.hx + sb * 34)} ${R(p.hy + p.by + (1 - cb) * 34)}) rotate(${R(p.br * 0.5 + p.hr)} 0 -60)`,
      ant: `rotate(${R(p.ar)} 0 -156)`,
      screen: `translate(${R(p.lx * 6)} ${R(p.ly * 3)})`,
      legs: legL + legR,
      armL,
      armR,
      handL: blob(p.lh, 11),
      handR: blob(p.rh, 11),
      eyes: p.happy ? '' : E(-22 + ex) + E(23 + ex),
      smile: p.happy ? H(-22 + ex) + H(23 + ex) : '',
    };
  }
  return { rest, NUM, VEC, frame, body, head, screen, antenna, plug, plugHalo };
})();

// t is time in seconds and u counts strides.
const Act = {
  run(u, dir = 1, lean = 10) {
    const a = u * Math.PI,
      p = Pip.rest(),
      f = (q) => [Math.sin(q) * 25 * dir, -Math.max(0, Math.cos(q)) * 20];
    p.lf = f(a);
    p.rf = f(a + Math.PI);
    p.lf[0] -= 6;
    p.rf[0] += 6;
    p.ld = p.rd = dir;
    p.by = -Math.abs(Math.sin(a)) * 7;
    p.br = lean * dir;
    p.hr = Math.sin(a * 2) * 3;
    p.lx = dir * 0.9;
    const s = Math.sin(a);
    p.lh = [-34 - s * 22 * dir, -40 - Math.abs(s) * 12];
    p.rh = [36 + s * 22 * dir, -40 - Math.abs(s) * 12];
    return p;
  },
  tug(u, dir = -1) {
    const p = Act.run(u, dir, 16);
    p.lh = [22, -62];
    p.rh = [40, -54];
    p.hr = dir * 4;
    p.open = 0.8;
    return p;
  },
  idle(t) {
    const p = Pip.rest(),
      b = Math.sin(t * 2.6);
    p.sq = 1 + b * 0.012;
    p.hy = -b * 1.6;
    p.lh = [-46, -26 - b * 2];
    p.rh = [46, -26 - b * 2];
    return p;
  },
  wave(t) {
    const p = Act.idle(t),
      w = Math.sin(t * 13);
    p.rh = [106 + w * 11, -112 - Math.abs(w) * 5];
    p.rb = -1;
    p.hr = 5 + w * 1.5;
    p.br = 3;
    p.happy = 1;
    return p;
  },
  cheer(t) {
    const p = Pip.rest(),
      j = Math.abs(Math.sin(t * 7));
    p.y = -j * 26;
    p.sq = 0.94 + j * 0.1;
    p.lh = [-106, -118 - j * 14];
    p.rh = [106, -118 - j * 14];
    p.lb = -1;
    p.rb = -1;
    p.lf = [-16 - j * 6, j * 4];
    p.rf = [16 + j * 6, j * 4];
    p.happy = 1;
    return p;
  },
};

module.exports = { Ink, Pip, Act };
