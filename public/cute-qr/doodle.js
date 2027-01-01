/* 手繪線條 QR Code：先決定要畫的圖，再讓 QR Code 裡「可以自由決定」的格子去配合圖案。
   做法：網址資料後面接結束記號，剩下的資料位元與糾錯碼用二元消去法求解，讓指定格子變黑或變白。 */
window.LineQR = (function () {
  'use strict';

  /* ---------- 糾錯碼（GF(256)） ---------- */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  (function () { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255] })();
  const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
  function rsGen(n) { let g = [1]; for (let i = 0; i < n; i++) { const ng = new Array(g.length + 1).fill(0); for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]) } g = ng } return g }
  function rsEnc(data, ecn, gen) { const r = new Uint8Array(ecn); for (let k = 0; k < data.length; k++) { const f = data[k] ^ r[0]; r.copyWithin(0, 1); r[ecn - 1] = 0; if (f) for (let j = 0; j < ecn; j++) r[j] ^= mul(gen[j + 1], f) } return r }

  /* 糾錯等級 L，版本 1–10：[每區塊糾錯碼數, 各區塊資料碼數] */
  const LTAB = { 1: [7, [19]], 2: [10, [34]], 3: [15, [55]], 4: [20, [80]], 5: [26, [108]], 6: [18, [68, 68]], 7: [20, [78, 78]], 8: [24, [97, 97]], 9: [30, [116, 116]], 10: [18, [68, 68, 69, 69]] };

  function alignPos(ver) { if (ver === 1) return []; const size = ver * 4 + 17, num = Math.floor(ver / 7) + 2; const step = ver === 32 ? 26 : Math.ceil((ver * 4 + 4) / (num * 2 - 2)) * 2; const res = [6]; for (let p = size - 7; res.length < num; p -= step) res.splice(1, 0, p); return res }
  const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

  function makeFrame(ver) {
    const n = ver * 4 + 17, func = [], val = [];
    for (let y = 0; y < n; y++) { func.push(new Uint8Array(n)); val.push(new Uint8Array(n)) }
    const setF = (x, y, v) => { if (x < 0 || y < 0 || x >= n || y >= n) return; func[y][x] = 1; val[y][x] = v ? 1 : 0 };
    for (let i = 0; i < n; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0) }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); setF(cx + dx, cy + dy, d !== 2 && d !== 4) }
    const ap = alignPos(ver), aligns = [], L = ap.length;
    for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) { if ((i === 0 && j === 0) || (i === 0 && j === L - 1) || (i === L - 1 && j === 0)) continue; aligns.push([ap[i], ap[j]]); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setF(ap[i] + dx, ap[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1) }
    const fmt = [];
    for (let i = 0; i <= 5; i++) fmt.push([8, i, i]); fmt.push([8, 7, 6], [8, 8, 7], [7, 8, 8]); for (let i = 9; i < 15; i++) fmt.push([14 - i, 8, i]);
    for (let i = 0; i < 8; i++) fmt.push([n - 1 - i, 8, i]); for (let i = 8; i < 15; i++) fmt.push([8, n - 15 + i, i]);
    for (const [x, y] of fmt) setF(x, y, 0); setF(8, n - 8, 1);
    if (ver >= 7) { let rem = ver; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25); const bits = ver << 12 | rem; for (let i = 0; i < 18; i++) { const b = (bits >>> i) & 1, a = n - 11 + i % 3, c = Math.floor(i / 3); setF(a, c, b); setF(c, a, b) } }
    const cells = [];
    for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = right - j, up = ((right + 1) & 2) === 0, y = up ? n - 1 - vert : vert; if (!func[y][x]) cells.push([x, y]) } }
    return { n, func, val, cells, fmt, aligns };
  }
  function formatBits(mask) { const data = (1 << 3) | mask; let rem = data; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537); return ((data << 10) | rem) ^ 0x5412 }

  function utf8(s) { return Array.from(new TextEncoder().encode(s)) }

  /* 把文字排進指定版本，回傳各區塊資料、哪些位元固定、每一格對應哪個區塊哪個位元 */
  function plan(text, ver) {
    const bytes = utf8(text), tab = LTAB[ver], ecn = tab[0], dl = tab[1];
    const cnt = ver < 10 ? 8 : 16, T = 4 + cnt + bytes.length * 8 + 4, totalData = dl.reduce((a, b) => a + b, 0) * 8;
    if (T > totalData) return null;
    const bits = []; const push = (v, k) => { for (let i = k - 1; i >= 0; i--) bits.push((v >>> i) & 1) };
    push(4, 4); push(bytes.length, cnt); for (const b of bytes) push(b, 8); push(0, 4);
    const gen = rsGen(ecn), blocks = []; let off = 0;
    for (let b = 0; b < dl.length; b++) {
      const data = new Uint8Array(dl[b]), fixed = Math.max(0, Math.min(T - off, dl[b] * 8));
      for (let i = 0; i < fixed; i++) if (bits[off + i]) data[i >> 3] |= 0x80 >> (i & 7);
      blocks.push({ data, fixed, dlen: dl[b], nbits: (dl[b] + ecn) * 8 }); off += dl[b] * 8;
    }
    const order = [], maxD = Math.max.apply(null, dl);
    for (let i = 0; i < maxD; i++) for (let b = 0; b < dl.length; b++) if (i < dl[b]) order.push([b, i]);
    for (let i = 0; i < ecn; i++) for (let b = 0; b < dl.length; b++) order.push([b, dl[b] + i]);
    return { ver, ecn, gen, blocks, order, free: totalData - T, total: order.length * 8 };
  }

  /* ---------- 小圖庫：每個點都是格子中心，線只會穿過要變黑的格子 ---------- */
  const S = (size, s, d) => ({ size, s, d: d || [] });
  const STAMPS = {
    dog: S('L', [[[3, 0], [7, 0], [8, 1], [8, 5], [7, 6], [6, 7], [4, 7], [3, 6], [2, 5], [2, 1], [3, 0]], [[2, 1], [1, 1], [0, 2], [0, 4], [1, 5], [2, 4]], [[8, 1], [9, 1], [10, 2], [10, 4], [9, 5], [8, 4]], [[4, 5], [5, 6], [6, 5]]], [[4, 3], [6, 3], [5, 4]]),
    cat: S('L', [[[0, 0], [0, 5], [1, 6], [2, 7], [6, 7], [7, 6], [8, 5], [8, 0], [7, 1], [6, 2], [2, 2], [1, 1], [0, 0]]], [[2, 4], [6, 4], [4, 5]]),
    bunny: S('L', [[[1, 4], [1, 1], [2, 0], [3, 1], [3, 4]], [[5, 4], [5, 1], [4, 0], [3, 1]], [[1, 4], [5, 4]], [[1, 4], [0, 5], [0, 7], [1, 8], [2, 9], [4, 9], [5, 8], [6, 7], [6, 5], [5, 4]]], [[2, 6], [4, 6], [3, 7]]),
    butterfly: S('L', [[[4, 1], [4, 6]], [[4, 2], [3, 1], [2, 0], [1, 0], [0, 1], [0, 3], [1, 4], [0, 5], [0, 6], [1, 7], [2, 7], [3, 6], [4, 5]], [[4, 2], [5, 1], [6, 0], [7, 0], [8, 1], [8, 3], [7, 4], [8, 5], [8, 6], [7, 7], [6, 7], [5, 6], [4, 5]]], [[2, 2], [6, 2]]),
    heart: S('M', [[[3, 1], [2, 0], [1, 0], [0, 1], [0, 2], [1, 3], [2, 4], [3, 5], [4, 4], [5, 3], [6, 2], [6, 1], [5, 0], [4, 0], [3, 1]]]),
    apple: S('M', [[[3, 2], [2, 1], [1, 1], [0, 2], [0, 5], [1, 6], [2, 7], [3, 6], [4, 7], [5, 6], [6, 5], [6, 2], [5, 1], [4, 1], [3, 2]], [[3, 2], [3, 1], [4, 0]]], [[2, 4], [4, 4]]),
    fish: S('M', [[[0, 2], [1, 1], [2, 0], [4, 0], [5, 1], [6, 2], [5, 3], [4, 4], [2, 4], [1, 3], [0, 2]], [[6, 2], [7, 1], [8, 0], [8, 4], [7, 3], [6, 2]]], [[2, 2]]),
    cloud: S('M', [[[1, 4], [0, 3], [1, 2], [2, 1], [3, 0], [4, 0], [5, 1], [6, 1], [7, 2], [7, 3], [6, 4], [1, 4]]]),
    tulip: S('M', [[[0, 0], [0, 2], [1, 3], [2, 4], [3, 3], [4, 2], [4, 0], [3, 1], [2, 0], [1, 1], [0, 0]], [[2, 4], [2, 7]], [[2, 6], [1, 5], [0, 5]]]),
    mug: S('M', [[[0, 0], [0, 4], [1, 5], [3, 5], [4, 4], [4, 0], [0, 0]], [[4, 1], [5, 1], [6, 2], [6, 3], [5, 4], [4, 4]]], [[2, 2]]),
    mushroom: S('M', [[[0, 3], [0, 2], [1, 1], [2, 0], [4, 0], [5, 1], [6, 2], [6, 3], [0, 3]], [[2, 3], [2, 6], [4, 6], [4, 3]]]),
    sparkle: S('M', [[[3, 0], [4, 2], [6, 3], [4, 4], [3, 6], [2, 4], [0, 3], [2, 2], [3, 0]]]),
    house: S('M', [[[0, 3], [3, 0], [6, 3]], [[1, 3], [1, 6], [5, 6], [5, 3]]], [[3, 4]]),
    miniheart: S('S', [[[2, 1], [1, 0], [0, 1], [1, 2], [2, 3], [3, 2], [4, 1], [3, 0], [2, 1]]]),
    smile: S('S', [[[0, 2], [1, 3], [2, 3], [3, 2]]], [[0, 0], [3, 0]]),
    plus: S('S', [[[1, 0], [1, 2]], [[0, 1], [2, 1]]]),
    wave: S('S', [[[0, 1], [1, 0], [2, 1], [3, 0], [4, 1]]]),
    arrow: S('S', [[[0, 1], [4, 1]], [[3, 0], [4, 1], [3, 2]]]),
    tri: S('S', [[[0, 2], [2, 0], [4, 2], [0, 2]]]),
  };
  const HEROES = { random: '隨機', dog: '小狗', cat: '貓咪', bunny: '兔兔', butterfly: '蝴蝶', heart: '愛心', apple: '蘋果', fish: '小魚', cloud: '雲朵', tulip: '鬱金香', mug: '杯子', mushroom: '香菇', house: '小房子' };
  const FONT = {
    A: [[[0, 4], [0, 1], [1, 0], [2, 1], [2, 4]], [[0, 2], [2, 2]]], B: [[[0, 0], [0, 4], [1, 4], [2, 3], [1, 2], [2, 1], [1, 0], [0, 0]], [[0, 2], [1, 2]]],
    C: [[[2, 0], [1, 0], [0, 1], [0, 3], [1, 4], [2, 4]]], D: [[[0, 0], [0, 4], [1, 4], [2, 3], [2, 1], [1, 0], [0, 0]]],
    E: [[[2, 0], [0, 0], [0, 4], [2, 4]], [[0, 2], [1, 2]]], F: [[[2, 0], [0, 0], [0, 4]], [[0, 2], [1, 2]]],
    G: [[[2, 0], [1, 0], [0, 1], [0, 3], [1, 4], [2, 4], [2, 2], [1, 2]]], H: [[[0, 0], [0, 4]], [[2, 0], [2, 4]], [[0, 2], [2, 2]]],
    I: [[[0, 0], [2, 0]], [[1, 0], [1, 4]], [[0, 4], [2, 4]]], J: [[[2, 0], [2, 3], [1, 4], [0, 3]]],
    K: [[[0, 0], [0, 4]], [[2, 0], [0, 2], [2, 4]]], L: [[[0, 0], [0, 4], [2, 4]]],
    M: [[[0, 4], [0, 0], [1, 1], [2, 0], [2, 4]]], N: [[[0, 4], [0, 0], [2, 4], [2, 0]]],
    O: [[[1, 0], [0, 1], [0, 3], [1, 4], [2, 3], [2, 1], [1, 0]]], P: [[[0, 4], [0, 0], [1, 0], [2, 1], [1, 2], [0, 2]]],
    Q: [[[1, 0], [0, 1], [0, 3], [1, 4], [2, 3], [2, 1], [1, 0]], [[1, 3], [2, 4]]], R: [[[0, 4], [0, 0], [1, 0], [2, 1], [1, 2], [0, 2]], [[1, 2], [2, 3], [2, 4]]],
    S: [[[2, 0], [1, 0], [0, 1], [1, 2], [2, 3], [1, 4], [0, 4]]], T: [[[0, 0], [2, 0]], [[1, 0], [1, 4]]],
    U: [[[0, 0], [0, 3], [1, 4], [2, 3], [2, 0]]], V: [[[0, 0], [0, 2], [1, 4], [2, 2], [2, 0]]],
    W: [[[0, 0], [0, 4], [1, 3], [2, 4], [2, 0]]], X: [[[0, 0], [1, 2], [2, 4]], [[2, 0], [1, 2], [0, 4]]],
    Y: [[[0, 0], [0, 1], [1, 2], [2, 1], [2, 0]], [[1, 2], [1, 4]]], Z: [[[0, 0], [2, 0], [2, 1], [0, 3], [0, 4], [2, 4]]],
    0: [[[1, 0], [0, 1], [0, 3], [1, 4], [2, 3], [2, 1], [1, 0]]], 1: [[[0, 1], [1, 0], [1, 4]], [[0, 4], [2, 4]]],
    2: [[[0, 1], [1, 0], [2, 1], [2, 2], [0, 4], [2, 4]]], 3: [[[0, 0], [1, 0], [2, 1], [1, 2], [2, 3], [1, 4], [0, 4]]],
    4: [[[0, 0], [0, 2], [2, 2]], [[2, 0], [2, 4]]], 5: [[[2, 0], [0, 0], [0, 2], [1, 2], [2, 3], [1, 4], [0, 4]]],
    6: [[[2, 0], [1, 0], [0, 1], [0, 3], [1, 4], [2, 3], [1, 2], [0, 2]]], 7: [[[0, 0], [2, 0], [2, 1], [1, 3], [1, 4]]],
    8: [[[1, 0], [0, 1], [1, 2], [2, 1], [1, 0]], [[1, 2], [0, 3], [1, 4], [2, 3], [1, 2]]], 9: [[[2, 2], [1, 2], [0, 1], [1, 0], [2, 1], [2, 3], [1, 4], [0, 4]]],
    '-': [[[0, 2], [2, 2]]], '!': [[[1, 0], [1, 2]]], '.': [], ' ': [],
  };
  const FONT_DOTS = { '!': [[1, 4]], '.': [[1, 4]], 0: [[1, 2]] };
  function cleanWord(w) { return String(w || '').toUpperCase().replace(/[^A-Z0-9 .!-]/g, '').trim().slice(0, 8) }
  function wordStamp(w) { const s = [], d = []; [...w].forEach((ch, i) => { (FONT[ch] || []).forEach(st => s.push(st.map(([x, y]) => [x + i * 4, y]))); (FONT_DOTS[ch] || []).forEach(([x, y]) => d.push([x + i * 4, y])) }); return S('W', s, d) }

  function segDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy; let t = l2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy) }
  /* 算出一個小圖會佔哪些格子：dark＝線穿過中心（要黑）；halo＝緊鄰線條（要白，線條才乾淨） */
  function footprint(st) {
    let w = 0, h = 0; const all = [].concat.apply([], st.s).concat(st.d); for (const [x, y] of all) { w = Math.max(w, x + 1); h = Math.max(h, y + 1) }
    const dark = [], halo = []; let bad = 0;
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      let d = 9; for (const s of st.s) for (let i = 0; i + 1 < s.length; i++) d = Math.min(d, segDist(x, y, s[i], s[i + 1]));
      for (const p of st.d) d = Math.min(d, Math.hypot(x - p[0], y - p[1]));
      if (d < .08) dark.push([x, y]); else { if (d < .4) bad++; if (d < 1.05) halo.push([x, y]) }
    }
    return { w, h, dark, halo, bad };
  }
  const FP = {}; for (const k in STAMPS) FP[k] = footprint(STAMPS[k]);

  /* ---------- 二元消去：讓指定位元等於目標 ---------- */
  function solveBlock(pl, b, targets) {
    const blk = pl.blocks[b], W = Math.ceil(blk.nbits / 32), dbits = blk.dlen * 8;
    const toVec = (data) => { const ec = rsEnc(data, pl.ecn, pl.gen), v = new Uint32Array(W); let p = 0; for (const arr of [data, ec]) for (let i = 0; i < arr.length; i++) for (let k = 7; k >= 0; k--, p++) if ((arr[i] >>> k) & 1) v[p >>> 5] |= 1 << (p & 31); return v };
    const vecs = [], unit = new Uint8Array(blk.dlen);
    for (let q = blk.fixed; q < dbits; q++) { unit[q >> 3] = 0x80 >> (q & 7); vecs.push(toVec(unit)); unit[q >> 3] = 0 }
    const used = new Uint8Array(vecs.length), piv = [], got = new Set();
    for (const t of targets) {
      const wi = t.p >>> 5, m = 1 << (t.p & 31); let vi = -1;
      for (let i = 0; i < vecs.length; i++) if (!used[i] && (vecs[i][wi] & m)) { vi = i; break }
      if (vi < 0) continue;
      used[vi] = 1; const pv = vecs[vi];
      for (let i = 0; i < vecs.length; i++) if (i !== vi && (vecs[i][wi] & m)) { const v = vecs[i]; for (let k = 0; k < W; k++) v[k] ^= pv[k] }
      piv.push({ p: t.p, ci: t.ci, want: t.want, v: pv }); got.add(t.ci);
    }
    return { base: toVec(blk.data), piv, got, W };
  }

  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  const n2 = v => +v.toFixed(3);

  /* ---------- 主流程 ---------- */
  function compose(text, opt) {
    const word = cleanWord(opt.word), R = rng(opt.seed || 1);
    let lastErr = 'toolong';
    for (let ver = 5; ver <= 10; ver++) {
      const pl = plan(text, ver); if (!pl) continue;
      if (pl.free / pl.total < .42 && ver < 10) continue;
      const r = layout(pl, word, opt, R);
      if (r) return r;
      lastErr = 'word';
    }
    if (word) { const r = compose(text, Object.assign({}, opt, { word: '' })); if (r) { r.wordDropped = true; return r } }
    const e = new Error(lastErr === 'toolong' ? 'code length overflow' : 'layout'); throw e;
  }

  function layout(pl, word, opt, R) {
    const fr = makeFrame(pl.ver), n = fr.n, cells = fr.cells;
    // 每一格的種類：0 功能圖形、1 固定（網址本身）、2 可以控制
    const type = [], cidx = [];
    for (let y = 0; y < n; y++) { type.push(new Uint8Array(n)); cidx.push(new Int32Array(n).fill(-1)) }
    const cblk = new Int16Array(cells.length).fill(-1), cpos = new Int32Array(cells.length);
    cells.forEach(([x, y], i) => {
      cidx[y][x] = i; const s = i >> 3;
      if (s >= pl.order.length) { type[y][x] = 1; return }
      const [b, idx] = pl.order[s], p = idx * 8 + (i & 7); cblk[i] = b; cpos[i] = p;
      type[y][x] = p < pl.blocks[b].fixed ? 1 : 2;
    });
    const budget = pl.blocks.map(b => Math.floor((b.dlen * 8 - b.fixed) * .93)), usedB = pl.blocks.map(() => 0);
    const occDark = [], occAny = [], targeted = [];
    for (let y = 0; y < n; y++) { occDark.push(new Uint8Array(n)); occAny.push(new Uint8Array(n)); targeted.push(new Uint8Array(n)) }
    const targets = [], placed = [];
    const inb = (x, y) => x >= 0 && y >= 0 && x < n && y < n;

    function fits(fp, ox, oy) {
      const need = pl.blocks.map(() => 0);
      for (const [dx, dy] of fp.dark) { const x = ox + dx, y = oy + dy; if (!inb(x, y) || type[y][x] !== 2 || occAny[y][x]) return null; need[cblk[cidx[y][x]]]++ }
      let out = 0;
      for (const [dx, dy] of fp.halo) { const x = ox + dx, y = oy + dy; if (!inb(x, y)) continue; if (occDark[y][x]) return null; if (type[y][x] !== 2) { out++; continue } if (!targeted[y][x]) need[cblk[cidx[y][x]]]++ }
      if (out > fp.halo.length * .3) return null;
      for (let b = 0; b < need.length; b++) if (usedB[b] + need[b] > budget[b]) return null;
      return need;
    }
    function put(name, st, fp, ox, oy, need) {
      for (const [dx, dy] of fp.dark) { const x = ox + dx, y = oy + dy; occDark[y][x] = occAny[y][x] = 1; targeted[y][x] = 1; targets.push({ ci: cidx[y][x], want: 1, pr: 0 }) }
      for (const [dx, dy] of fp.halo) { const x = ox + dx, y = oy + dy; if (!inb(x, y)) continue; occAny[y][x] = 1; if (type[y][x] === 2 && !targeted[y][x]) { targeted[y][x] = 1; targets.push({ ci: cidx[y][x], want: 0, pr: 1 }) } }
      need.forEach((v, b) => usedB[b] += v);
      placed.push({ name, st, fp, ox, oy });
    }
    function tryPlace(name, st, fp, pref) {
      const opts = [];
      for (let oy = 0; oy + fp.h <= n; oy++) for (let ox = 0; ox + fp.w <= n; ox++) { const need = fits(fp, ox, oy); if (need) opts.push([ox, oy, need]) }
      if (!opts.length) return false;
      let pick;
      if (pref) { let best = 1e9; for (const o of opts) { const d = Math.hypot(o[0] + fp.w / 2 - pref[0], o[1] + fp.h / 2 - pref[1]) + R() * 1.5; if (d < best) { best = d; pick = o } } }
      else pick = opts[Math.floor(R() * opts.length)];
      put(name, st, fp, pick[0], pick[1], pick[2]); return true;
    }

    if (word) { const st = wordStamp(word), fp = footprint(st); if (!tryPlace('word', st, fp, [n * .44, n * .3])) return null }
    const bigs = Object.keys(STAMPS).filter(k => STAMPS[k].size === 'L'), meds = Object.keys(STAMPS).filter(k => STAMPS[k].size === 'M'), smalls = Object.keys(STAMPS).filter(k => STAMPS[k].size === 'S');
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
    let hero = opt.hero && STAMPS[opt.hero] ? opt.hero : bigs[Math.floor(R() * bigs.length)];
    const heroOk = tryPlace(hero, STAMPS[hero], FP[hero], [n * .42, word ? n * .64 : n * .5]);
    for (const k of shuffle(bigs.concat(meds).filter(k => k !== hero))) tryPlace(k, STAMPS[k], FP[k], null);
    let miss = 0; while (miss < 14) { const k = smalls[Math.floor(R() * smalls.length)]; if (!tryPlace(k, STAMPS[k], FP[k], null)) miss++ }
    // 剩下可以控制的格子盡量留白，畫面才不會亂
    const rest = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (type[y][x] === 2 && !targeted[y][x]) rest.push(cidx[y][x]);
    shuffle(rest).forEach(ci => targets.push({ ci, want: 0, pr: 2 }));
    targets.sort((a, b) => a.pr - b.pr);

    const sol = pl.blocks.map((_, b) => solveBlock(pl, b, targets.filter(t => cblk[t.ci] === b).map(t => ({ p: cpos[t.ci], ci: t.ci, want: t.want }))));
    let best = null;
    for (let mk = 0; mk < 8; mk++) {
      const mf = MASKS[mk], M = []; for (let y = 0; y < n; y++) M.push(Uint8Array.from(fr.val[y]));
      const fb = formatBits(mk); for (const [x, y, i] of fr.fmt) M[y][x] = (fb >>> i) & 1;
      const cw = sol.map(s => Uint32Array.from(s.base));
      sol.forEach((s, b) => { for (const pv of s.piv) { const [x, y] = cells[pv.ci], t = pv.want ^ (mf(x, y) === 0 ? 1 : 0), cur = (cw[b][pv.p >>> 5] >>> (pv.p & 31)) & 1; if (cur !== t) for (let k = 0; k < s.W; k++) cw[b][k] ^= pv.v[k] } });
      cells.forEach(([x, y], i) => { const b = cblk[i]; const bit = b < 0 ? 0 : (cw[b][cpos[i] >>> 5] >>> (cpos[i] & 31)) & 1; M[y][x] = bit ^ (mf(x, y) === 0 ? 1 : 0) });
      let wrong = 0, noise = 0;
      for (const t of targets) { const [x, y] = cells[t.ci]; if (t.pr === 0 && !M[y][x]) wrong++; else if (t.pr > 0 && M[y][x]) noise++ }
      const score = wrong * 1000 + noise;
      if (!best || score < best.score) best = { score, wrong, noise, M, mask: mk };
    }
    return { n, ver: pl.ver, M: best.M, wrong: best.wrong, mask: best.mask, placed, frame: fr, word, heroOk, occDark, free: pl.free, total: pl.total };
  }

  /* ---------- 畫成手繪線條 ---------- */
  let CORNER = .4;
  function pathD(pts, R, jit) {
    const closed = pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
    const Q = [pts[0]];
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.max(Math.abs(dx), Math.abs(dy)); if (L > 1 && (dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy))) for (let k = 1; k < L; k++) Q.push([a[0] + dx / L * k, a[1] + dy / L * k]); Q.push(b) }
    pts = Q;
    const P = pts.map(([x, y]) => [x + .5 + (R() - .5) * jit, y + .5 + (R() - .5) * jit]);
    if (closed) P[P.length - 1] = P[0];
    let d = 'M' + n2(P[0][0]) + ' ' + n2(P[0][1]);
    for (let i = 1; i < P.length - 1; i++) {
      const v = P[i], a = P[i - 1], b = P[i + 1], la = Math.hypot(a[0] - v[0], a[1] - v[1]) || 1, lb = Math.hypot(b[0] - v[0], b[1] - v[1]) || 1, ra = Math.min(CORNER, la / 2), rb = Math.min(CORNER, lb / 2);
      d += 'L' + n2(v[0] + (a[0] - v[0]) / la * ra) + ' ' + n2(v[1] + (a[1] - v[1]) / la * ra) + 'Q' + n2(v[0]) + ' ' + n2(v[1]) + ' ' + n2(v[0] + (b[0] - v[0]) / lb * rb) + ' ' + n2(v[1] + (b[1] - v[1]) / lb * rb);
    }
    const e = P[P.length - 1]; d += 'L' + n2(e[0]) + ' ' + n2(e[1]); return d;
  }

  function render(res, inks, seed, level) {
    const R = rng(seed * 13 + 5), n = res.n, M = res.M, T = window.__tune || {}, sw = T.sw || (level ? .68 : .57), dotR = T.dotR || (level ? .46 : .41), jit = T.jit != null ? T.jit : (level ? .04 : .07); CORNER = T.r || .33;
    const ink = () => inks[Math.floor(R() * inks.length)];
    const line = (pts, c, w) => `<path d="${pathD(pts, R, jit)}" fill="none" stroke="${c}" stroke-width="${w || sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
    const dot = (x, y, c, r) => `<circle cx="${n2(x + .5 + (R() - .5) * jit)}" cy="${n2(y + .5 + (R() - .5) * jit)}" r="${r || dotR}" fill="${c}"/>`;
    let g = '';
    const done = []; for (let y = 0; y < n; y++) done.push(new Uint8Array(n));
    // 三個角落與小定位點
    [[0, 0], [n - 7, 0], [0, n - 7]].forEach(([x, y], i) => {
      const c = inks[i % inks.length];
      g += `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="1.1" fill="#fff" stroke="${c}" stroke-width="1"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".5" fill="${c}"/>`;
      for (let dy = -1; dy <= 7; dy++) for (let dx = -1; dx <= 7; dx++) if (x + dx >= 0 && y + dy >= 0 && x + dx < n && y + dy < n) done[y + dy][x + dx] = 1;
    });
    for (const [ax, ay] of res.frame.aligns) {
      const c = inks[0];
      g += `<rect x="${ax - 1.5}" y="${ay - 1.5}" width="4" height="4" rx=".5" fill="none" stroke="${c}" stroke-width="${T.al || 1}" stroke-linejoin="round"/>` + `<circle cx="${ax + .5}" cy="${ay + .5}" r="${T.ad || .5}" fill="${c}"/>`;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) done[ay + dy][ax + dx] = 1;
    }
    // 大小圖案與字
    for (const p of res.placed) {
      const c = ink();
      for (const s of p.st.s) g += line(s.map(([x, y]) => [x + p.ox, y + p.oy]), c);
      for (const [x, y] of p.st.d) g += dot(x + p.ox, y + p.oy, c, dotR + .03);
      for (const [dx, dy] of p.fp.dark) done[p.oy + dy][p.ox + dx] = 1;
    }
    // 其餘黑格子：連在一起的畫成小線條，落單的畫成小點、小愛心、小星星
    const dark = (x, y) => x >= 0 && y >= 0 && x < n && y < n && M[y][x] && !done[y][x];
    const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (!dark(x, y)) continue;
      const path = [[x, y]]; done[y][x] = 1;
      for (let pass = 0; pass < 2; pass++) {
        let cur = path[path.length - 1], dir = null;
        while (path.length < 7) {
          let cand = DIRS.filter(d => dark(cur[0] + d[0], cur[1] + d[1]));
          if (!cand.length) break;
          let d = dir && cand.find(c => c[0] === dir[0] && c[1] === dir[1]) && R() < .6 ? dir : cand[Math.floor(R() * cand.length)];
          cur = [cur[0] + d[0], cur[1] + d[1]]; done[cur[1]][cur[0]] = 1; path.push(cur); dir = d;
        }
        path.reverse();
      }
      const c = ink();
      if (path.length > 1) { g += line(path, c); continue }
      const t = R(), cx = n2(x + .5), cy = n2(y + .5);
      if (level || t < .5) g += dot(x, y, c);
      else if (t < .7) g += `<path transform="translate(${cx} ${cy}) rotate(${n2((R() - .5) * 24)}) scale(.86)" d="M0 .45 C-.52 .12 -.54 -.2 -.38 -.36 C-.23 -.49 -.06 -.42 0 -.25 C.06 -.42 .23 -.49 .38 -.36 C.54 -.2 .52 .12 0 .45Z" fill="${c}"/>`;
      else if (t < .86) { let p = []; for (let i = 0; i < 10; i++) { const r = i % 2 ? .24 : .46, a = Math.PI * i / 5 - Math.PI / 2; p.push(n2(r * Math.cos(a)) + ',' + n2(r * Math.sin(a))) } g += `<polygon transform="translate(${cx} ${cy}) rotate(${n2((R() - .5) * 30)})" points="${p.join(' ')}" fill="${c}" stroke="${c}" stroke-width=".1" stroke-linejoin="round"/>` }
      else g += `<path transform="translate(${cx} ${cy})" d="M-.3 -.3 L.3 .3 M.3 -.3 L-.3 .3" stroke="${c}" stroke-width=".3" stroke-linecap="round"/>`;
    }
    return g;
  }

  return { compose, render, HEROES, STAMPS, FP, cleanWord };
})();
