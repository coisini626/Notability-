/* 猫狗的 3D 造型：每个宠物由几十个圆锥体融合而成，用光线步进渲染成图片 */
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const BREEDS = {
  orange:  { cat: 1, a: '#f29a45', b: '#fff0da', pat: 1, pc: '#c9651d', iris: '#c98a1e', acc: '#e23b3b' },
  bengal:  { cat: 1, a: '#e2a557', b: '#fbe9cc', pat: 2, pc: '#5a3014', pc2: '#b8742e', iris: '#6fae3c', acc: '#3a9a4b', slim: 1 },
  ragdoll: { cat: 1, a: '#fbf4ee', b: '#ffffff', pat: 6, pc: '#e2cdbd', ear: '#c9ab98', tail: '#d9c0b0', iris: '#3f8fe0', acc: '#f29bb5', fluff: 1.35 },
  british: { cat: 1, a: '#8c9bb0', b: '#a7b4c6', iris: '#e08a1e', acc: '#4a7fd6', fluff: 1.1 },
  siamese: { cat: 1, a: '#f1e2cc', b: '#fbf3e6', pat: 6, pc: '#5a4034', ear: '#4e372d', tail: '#5a4034', paw: '#5f463a', iris: '#4aa3ea', acc: '#8a5bd6', slim: 1 },
  tuxedo:  { cat: 1, a: '#3a3d47', b: '#ffffff', pat: 5, pc: '#ffffff', mz: 0, paw: '#ffffff', iris: '#c9bb2e', acc: '#e23b3b' },
  shepherd:{ a: '#d99a5a', b: '#e9bd86', pat: 4, pc: '#35302f', ear: '#4a3c36', tail: '#4a3f3a', iris: '#7a4a22', acc: '#d8332f', babyFlop: 1, ml: 1.08 },
  husky:   { a: '#f7f8fb', b: '#ffffff', pat: 3, pc: '#4d5363', ear: '#4d5363', tail: '#4d5363', tail2: '#ffffff', iris: '#3f9be6', acc: '#d8332f', curl: 1, fluff: 1.2 },
  samoyed: { a: '#fdfbf7', b: '#ffffff', iris: '#4a2f22', acc: '#3b8fd8', curl: 1, fluff: 1.7 },
  corgi:   { a: '#ee9a4c', b: '#ffffff', pat: 5, pc: '#ffffff', mz: 0, paw: '#ffffff', iris: '#5a3520', acc: '#2f9e6b', short: 1, bigEar: 1, stub: 1 },
  golden:  { a: '#e8b468', b: '#f6d9a2', pat: 7, pc: '#fae7c2', iris: '#5a3520', ear: '#cf9145', acc: '#3b8fd8', flop: 1, fluff: 1.35, ml: 1.05 },
  shiba:   { a: '#e58a3c', b: '#fff4e2', pat: 5, pc: '#fff4e2', mz: 1, paw: '#fff0dc', tail2: '#fff0dc', iris: '#5a3520', acc: '#f0b429', curl: 1 }
};
const V = { add: (a, b) => a.map((x, i) => x + b[i]), sub: (a, b) => a.map((x, i) => x - b[i]), mul: (a, s) => a.map(x => x * s), len: a => Math.hypot(...a) };
const norm = a => V.mul(a, 1 / (V.len(a) || 1));
const rot = (yaw, pitch = 0, roll = 0) => {   // 返回列向量 [右, 上, 前]
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const f = v => { let [x, y, z] = v;[x, y] = [x * cr - y * sr, x * sr + y * cr];[y, z] = [y * cp + z * sp, -y * sp + z * cp];return [x * cy - z * sy, y, x * sy + z * cy] };
  return [f([1, 0, 0]), f([0, 1, 0]), f([0, 0, 1])];
};
const app = (m, v) => [0, 1, 2].map(i => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]);
const D2R = Math.PI / 180;

/* 动作：每级一段循环，t 从 0 到 1。head=[左右转, 点头, 歪头] 的幅度（度），tail 摇尾巴，ear 抖耳朵，lift 身体起伏 */
const MOVES = {
  sleep: { head: [0, 1.5, 0], tail: .05, ear: .03, breath: .035 }, lie: { head: [9, 2, 5], tail: .09, ear: .06, breath: .015 },
  sit: { head: [6, 2, 9], tail: .16, ear: .05, breath: .015 }, stand: { head: [4, 2, 3], tail: .15, ear: .05, lift: .012 },
  stretch: { head: [2, 6, 3], tail: .15, ear: .04 }, play: { head: [6, 5, 4], tail: .2, ear: .07, lift: .012 },
  run: { head: [2, 5, 2], tail: .12, ear: .14, lift: .045 }, leap: { head: [3, 4, 3], tail: .14, ear: .12, lift: .05 },
  proud: { head: [7, 2, 2], tail: .15, ear: .03, breath: .02 }, throne: { head: [8, 2, 6], tail: .16, ear: .04, breath: .015 }
};
/* 12 个级别：姿势、身材、配饰 */
const LEVELS = [
  { pose: 'sleep', head: .262, s: .72, yaw: 62, hy: 38, hp: -6, hr: 6, shut: 1, flop: 1, min: .52 },
  { pose: 'lie', head: .285, s: .75, yaw: 58, hy: 24, hp: 6, hr: -7, flop: 1, min: .52 },
  { pose: 'sit', head: .3, s: .78, yaw: 34, hy: 12, hp: 4, hr: 5, flop: 1, acc: 'bell', min: .56 },
  { pose: 'stand', head: .295, s: .84, yaw: 52, hy: 22, hp: 0, hr: -5, acc: 'bell', min: .6 },
  { pose: 'stretch', head: .285, s: .9, yaw: 64, hy: 40, hp: 10, hr: 0, shut: 1, open: 1.3, acc: 'bow', min: .64 },
  { pose: 'play', head: .288, s: .93, yaw: 50, hy: 24, hp: -4, hr: 8, open: .6, acc: 'bow', min: .62 },
  { pose: 'run', head: .28, s: 1, yaw: 60, hy: 32, hp: 4, hr: -4, open: .8, acc: 'scarf', min: .66 },
  { pose: 'leap', head: .28, s: 1.04, yaw: 56, hy: 26, hp: 6, hr: 5, open: .9, acc: 'scarf', min: .68 },
  { pose: 'proud', head: .285, s: 1.08, yaw: 48, hy: 20, hp: 5, hr: 0, acc: 'medal', min: .68 },
  { pose: 'proud', head: .285, s: 1.1, yaw: 62, hy: 28, hp: 8, hr: -3, acc: 'medal', cape: 1, min: .68 },
  { pose: 'throne', head: .285, s: 1.12, yaw: 30, hy: 10, hp: 3, hr: 0, acc: 'medal', crown: 1, open: .5, min: .7 },
  { pose: 'leap', head: .285, s: 1.12, yaw: 48, hy: 20, hp: 6, hr: 4, open: .8, acc: 'medal', crown: 1, wings: 1, min: .72 }
];
function build(id, lv, t = 0, blink = false) {
  const z = BREEDS[id], L = { ...LEVELS[lv - 1] }, m = MOVES[L.pose], th = t * Math.PI * 2, sn = Math.sin(th), cs = Math.cos(th), sn2 = Math.sin(th * 2);
  if (blink) L.shut = 1;
  if (L.pose == 'stretch') L.open = .75 + .6 * cs; else if (L.open) L.open *= 1 + .3 * sn2;
  const P = [], BR = rot(L.yaw * D2R), HR = rot((L.hy + m.head[0] * sn) * D2R, (L.hp + m.head[1] * sn2) * D2R, (L.hr + m.head[2] * Math.sin(th + .6)) * D2R), lift0 = (m.lift || 0) * (L.pose == 'stand' || L.pose == 'play' ? sn2 : sn);
  const age = (lv - 1) / 11, S = L.s, fat = (z.fluff > 1.2 ? 1.12 : z.slim ? .92 : 1) * (1.08 - age * .06), lg = z.short ? .62 : 1;
  const a = hex(z.a), b = hex(z.b), paw = z.paw ? hex(z.paw) : null, tc = hex(z.tail || z.a), tc2 = hex(z.tail2 || z.tail || z.a), ec = hex(z.ear || z.a), acc = hex(z.acc);
  const raw = (A, B, r1, r2, o = {}) => P.push({ A, B, r1, r2, g: o.g ?? 0, k: o.k ?? .12, c: o.c || a, c2: o.c2 || o.c || a, n: o.n || [0, 0, 1], f: o.f ?? 1, t: o.t || 0 });
  const W = v => app(BR, V.mul([v[0], v[1] + lift0, v[2]], S));
  const bp = (A, B, r1, r2, o = {}) => raw(W(A), W(B), r1 * S, r2 * S, { ...o, k: (o.k ?? .12) * (o.k === 0 ? 0 : S), n: o.n && app(BR, o.n) });
  const chain = (pts, rs, o, c1 = o.c, c2 = o.c2 || o.c) => { const m = pts.length - 1, mix = t => c1.map((x, i) => x + (c2[i] - x) * t); for (let i = 0; i < m; i++) bp(pts[i], pts[i + 1], rs[i], rs[i + 1], { ...o, c: mix(i / m), c2: mix((i + 1) / m) }) };
  const leg = (pts, rs, pawDir = [0, 0, 1]) => {
    chain(pts, rs, { g: 2, k: .07 }, a, paw || (z.pat == 3 ? b : a));
    const e = pts.at(-1), t = V.add(e, V.mul(pawDir, .055)); bp(V.add(e, V.mul(pawDir, -.01)), t, rs.at(-1) * 1.08, rs.at(-1) * 1.12, { g: 2, k: .04, c: paw || (z.pat == 3 ? b : z.cat || z.pat == 7 ? a : b) });
  };
  const two = f => { f(1); f(-1) };
  let H, neck, tail, chestF;
  const bre = 1 + (m.breath || 0) * sn, cr = .235 * fat * bre, hr = .225 * fat * bre;
  const tw = (z.cat ? .055 : .075) * (z.fluff > 1.1 ? 1.5 : 1);
  const curl = (x, y, zz) => [[x, y, zz], [x, y + .16, zz - .13], [x, y + .33, zz - .08], [x, y + .36, zz + .08], [x + .03, y + .24, zz + .14]];
  if (L.pose == 'sleep' || L.pose == 'lie') {
    bp([0, .23, .16], [.02, .22, -.2], cr * 1.02, hr * 1.12); bp([0, .2, .3], [0, .2, .1], cr * .8, cr * .8, { c: b, k: .05 });
    two(s => { bp([s * .15, .16, .3], [s * .13, .07, .58], .1, .07, { g: 2, k: .07, c2: paw || b }); bp([s * .13, .07, .56], [s * .13, .07, .62], .078, .078, { g: 2, k: .04, c: paw || (z.cat ? a : b) }); bp([s * .2, .17, -.18], [s * .24, .12, -.05], .16, .1, { g: 2 }); bp([s * .25, .07, -.02], [s * .25, .07, .1], .07, .07, { g: 2, k: .05, c: paw || a }) });
    tail = z.stub ? [[0, .25, -.42], [0, .29, -.47]] : [[0, .2, -.38], [-.18, .1, -.5], [-.36, .08, -.36], [-.42, .08, -.14]]; H = L.pose == 'lie' ? [0, .56, .4] : [0, .345, .5]; neck = [0, .27, .24];
  } else if (L.pose == 'sit' || L.pose == 'throne') {
    const u = L.pose == 'sit' ? 0 : .12 * lg;
    bp([0, .24, -.14], [0, .48 + u, .06], hr * 1.18, cr * .92); bp([0, .3, .05], [0, .5 + u, .13], cr * .75, cr * .78, { c: b, k: .05 });
    two(s => { leg([[s * .12, .42 + u, .1], [s * .125, .22, .17], [s * .125, .075, .18]], [.1, .078, .07]); bp([s * .19, .19, -.13], [s * .22, .13, .03], .165, .1, { g: 2 }); bp([s * .23, .07, .08], [s * .24, .065, .18], .07, .076, { g: 2, k: .05, c: paw || (z.cat ? a : b) }) });
    tail = z.stub ? [[0, .2, -.42], [0, .25, -.47]] : z.curl ? curl(0, .24, -.36) : [[0, .14, -.36], [-.2, .09, -.5], [-.4, .1, -.42], [-.5, .2, -.32]]; H = [0, .9 + u, .16]; neck = [0, .56 + u, .08]; chestF = [0, .46 + u, .3];
  } else if (L.pose == 'stand' || L.pose == 'play' || L.pose == 'proud') {
    const y = L.pose == 'proud' ? .6 : .54, h = y * lg + (lg < 1 ? .1 : 0), up = L.pose == 'proud' ? .03 : 0;
    bp([0, h + up, .24], [0, h, -.24], cr, hr * .98); bp([0, h + .02, .33], [0, h - .05, .1], cr * .74, cr * .8, { c: b, k: .05 });
    const walk = L.pose == 'stand', step = p => [Math.cos(p) * .11, Math.max(0, Math.sin(p)) * .11];   // 对角的两条腿一起迈
    two(s => { const w = .13;
      if (L.pose == 'play' && s > 0) { const u = .055 * (1 + sn2); leg([[w, h - .06, .27], [w, h * .62 + u * .5, .44], [w, .36 + u, .55]], [.105, .078, .07], [0, -.4, .8]) }
      else if (walk) { const [fz, fy] = step(th + (s > 0 ? 0 : Math.PI)); leg([[s * w, h - .06, .26], [s * w, h * .47 + fy * .7, .28 + fz * .5 + fy * .5], [s * w, .075 + fy, .29 + fz]], [.11, .08, .072]) }
      else leg([[s * w, h - .06, .26], [s * w, h * .45, .27], [s * w, .075, .28]], [.11, .08, .072]);
      const [bz, by] = walk ? step(th + (s > 0 ? Math.PI : 0)) : [s * .03, 0];
      leg([[s * w, h - .05, -.24], [s * w * 1.05, h * .5 + by * .6, -.22 + bz * .6], [s * w * 1.05, h * .27 + by, -.35 + bz * .9], [s * w * 1.05, .075 + by, -.3 + bz]], [.16, .095, .066, .07]) });
    tail = z.stub ? [[0, h + .1, -.42], [0, h + .16, -.47]] : z.curl ? curl(0, h + .06, -.4) : z.cat ? [[0, h + .08, -.42], [0, h + .2, -.6], [0, h + .42, -.62], [0, h + .58, -.5]] : [[0, h + .08, -.42], [0, h + .1, -.6], [0, h + .22, -.76], [0, h + .38, -.8]];
    if (L.pose == 'play') {   // 猫玩毛线球，狗玩网球
      const c = hex(z.cat ? '#ef7fa0' : '#c9e04a'), o = [.13 + .02 * sn, .165 - lift0, .62], roll = v => { const q = .5 * sn, c = Math.cos(q), d = Math.sin(q); return [v[0] * c - v[1] * d, v[0] * d + v[1] * c, v[2]] }; bp(o, [o[0], o[1] + .001, o[2]], .16, .16, { g: 11, k: 0, c });
      for (const n of z.cat ? [[1, .4, .2], [-.3, 1, .4], [.4, -.3, 1], [.7, .7, -.5]] : [[1, .5, .25]]) raw(W(o), [1, 0, 0], .157 * S, .013 * S, { g: 11, k: 0, c: hex(z.cat ? '#c94f76' : '#ffffff'), n: norm(app(BR, roll(n))), t: 1 });
    }
    if (L.cape) {
      const c = hex('#dc3340'), c2 = hex('#b01f3c'), cut = (A, B, r1, r2, n, off, c, c2, k) => { const nn = app(BR, norm(n)); raw(W(A), W(B), r1 * S, r2 * S, { g: 11, k, c, c2, n: nn, f: off * S, t: 2 }) };
      cut([0, h + up + .01, .2], [0, h + .01, -.24], cr * 1.13, hr * 1.2, [0, 1, 0], -.03, c, c, 0);
      cut([0, h + .01, -.24], [.05 * cs, h + .1 + .05 * sn, -.62], hr * 1.2, hr * (1.42 + .06 * cs), [.12 * cs, 1, .12 + .12 * sn], -.03, c, c2, .02);
    }
    H = [0, h + .46 + up, .44]; neck = [0, h + .13, .32]; chestF = [0, h + .02, .5];
  } else if (L.pose == 'stretch') {
    const h = .56 * lg + (lg < 1 ? .1 : 0);
    bp([0, .27, .26], [.035 * sn, h, -.26], cr * .95, hr); bp([0, .25, .32], [0, .3, .1], cr * .7, cr * .7, { c: b, k: .05 });
    two(s => { leg([[s * .14, .2, .3], [s * .15, .1, .5], [s * .15, .075, .68]], [.105, .08, .07]); leg([[s * .13, h - .05, -.27], [s * .14, h * .52, -.23], [s * .14, h * .28, -.36], [s * .14, .075, -.31]], [.16, .095, .066, .07]) });
    tail = z.stub ? [[0, h + .12, -.42], [0, h + .18, -.46]] : z.curl ? curl(0, h + .08, -.42) : [[0, h + .1, -.42], [0, h + .28, -.56], [0, h + .5, -.52], [0, h + .64, -.36]]; H = [0, .58, .5]; neck = [0, .37, .36]; chestF = [0, .2, .5];
  } else {
    const lp = L.pose == 'leap', y = lp ? .66 : .56, y2 = lp ? .5 : .54;
    bp([0, y, .26], [0, y2, -.26], cr, hr * .95); bp([0, y - .02, .34], [0, y - .06, .12], cr * .74, cr * .78, { c: b, k: .05 });
    const k = lg < 1 ? .72 : 1;
    const mix = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
    if (lp) two(s => { const p = .5 + .5 * Math.sin(th + s * .7), q = .06 * k * p;
      leg([[s * .13, y - .08, .3], [s * .13, y - .08 - .02 * k + q * .5, .3 + .2 * k], [s * .13, y - .08 - .17 * k + s * .05 + q, .3 + .22 * k + q]], [.105, .08, .07], [0, -.5, .8]);
      leg([[s * .13, y2 - .05, -.27], [s * .14, y2 - .2 * k, -.3 - .12 * k], [s * .14, y2 - .25 * k + q * 1.3, -.3 - .36 * k + s * .05]], [.155, .09, .068], [0, -.6, -.5]) });
    else two(s => { const p = th + (s > 0 ? 0 : -.6), u = .5 - .5 * Math.cos(p), up = .09 * k * Math.max(0, -Math.sin(p)), dn = .06 * k * Math.max(0, Math.sin(p));   // 伸展 → 收拢
      const f = mix([-.16, .16, -.28, .36], [-.25, .06, -.37, -.1], u), b = mix([-.2, -.1, -.3, -.36], [-.2, .12, -.37, .16], u);
      leg([[s * .13, y - .08, .3], [s * .13, y + f[0] * k + up, .3 + f[1] * k], [s * .13, y + f[2] * k + up * 1.4 - dn, .3 + f[3] * k]], [.105, .08, .07], mix([0, -.3, 1], [0, -.8, .1], u));
      leg([[s * .13, y2 - .05, -.27], [s * .14, y2 + b[0] * k, -.27 + b[1] * k], [s * .14, y2 + b[2] * k + dn, -.27 + b[3] * k]], [.155, .09, .068], mix([0, -.8, -.3], [0, -.5, .8], u)) });
    if (L.wings) two(s => { const w = hex('#fffaf0'), g = hex('#ffc636'); [[.26, .6, -.3, .1], [.4, .5, -.44, .105], [.48, .34, -.52, .1], [.48, .16, -.54, .09]].forEach(([x0, u0, b, r], i) => { const q = .42 * Math.sin(th - i * .22) + .1, x = x0 * Math.cos(q) + u0 * Math.sin(q), u = u0 * Math.cos(q) - x0 * Math.sin(q); bp([s * .16, y + .1 - i * .025, -.02 - i * .03], [s * (.16 + x), y + .1 + u, -.02 + b], .075, r, { g: 11, k: .02, c: g, c2: w, n: norm([s * -.8, .2, -.5]), f: .5 }) }) });
    tail = z.stub ? [[0, y2 + .1, -.43], [0, y2 + .16, -.48]] : z.curl ? curl(0, y2 + .06, -.42) : [[0, y2 + .08, -.42], [0, y2 + .16, -.62], [0, y2 + .32, -.78], [0, y2 + .5, -.8]];
    H = [0, y + .4, .5]; neck = [0, y + .11, .36]; chestF = [0, y - .02, .52];
  }
  // 尾巴一节一节甩，越靠尖摆得越开
  tail = tail.map((p, i) => { const u = i / (tail.length - 1), w = m.tail * u * (z.stub ? .5 : 1) * Math.sin((z.cat ? th : th * (L.pose == 'sleep' || L.pose == 'lie' ? 1 : 2)) - u * (z.cat ? 1.6 : .7)); return [p[0] + w, p[1] + (z.cat ? Math.abs(w) * -.15 : 0), p[2]] });
  H = [H[0] + (L.pose == 'sit' ? .02 * sn : 0), H[1] + (L.pose == 'sleep' ? .012 * sn : L.pose == 'stretch' ? .03 * cs : .008 * sn2), H[2]];
  const Hw = W(H), R = L.head * (z.fluff > 1.3 ? 1.04 : 1);
  if (L.pose != 'sleep') raw(W(neck), V.add(Hw, app(HR, [0, -.1, -.1])), .16 * S * fat, R * .5, { k: .1, c: a, c2: a, g: 0 });
  chain(tail, tail.map((_, i) => tw * (z.curl ? 1.25 : 1) * (i == tail.length - 1 ? .85 : 1)), { g: 3, k: .06 }, tc, tc2);
  // 头（以头半径为单位）
  const Q = v => V.add(Hw, app(HR, V.mul(v, R)));
  const hd = (A, B, r1, r2, o = {}) => raw(Q(A), Q(B), r1 * R, r2 * R, { g: 1, ...o, k: (o.k ?? .25) * R, n: o.n && norm(app(HR, o.n)) });
  hd([0, .06, 0], [0, .0, .06], .98, .98, { k: .1 });
  two(s => z.cat ? hd([s * .4, -.24, .3], [s * .34, -.26, .4], .54, .48) : hd([s * .42, -.2, .16], [s * .36, -.22, .26], .52, .46));
  const flop = z.flop || (z.babyFlop && L.flop), be = z.bigEar ? 1.25 : 1;
  two(s => {
    const e = m.ear * Math.sin(th * (m.ear > .1 ? 1 : 2) + s * .9);
    if (flop) hd([s * .72, .66, .02], [s * (1.2 + Math.abs(e) * 1.6), -.2 + e * 2.2, .16 - e], .2, .34, { g: 4, k: .05, c: ec, n: [1, .5, -.15], f: .4 });
    else if (z.cat) { hd([s * .52, .6, .0], [s * .74 + e, 1.2, -Math.abs(e)], .33, .06, { g: 4, k: .1, c: ec, n: [0, .1, 1], f: .4 }); hd([s * .54, .66, .13], [s * .72 + e * .85, 1.06, .1 - Math.abs(e)], .2, .03, { g: 5, k: .02, c: hex(z.pat == 6 && id == 'siamese' ? '#a87f78' : '#f7b6ae'), n: [0, .1, 1], f: .3 }) }
    else { hd([s * .5, .66, -.02], [s * .66 + e, .72 + .62 * be, -.02 - Math.abs(e)], .3 * be, .07, { g: 4, k: .1, c: ec, n: [0, .1, 1], f: .42 }); hd([s * .52, .74, .12], [s * .64 + e * .85, .66 + .5 * be, .09 - Math.abs(e)], .18 * be, .04, { g: 5, k: .02, c: hex(z.pat == 3 ? '#e9dcdc' : '#f5bfb2'), n: [0, .1, 1], f: .3 }) }
  });
  const op = L.open || 0, baby = 1 - age, ml = z.ml || 1, nz = hex(z.cat ? (id == 'siamese' ? '#4a332c' : id == 'british' ? '#6a6f80' : '#ee8a90') : '#2a2426');
  const mc = z.pat == 4 ? a : z.cat && id == 'british' ? b : id == 'siamese' ? hex(z.pc) : z.pat == 7 ? hex(z.pc) : b;
  let eyeP, eyeR, nose;
  if (z.cat) {
    two(s => hd([s * .12, -.31, .78], [s * .15, -.32, .8], .2, .2, { g: 6, k: .1, c: mc })); hd([0, -.48 - op * .1, .62], [0, -.5 - op * .16, .7], .2, .17, { g: 6, k: .08, c: mc });
    nose = [0, -.15, .985]; hd(V.add(nose, [-.035, .01, 0]), V.add(nose, [.035, .01, 0]), .06, .06, { g: 9, k: 0, c: nz }); hd(V.add(nose, [0, -.05, -.01]), V.add(nose, [0, -.02, 0]), .035, .05, { g: 9, k: 0, c: nz });
    eyeP = [.4, .06, .74]; eyeR = .262 + baby * .015;
    if (op) { const o = op * .8; hd([-.03, -.43, .92], [.03, -.43, .92], .115, .115, { g: 11, k: 0, c: hex('#6b1f2a') }); hd([0, -.43, .92], [0, -.43 - o * .13, .88], .13, .1, { g: 11, k: 0, c: hex('#6b1f2a') }); hd([0, -.49 - o * .12, .945], [0, -.49 - o * .13, .96], .085, .08, { g: 11, k: 0, c: hex('#f58a94') }) }
  } else {
    const tip = (1.0 + age * .24) * ml; hd([0, -.2, .55], [0, -.24, tip], .42, .27, { g: 6, k: .14, c: mc }); hd([0, -.42 - op * .08, .5], [0, -.46 - op * .3, tip - .14], .25, .17, { g: 6, k: .05, c: mc });
    nose = [0, -.11, tip + .22]; hd(V.add(nose, [-.06, .01, 0]), V.add(nose, [.06, .01, 0]), .1, .1, { g: 9, k: 0, c: nz }); hd(V.add(nose, [0, -.07, -.02]), V.add(nose, [0, 0, 0]), .06, .08, { g: 9, k: 0, c: nz });
    eyeP = [.4, .14, .78]; eyeR = .222 + baby * .025;
    if (op) { hd([0, -.42, tip + .02], [0, -.42 - op * .22, tip - .06], .17, .15 + op * .03, { g: 11, k: 0, c: hex('#5e1a24') }); hd([0, -.46 - op * .2, tip], [0, -.5 - op * .26, tip + .14], .11, .105, { g: 11, k: 0, c: hex('#f58a94') }) }
  }
  if (!L.shut) two(s => hd([s * eyeP[0], eyeP[1], eyeP[2]], [s * eyeP[0], eyeP[1], eyeP[2]], eyeR, eyeR, { g: 8, k: 0, c: [0, 0, 0] }));
  // 配饰
  if (L.acc) {
    const nw = W(neck), ax = norm(V.sub(Hw, nw)), mid = V.add(nw, V.mul(ax, .07 * S)), RR = (L.acc == 'medal' ? L.crown ? .205 : .19 : .2) * S * fat * (z.fluff > 1.1 ? 1.07 : 1);
    raw(V.add(mid, V.mul(ax, 0)), [L.acc == 'scarf' ? .55 : .75, 0, 0], RR, L.acc == 'scarf' ? .042 * S : .03 * S, { g: L.acc == 'scarf' ? 11 : 9, k: 0, c: L.acc == 'medal' ? hex('#c8322f') : acc, n: ax, t: 1 });
    const f0 = app(BR, [0, 0, 1]), fr = norm(V.add(V.sub(f0, V.mul(ax, f0.reduce((s, x, i) => s + x * ax[i], 0))), V.mul(app(HR, [0, 0, 1]), .35))), side = norm([fr[1] * ax[2] - fr[2] * ax[1], fr[2] * ax[0] - fr[0] * ax[2], fr[0] * ax[1] - fr[1] * ax[0]]);
    const at = (r, u, s = 0) => V.add(V.add(V.add(mid, V.mul(fr, RR + r * S)), V.mul(ax, u * S)), V.mul(side, s * S));
    const gold = hex('#f7b92a');
    if (L.acc == 'bell') raw(at(.045, -.05), at(.045, -.051), .055 * S, .055 * S, { g: 10, k: 0, c: gold });
    if (L.acc == 'bow') { for (const s of [1, -1]) raw(at(.05, -.02, s * .03), at(.06, -.015, s * .125), .028 * S, .075 * S, { g: 11, k: 0, c: acc, n: fr, f: .5 }); raw(at(.075, -.02), at(.075, -.021), .036 * S, .036 * S, { g: 11, k: 0, c: V.mul(acc, .82) }) }
    if (L.acc == 'scarf') { raw(at(.03, -.05), at(.06, -.21), .125 * S, .03 * S, { g: 11, k: 0, c: acc, n: fr, f: .3 }); raw(V.sub(at(0, .02), V.mul(fr, 2.05 * RR)), V.add(V.sub(at(0, .1), V.mul(fr, 2.7 * RR)), [.05 * sn * S, (.03 + .07 * cs) * S, 0]), .035 * S, .06 * S, { g: 11, k: 0, c: acc, n: side, f: .4 }) }
    if (L.acc == 'medal') { raw(at(.055, -.1), at(.056, -.1), .085 * S, .085 * S, { g: 10, k: 0, c: gold, n: fr, f: .35 }); raw(at(.085, -.1), at(.086, -.1), .042 * S, .042 * S, { g: 10, k: 0, c: hex('#ffe58a'), n: fr, f: .5 }) }
  }
  if (L.crown) {
    const up = app(HR, [0, 1, 0]), c0 = Q([0, .93, .04]), gold = hex('#f9b820'); raw(c0, [.42, 0, 0], .5 * R, .075 * R, { g: 10, k: 0, c: gold, n: up, t: 1 });
    for (let i = 0; i < 7; i++) { const t = i / 7 * 6.283 + .22, d = app(HR, [Math.sin(t) * .5 * R, 0, Math.cos(t) * .5 * R]), e = V.add(V.add(c0, V.mul(d, 1.16)), V.mul(up, .44 * R)); raw(V.add(c0, d), e, .17 * R, .05 * R, { g: 10, k: 0, c: gold }); raw(e, V.add(e, [0, .001, 0]), .085 * R, .085 * R, { g: 9, k: 0, c: hex(i % 2 ? '#e23b4b' : '#3b8fd8') }) }
  }
  return { P, Hw, HR, R, BR, z, eyeP, eyeR, L, gaze: [.1 + (L.pose == 'run' || L.pose == 'leap' ? 0 : .09 * sn), -.02 + (L.pose == 'play' ? .09 : 0)] };
}

const SIZE = 640, OUT = 320, CYCLE = 10, BLINK = [4, 5], CELLS = CYCLE + BLINK.length,   // 前 10 格是一个循环，后 2 格是第 4、5 格的闭眼版
  cv = document.getElementById('gl'); cv.width = cv.height = SIZE;
const gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, premultipliedAlpha: true });
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(x); return x };
const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID%2*4-1,gl_VertexID/2*4-1);gl_Position=vec4(p,0,1);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, document.getElementById('fs').textContent.trim())); gl.linkProgram(pr); gl.useProgram(pr);
const un = n => gl.getUniformLocation(pr, n);
const PIT = 9 * D2R, CP = Math.cos(PIT), SP = Math.sin(PIT), frames = {};
function frame(id, lv) {   // 整段动画共用一个取景框，画面才不会抖
  if (frames[id + lv]) return frames[id + lv];
  let x0 = 9, x1 = -9, y0 = -.12, y1 = -9;
  for (let i = 0; i < CYCLE; i++) for (const p of build(id, lv, i / CYCLE).P) for (const [q, r] of p.t == 1 ? [[p.A, p.r1 + p.r2]] : [[p.A, p.r1], [p.B, p.r2]]) { const y = q[1] * CP - q[2] * SP; x0 = Math.min(x0, q[0] - r); x1 = Math.max(x1, q[0] + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r) }
  const hh = Math.max(Math.max(x1 - x0, y1 - y0) / 2 * 1.05, LEVELS[lv - 1].min); return frames[id + lv] = [(x0 + x1) / 2, y0 + hh - .03, hh, PIT];
}
function draw(id, lv, t, blink, ctx, ox, oy, out = OUT) {
  const { P, Hw, HR, R, BR, z, eyeP, eyeR, L, gaze } = build(id, lv, t, blink); if (P.length > 88) throw 'too many ' + P.length;
  P.sort((a, b) => (a.k == 0) - (b.k == 0));   // 硬边的配饰最后叠
  const v4 = f => new Float32Array(P.flatMap(f));
  gl.uniform1i(un('N'), P.length); gl.uniform4fv(un('A'), v4(p => [...p.A, p.r1])); gl.uniform4fv(un('B'), v4(p => [...p.B, p.r2])); gl.uniform4fv(un('F'), v4(p => [...p.n, p.f])); gl.uniform4fv(un('M'), v4(p => [p.g, p.k, 0, p.t])); gl.uniform3fv(un('C1'), v4(p => p.c)); gl.uniform3fv(un('C2'), v4(p => p.c2));
  gl.uniform2f(un('res'), SIZE, SIZE); gl.uniform3fv(un('H'), Hw); gl.uniformMatrix3fv(un('HR'), false, HR.flat()); gl.uniformMatrix3fv(un('BR'), false, BR.flat()); gl.uniform1f(un('Hr'), R);
  gl.uniform1i(un('pat'), z.pat || 0); gl.uniform3fv(un('pc'), hex(z.pc || '#ffffff')); gl.uniform3fv(un('pc2'), hex(z.pc2 || '#ffffff')); gl.uniform3fv(un('iris'), hex(z.iris)); gl.uniform3fv(un('eyeP'), eyeP);
  for (const [k, v] of Object.entries({ fur: .3 * (z.fluff || 1), eyeR, shut: L.shut ? (L.open ? 3 : 1) : L.open ? 2 : 0, dog: z.cat ? 0 : 1, slit: z.cat ? 1 : 0, mz: z.mz || 0 })) gl.uniform1f(un(k), v);
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of P) for (const [q, r] of p.t == 1 ? [[p.A, p.r1 + p.r2]] : [[p.A, p.r1], [p.B, p.r2]]) q.forEach((v, i) => { lo[i] = Math.min(lo[i], v - r); hi[i] = Math.max(hi[i], v + r) });
  const c = lo.map((v, i) => (v + hi[i]) / 2);
  gl.uniform2f(un('gaze'), ...gaze); gl.uniform4f(un('view'), ...frame(id, lv)); gl.uniform4f(un('bnd'), ...c, V.len(V.sub(hi, c)) + .05);
  gl.viewport(0, 0, SIZE, SIZE);
  gl.enable(gl.SCISSOR_TEST); for (let y = 0; y < SIZE; y += 90) { gl.scissor(0, y, SIZE, 90); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish() } gl.disable(gl.SCISSOR_TEST);
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(cv, ox, oy, out, out);
}
const canvas = (w, bg) => { const c = document.createElement('canvas'); c.width = w; c.height = OUT; const x = c.getContext('2d'); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, OUT) } return [c, x] };
function strip(id, lv, bg) {   // 一个级别的动画条，共 12 格
  const [c, x] = canvas(OUT * CELLS, bg);
  for (let i = 0; i < CYCLE; i++) draw(id, lv, i / CYCLE, false, x, i * OUT, 0);
  BLINK.forEach((f, i) => LEVELS[lv - 1].shut ? x.drawImage(c, f * OUT, 0, OUT, OUT, (CYCLE + i) * OUT, 0, OUT, OUT) : draw(id, lv, f / CYCLE, true, x, (CYCLE + i) * OUT, 0));
  return c.toDataURL('image/' + (bg ? 'png' : 'webp'), .8);
}
function stills(id, bg) {   // 12 个级别的静止图，用每段动画的第 1 格
  const [c, x] = canvas(OUT * LEVELS.length, bg); LEVELS.forEach((_, i) => draw(id, i + 1, 0, false, x, i * OUT, 0)); return c.toDataURL('image/' + (bg ? 'png' : 'webp'), .84);
}
