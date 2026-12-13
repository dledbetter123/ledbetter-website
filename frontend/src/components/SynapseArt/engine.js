/* Live ASCII art of synapses for the home page: ink on white with orange bursts, no dependencies.
   The engine is ported from the Messier Labs site's art (corticalml.com, art.js): each piece draws
   into a character grid (density plus explicit characters) rendered as three <pre> layers
   (soft grey, ink, orange: what is firing right now; every burst starts orange and fades), about 30 times a second and only while on screen.
   Pieces: brain3d (hero), axon, synapses, arbor, pair (section openers); network drives pair. */

const TAU = Math.PI * 2;
const RAMP = ' .:-=+*#%@';
const SPLIT = 4; // ramp index below SPLIT renders dim
const RATE = 1;
const TRAVEL = 2; // how fast signals cross the art: 2 = twice the original speed (David, 2026-12-13)
const BRAIN_TRAVEL = 6; // the hero brain's spikes: 6x the original, very fast (David, 2026-12-13)
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (x) => { const t = clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const reduce = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- the character grid ---------- */
function Grid(host) {
  host.textContent = '';
  this.host = host;
  this.soft = document.createElement('pre'); this.soft.className = 'soft';
  this.ink = document.createElement('pre');
  this.bold = document.createElement('pre'); this.bold.className = 'bold';
  host.appendChild(this.soft); host.appendChild(this.ink); host.appendChild(this.bold);
  this.K = 1.4;
}
Grid.prototype.fit = function () {
  const probe = document.createElement('span'); probe.textContent = new Array(51).join('M');
  this.ink.textContent = ''; this.ink.appendChild(probe);
  const b = probe.getBoundingClientRect(), lh = parseFloat(getComputedStyle(this.ink).lineHeight);
  this.ink.removeChild(probe);
  this.cw = b.width / 50 || 6; this.ch = lh || b.height || 11;
  const r = this.host.getBoundingClientRect(); this.W = r.width; this.H = r.height;
  this.cols = Math.max(1, Math.ceil(this.W / this.cw)); this.rows = Math.max(1, Math.ceil(this.H / this.ch));
  const n = this.cols * this.rows;
  this.d = new Float32Array(n); this.h = new Uint8Array(n); this.o = new Array(n); this.ol = new Uint8Array(n); this.op = new Uint8Array(n);
};
Grid.prototype.clear = function () { this.d.fill(0); this.h.fill(0); this.op.fill(0); };
Grid.prototype.idx = function (x, y) {
  const c = Math.floor(x / this.cw), r = Math.floor(y / this.ch);
  return c < 0 || r < 0 || c >= this.cols || r >= this.rows ? -1 : r * this.cols + c;
};
/* hot density renders in the bright (orange) layer, like an explicit layer-2 character */
Grid.prototype.dot = function (x, y, a, hot) { const i = this.idx(x, y); if (i >= 0) { this.d[i] += a; if (hot) this.h[i] = 1; } };
/* an explicit character: layer 2 = bright, 1 = green, 0 = dim; higher priority wins */
Grid.prototype.put = function (x, y, ch, layer, pri) {
  const i = this.idx(x, y); if (i < 0 || pri < this.op[i]) return;
  this.o[i] = ch; this.ol[i] = layer; this.op[i] = pri;
};
function slopeChar(dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy) * 1.6;
  if (ay < ax * 0.42) return '-'; if (ax < ay * 0.42) return '|';
  return (dx > 0) === (dy > 0) ? '\\' : '/';
}
Grid.prototype.arc = function (cx, cy, R, a0, a1, layer, pri, ch, every) {
  const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) * R / (this.cw * 0.8))), e = every || 1;
  for (let k = 0; k <= n; k += e) {
    const th = a0 + (a1 - a0) * k / n;
    this.put(cx + Math.cos(th) * R, cy + Math.sin(th) * R, ch || slopeChar(-Math.sin(th), Math.cos(th)), layer, pri);
  }
};
Grid.prototype.glow = function (x, y, rad, a, hot) {
  const cw = this.cw, ch = this.ch, nx = Math.ceil(rad / cw), ny = Math.ceil(rad / ch);
  for (let gy = -ny; gy <= ny; gy++) for (let gx = -nx; gx <= nx; gx++) {
    const d = Math.hypot(gx * cw, gy * ch); if (d < rad) this.dot(x + gx * cw, y + gy * ch, a * (1 - d / rad), hot);
  }
};
Grid.prototype.render = function () {
  const ink = [], soft = [], bold = [], cols = this.cols, K = this.K, top = RAMP.length - 1;
  for (let r = 0; r < this.rows; r++) {
    let a = '', b = '', c3 = '';
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c; let ch, layer;
      if (this.op[i]) { ch = this.o[i]; layer = this.ol[i]; }
      else {
        const v = this.d[i]; if (v <= 0.02) { a += ' '; b += ' '; c3 += ' '; continue; }
        const k = Math.round((1 - Math.exp(-v * K)) * top); ch = RAMP[k]; layer = this.h[i] ? 2 : k >= SPLIT ? 1 : 0;
      }
      if (layer === 2) { a += ' '; b += ' '; c3 += ch; }
      else if (layer) { a += ch; b += ' '; c3 += ' '; } else { a += ' '; b += ch; c3 += ' '; }
    }
    ink.push(a); soft.push(b); bold.push(c3);
  }
  this.ink.textContent = ink.join('\n'); this.soft.textContent = soft.join('\n'); this.bold.textContent = bold.join('\n');
};

/* ---------- paths ---------- */
function measure(pts) {
  let L = 0; pts[0].s = 0;
  for (let k = 1; k < pts.length; k++) { L += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y); pts[k].s = L; }
  return { pts, total: L };
}
function bez(p0, c, p1, n) {
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, u = 1 - t;
    pts.push({ x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y });
  }
  return measure(pts);
}
function at(P, s) {
  const p = P.pts, n = p.length - 1;
  if (s <= 0) return { x: p[0].x, y: p[0].y, dx: p[1].x - p[0].x, dy: p[1].y - p[0].y };
  if (s >= P.total) return { x: p[n].x, y: p[n].y, dx: p[n].x - p[n - 1].x, dy: p[n].y - p[n - 1].y };
  let lo = 0, hi = n;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (p[m].s < s) lo = m; else hi = m; }
  const a = p[lo], b = p[hi], f = (s - a.s) / ((b.s - a.s) || 1);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, dx: b.x - a.x, dy: b.y - a.y };
}
function drawPath(g, P, layer, pri, ch) {
  const step = g.cw * 0.6;
  for (let s = 0; s <= P.total; s += step) { const q = at(P, s); g.put(q.x, q.y, ch || slopeChar(q.dx, q.dy), layer, pri); }
}
/* a dendrite: a slightly wandering branch that forks as it thins */
function grow(r, x, y, ang, len, depth, maxDepth, out, parent) {
  const n = Math.max(3, Math.round(len / 5)), pts = [{ x, y }];
  let px = x, py = y, a = ang;
  for (let k = 1; k <= n; k++) { a += (r() - 0.5) * 0.3; px += Math.cos(a) * len / n; py += Math.sin(a) * len / n; pts.push({ x: px, y: py }); }
  const seg = { P: measure(pts), depth, parent, kids: [] };
  out.push(seg); if (parent) parent.kids.push(seg);
  if (depth < maxDepth) {
    const k = depth === 0 ? 2 : (r() < 0.7 ? 2 : 1);
    for (let i = 0; i < k; i++) {
      const da = (k === 1 ? (r() - 0.5) : (i === 0 ? -1 : 1)) * (0.35 + r() * 0.4);
      grow(r, px, py, a + da, len * (0.58 + r() * 0.16), depth + 1, maxDepth, out, seg);
    }
  }
  return seg;
}
/* spines along a branch and a dot at each tip */
function marks(r, segs, cw) {
  const m = [];
  segs.forEach((sg) => {
    if (sg.depth > 0) for (let s = cw * 2; s < sg.P.total; s += cw * (2 + r() * 2.5)) {
      const q = at(sg.P, s), d = Math.hypot(q.dx, q.dy) || 1, side = r() < 0.5 ? -1 : 1;
      m.push({ x: q.x - q.dy / d * cw * side, y: q.y + q.dx / d * cw * side, ch: r() < 0.5 ? "'" : ',' });
    }
    if (!sg.kids.length) { const q = at(sg.P, sg.P.total); m.push({ x: q.x, y: q.y, ch: '.' }); }
  });
  return m;
}
function dust(r, W, H, per) {
  const out = [], n = Math.round(W * H / per);
  for (let i = 0; i < n; i++) out.push({ x: r() * W, y: r() * H, ph: r() * TAU, sp: 0.2 + r() * 0.5, a: 0.08 + r() * 0.12 });
  return out;
}
function drawDust(g, D, t) { D.forEach((p) => g.dot(p.x + Math.sin(t * p.sp + p.ph) * 6, p.y + Math.cos(t * p.sp * 0.8 + p.ph) * 4, p.a)); }
/* a cell body; while it fires (glow > 0.4) the whole burst, ring, fill and halo, turns orange */
function soma(g, n, R) {
  const hot = n.glow > 0.4;
  g.arc(n.x, n.y, R, 0, TAU, hot ? 2 : 1, 5);
  const nx = Math.ceil(R / g.cw), ny = Math.ceil(R / g.ch);
  for (let gy = -ny; gy <= ny; gy++) for (let gx = -nx; gx <= nx; gx++) {
    if (Math.hypot(gx * g.cw, gy * g.ch) < R * 0.8) g.dot(n.x + gx * g.cw, n.y + gy * g.ch, 0.16 + n.glow * 0.7 + n.v * 0.25, hot);
  }
  g.put(n.x, n.y, '@', n.glow > 0.15 ? 2 : 1, 6);
  if (n.glow > 0.05) g.arc(n.x, n.y, R * (1.25 + (1 - n.glow) * 2.4), 0, TAU, hot ? 2 : 0, 2, '.', 2);
}
function spike(g, P, s) {
  const h = at(P, s);
  g.put(h.x, h.y, '@', 2, 8); g.glow(h.x, h.y, g.cw * 3, 0.5);
  for (let k = 1; k <= 6; k++) { const back = s - k * g.cw * 0.9; if (back > 0) { const q = at(P, back); g.put(q.x, q.y, k <= 2 ? '*' : '+', k <= 2 ? 2 : 1, 7); } }
}

/* ============ network: neurons firing at each other across synapses ============ */
function network(cfg) {
  const REFR = 2.0;
  function fire(st, n) {
    if (st.time - n.last < REFR) return;
    n.last = st.time; n.glow = 1; n.v = 0;
    st.edges.forEach((e) => { if (e.a === n.i) st.spikes.push({ e, s: 0, v: e.P.total / (1.0 + st.r() * 0.6) }); });
  }
  function arrive(st, e) {
    e.flash = 1;
    const px = -e.ty, py = e.tx;
    for (let k = 0; k < 6; k++) {
      const o = (st.r() - 0.5) * 3;
      st.ves.push({ x0: e.term.x, y0: e.term.y, x1: e.post.x + px * o * st.cw, y1: e.post.y + py * o * st.ch * 0.6, age: -k * 0.04, life: 0.45 + st.r() * 0.25 });
    }
    if (st.r() < st.p) st.pend.push({ t: st.time + 0.35, n: e.b });
  }
  function step(st, dt) {
    st.time += dt; const T = st.time;
    for (let i = st.pend.length - 1; i >= 0; i--) {
      const q = st.pend[i]; if (T < q.t) continue;
      st.pend.splice(i, 1); const n = st.nodes[q.n]; n.v += 1; n.glow = Math.max(n.glow, 0.3);
      if (n.v >= 0.95) fire(st, n);
    }
    for (let i = st.spikes.length - 1; i >= 0; i--) { const sp = st.spikes[i]; sp.s += sp.v * TRAVEL * dt; if (sp.s >= sp.e.P.total) { st.spikes.splice(i, 1); arrive(st, sp.e); } }
    for (let i = st.ves.length - 1; i >= 0; i--) { const v = st.ves[i]; v.age += dt; if (v.age > v.life) st.ves.splice(i, 1); }
    st.edges.forEach((e) => { e.flash = Math.max(0, e.flash - dt * 1.4); });
    st.nodes.forEach((n) => { n.v *= Math.exp(-dt * 0.5); n.glow = Math.max(0, n.glow - dt * 0.8); });
    if (T >= st.nextSeed) {
      fire(st, st.nodes[st.sources[Math.floor(st.r() * st.sources.length)]]);
      st.nextSeed = T + (st.spikes.length > 3 ? 4.5 : 2.2) + st.r() * 2.5;
    }
  }
  return {
    init(st, g) {
      const W = g.W, H = g.H, cw = g.cw, ch = g.ch, narrow = W < 560;
      const spec = (narrow && cfg.narrow) || cfg, r = rng(cfg.seed || 7);
      const R = clamp(Math.min(W, H) * (spec.somaR || 0.05), cw * 2.2, cw * 4.2);
      st.R = R; st.cw = cw; st.ch = ch; st.p = spec.p || 0.8; st.r = rng((cfg.seed || 7) + 101);
      const Ws = spec.aspect ? Math.min(W, H * spec.aspect) : W, ox = (W - Ws) / 2; // a wide strip keeps its scene compact and centred
      st.nodes = spec.nodes.map(([fx, fy], i) => ({ x: ox + fx * Ws, y: fy * H, v: 0, glow: 0, last: -99, segs: [], i }));
      st.nodes.forEach((n) => {
        const k = spec.dendrites || 5, base = r() * TAU;
        for (let j = 0; j < k; j++) {
          const a = base + j * TAU / k + (r() - 0.5) * 0.6;
          grow(r, n.x + Math.cos(a) * R * 1.05, n.y + Math.sin(a) * R * 1.05, a, R * (1.3 + r() * 1.0) * (spec.dlen || 1), 0, spec.depth || 2, n.segs, null);
        }
        n.marks = marks(r, n.segs, cw);
      });
      st.edges = spec.edges.map(([a, b], k) => {
        const A = st.nodes[a], B = st.nodes[b];
        let ux = B.x - A.x, uy = B.y - A.y; const d = Math.hypot(ux, uy) || 1; ux /= d; uy /= d;
        const side = k % 2 ? 1 : -1, rot = side * 0.55;
        const tx = Math.cos(rot) * -ux - Math.sin(rot) * -uy, ty = Math.sin(rot) * -ux + Math.cos(rot) * -uy; // from B toward the terminal
        const gap = Math.hypot(tx * cw * 2.2, ty * ch * 2);
        const post = { x: B.x + tx * R * 1.3, y: B.y + ty * R * 1.3 };
        const term = { x: post.x + tx * gap, y: post.y + ty * gap };
        const start = { x: A.x + ux * R * 1.15, y: A.y + uy * R * 1.15 };
        const bend = (spec.bend || 0.18) * side;
        const c = { x: (start.x + term.x) / 2 - uy * d * bend, y: (start.y + term.y) / 2 + ux * d * bend };
        const P = bez(start, c, term, 80);
        const ranvier = [];
        for (let s = cw * 5; s < P.total - cw * 3; s += Math.max(cw * 7, P.total / 7)) ranvier.push(at(P, s));
        return { a, b, P, term, post, tx, ty, flash: 0, ranvier };
      });
      st.sources = spec.sources || st.nodes.map((n) => n.i);
      st.dust = dust(r, W, H, 900);
      st.time = 0; st.spikes = []; st.ves = []; st.pend = []; st.nextSeed = 0.2; st.warm = false;
    },
    draw(g, st, t, dt) {
      if (!st.warm) { for (let k = 0; k < 150; k++) step(st, 1 / 30); st.warm = true; }
      if (dt > 0) step(st, dt);
      drawDust(g, st.dust, t);
      st.nodes.forEach((n) => {
        const hot = n.glow > 0.4; // a firing cell's dendrites burst orange with its body
        n.segs.forEach((sg) => drawPath(g, sg.P, hot ? 2 : 0, 1));
        n.marks.forEach((m) => g.put(m.x, m.y, m.ch, hot ? 2 : 0, 1));
      });
      st.edges.forEach((e) => {
        drawPath(g, e.P, 1, 2);
        e.ranvier.forEach((q) => g.put(q.x, q.y, '+', 1, 3));
        g.put(e.term.x, e.term.y, 'o', e.flash > 0.3 ? 2 : 1, 4); g.glow(e.term.x, e.term.y, g.cw * 2, 0.25 + e.flash * 0.4, e.flash > 0.3);
        const px = -e.ty, py = e.tx, hot = e.flash > 0.2;
        for (let k = -1; k <= 1; k++) g.put(e.post.x + px * k * g.cw * 1.2, e.post.y + py * k * g.ch * 0.9, slopeChar(px, py), hot ? 2 : 0, hot ? 6 : 3);
      });
      st.ves.forEach((v) => {
        if (v.age < 0) return; const f = ease(v.age / v.life);
        g.put(v.x0 + (v.x1 - v.x0) * f, v.y0 + (v.y1 - v.y0) * f, f < 0.6 ? 'o' : '.', 2, 7);
      });
      st.nodes.forEach((n) => soma(g, n, st.R));
      st.spikes.forEach((sp) => spike(g, sp.e.P, sp.s));
    },
  };
}

/* ============ axon: a spike jumping node to node along a myelinated axon ============ */
function axon() {
  return {
    init(st, g) {
      const W = g.W, H = g.H, cw = g.cw, r = rng(23), narrow = W < 560;
      const amp = H * 0.16, y0 = H * 0.55, x0 = W * 0.07, x1 = W * 0.86;
      const pts = [];
      for (let x = x0; x <= x1; x += 3) pts.push({ x, y: y0 + Math.sin((x - x0) / W * TAU * 1.2 + 0.4) * amp });
      st.P = measure(pts);
      st.soma = { x: x0 - cw * 3.2, y: pts[0].y, v: 0, glow: 0 };
      st.R = cw * 3;
      const gap = Math.max(cw * 7, W / (narrow ? 9 : 16));
      st.nodes = []; for (let s = gap * 0.6; s < st.P.total - cw * 2; s += gap) st.nodes.push(s);
      const end = at(st.P, st.P.total), xd = W * 0.94;
      st.terms = [-1, 0, 1].map((k) => {
        const tgt = { x: xd - cw * 2, y: end.y + k * g.ch * 2.4 };
        return { P: bez(end, { x: (end.x + tgt.x) / 2, y: end.y + k * g.ch * 0.6 }, tgt, 20), flash: 0 };
      });
      st.dend = []; grow(r, xd, 0, Math.PI / 2, H, 0, 0, st.dend, null);
      st.dendMarks = marks(r, st.dend, cw);
      st.dust = dust(r, W, H, 1100);
      st.spikes = []; st.next = 0.3; st.time = 0; st.r = rng(5);
    },
    draw(g, st, t, dt) {
      st.time += dt;
      const v = st.P.total / 1.7;
      if (st.time >= st.next) { st.spikes.push(0); st.soma.glow = 1; st.next = st.time + (st.r() < 0.35 ? 0.3 : 1.3 + st.r() * 1.2); }
      for (let i = st.spikes.length - 1; i >= 0; i--) {
        st.spikes[i] += v * TRAVEL * dt;
        if (st.spikes[i] >= st.P.total) { st.spikes.splice(i, 1); st.terms.forEach((T) => { T.flash = 1; }); }
      }
      st.soma.glow = Math.max(0, st.soma.glow - dt * 1.2);
      st.terms.forEach((T) => { T.flash = Math.max(0, T.flash - dt * 1.3); });
      drawDust(g, st.dust, t);
      drawPath(g, st.P, 1, 2, '=');
      st.nodes.forEach((s) => { const q = at(st.P, s); g.put(q.x, q.y, '+', 1, 3); });
      const hit = st.terms[0].flash > 0.4; // the target dendrite bursts orange when the spike lands
      st.dend.forEach((sg) => drawPath(g, sg.P, hit ? 2 : 0, 1));
      st.dendMarks.forEach((m) => g.put(m.x, m.y, m.ch, hit ? 2 : 0, 1));
      st.terms.forEach((T) => {
        drawPath(g, T.P, 1, 2);
        const e = at(T.P, T.P.total); g.put(e.x, e.y, 'o', T.flash > 0.3 ? 2 : 1, 4);
        if (T.flash > 0) for (let k = 1; k <= 2; k++) g.put(e.x + k * g.cw * 0.9 * (1.3 - T.flash), e.y, '.', 2, 5);
      });
      soma(g, st.soma, st.R);
      // saltatory conduction: the spike shows at the last node it reached, with an afterglow behind it
      st.spikes.forEach((s) => {
        let k = -1; for (let i = 0; i < st.nodes.length; i++) if (st.nodes[i] <= s) k = i;
        if (k < 0) return;
        const q = at(st.P, st.nodes[k]); g.put(q.x, q.y, '@', 2, 8); g.glow(q.x, q.y, g.cw * 3.2, 0.55, true);
        if (k > 0) { const p = at(st.P, st.nodes[k - 1]); g.put(p.x, p.y, '*', 2, 7); }
      });
    },
  };
}

/* ============ synapses: a row of synapses on one dendrite, firing on their own and in volleys ============ */
function synapses() {
  return {
    init(st, g) {
      const W = g.W, H = g.H, cw = g.cw, ch = g.ch, r = rng(53), narrow = W < 560;
      const yd = (x) => H * 0.5 + Math.sin(x / W * TAU * 0.9 + 0.5) * H * 0.07;
      const pts = []; for (let x = -cw; x <= W + cw; x += 3) pts.push({ x, y: yd(x) });
      st.D = measure(pts); st.yd = yd;
      const K = narrow ? 4 : Math.max(5, Math.round(W / 150));
      st.syn = [];
      for (let k = 0; k < K; k++) {
        const x = (k + 0.5) / K * W + (r() - 0.5) * W / K * 0.3, side = k % 2 ? 1 : -1, y0 = yd(x);
        const cap = { x, y: y0 + side * ch }, bout = { x, y: y0 + side * ch * 3 };
        const from = { x: x + (r() - 0.5) * W / K * 0.9, y: side < 0 ? -ch : H + ch };
        const P = bez(from, { x: (from.x + x) / 2 + (r() - 0.5) * 40, y: (from.y + bout.y) / 2 }, bout, 30);
        st.syn.push({ x, cap, bout, P, next: 0.2 + r() * 2.5, spikes: [], flash: 0 });
      }
      st.waves = []; st.ves = []; st.time = 0; st.r = rng(17); st.volley = 3 + st.r() * 2;
      st.dust = dust(r, W, H, 1200);
    },
    draw(g, st, t, dt) {
      const cw = g.cw, W = g.W;
      st.time += dt; const T = st.time;
      if (T >= st.volley) { // now and then every synapse fires together
        st.syn.forEach((S) => { S.next = Math.min(S.next, T + st.r() * 0.25); });
        st.volley = T + 5 + st.r() * 4;
      }
      st.syn.forEach((S) => {
        if (T >= S.next) { S.spikes.push(0); S.next = T + 0.9 + st.r() * 2.2; }
        for (let i = S.spikes.length - 1; i >= 0; i--) {
          S.spikes[i] += S.P.total / 0.75 * TRAVEL * dt;
          if (S.spikes[i] >= S.P.total) {
            S.spikes.splice(i, 1); S.flash = 1;
            for (let k = 0; k < 4; k++) st.ves.push({ x0: S.bout.x + (st.r() - 0.5) * cw * 2, y0: S.bout.y, x1: S.cap.x + (st.r() - 0.5) * cw * 2, y1: S.cap.y, age: -k * 0.04, life: 0.3 });
            st.waves.push({ x: S.x, age: 0 });
          }
        }
        S.flash = Math.max(0, S.flash - dt * 1.5);
      });
      for (let i = st.waves.length - 1; i >= 0; i--) { st.waves[i].age += dt; if (st.waves[i].age > 1.6) st.waves.splice(i, 1); }
      for (let i = st.ves.length - 1; i >= 0; i--) { st.ves[i].age += dt; if (st.ves[i].age > st.ves[i].life) st.ves.splice(i, 1); }

      drawDust(g, st.dust, t);
      drawPath(g, st.D, 1, 2, '=');
      st.waves.forEach((w) => { // the response spreads both ways along the dendrite and fades
        const a = 1 - w.age / 1.6;
        [-1, 1].forEach((d) => {
          const x = w.x + d * W * 0.3 * w.age, y = st.yd(x);
          g.glow(x, y, cw * 3, 0.5 * a, a > 0.35); if (a > 0.35) g.put(x, y, '#', 2, 6);
        });
      });
      st.syn.forEach((S) => {
        drawPath(g, S.P, 1, 2);
        const hot = S.flash > 0.25, L = hot ? 2 : 1;
        g.put(S.bout.x - cw, S.bout.y, '(', L, 5); g.put(S.bout.x, S.bout.y, 'o', L, 5); g.put(S.bout.x + cw, S.bout.y, ')', L, 5);
        for (let k = -1; k <= 1; k++) g.put(S.cap.x + k * cw, S.cap.y, '-', hot ? 2 : 1, 5);
        S.spikes.forEach((s) => spike(g, S.P, s));
      });
      st.ves.forEach((v) => { if (v.age < 0) return; const f = ease(v.age / v.life); g.put(v.x0 + (v.x1 - v.x0) * f, v.y0 + (v.y1 - v.y0) * f, '.', 2, 7); });
    },
  };
}

/* ============ brain3d: a cluster of neurons in 3D, turning slowly while it fires ============ */
const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};
function randDir(r) { const z = r() * 2 - 1, th = r() * TAU, s = Math.sqrt(1 - z * z); return [s * Math.cos(th), z, s * Math.sin(th)]; }
function brain3d() {
  const REFR = 1.6, CAM = 3.4, LIGHT = v3.norm([-0.45, -0.55, 0.7]);
  const near = (z) => clamp((z + 1) / 2, 0, 1); // 0 at the back of the cluster, 1 at the front
  const layerOf = (z) => (near(z) > 0.6 ? 1 : 0);
  const priOf = (z) => 1 + Math.round(near(z) * 10); // nearer things draw over farther ones
  function project(st, p) {
    const x1 = p[0] * st.ca + p[2] * st.sa, z1 = -p[0] * st.sa + p[2] * st.ca;
    const y1 = p[1] * st.cb - z1 * st.sb, z2 = p[1] * st.sb + z1 * st.cb, k = CAM / (CAM - z2);
    return { x: st.cx + x1 * st.S * k, y: st.cy + y1 * st.S * k, z: z2, k };
  }
  function seg(g, a, b, layer, pri) {
    const dx = b.x - a.x, dy = b.y - a.y, c = slopeChar(dx, dy);
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx) / g.cw, Math.abs(dy) / g.ch) * 1.3));
    for (let k = 0; k <= n; k++) g.put(a.x + dx * k / n, a.y + dy * k / n, c, layer, pri);
  }
  function along(e, s) {
    const c = e.cum; if (s <= 0) return e.pts[0]; if (s >= e.total) return e.pts[e.pts.length - 1];
    let lo = 0, hi = c.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] < s) lo = m; else hi = m; }
    const f = (s - c[lo]) / ((c[hi] - c[lo]) || 1), a = e.pts[lo], b = e.pts[hi];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  }
  function fire(st, n) {
    if (st.time - n.last < REFR) return;
    n.last = st.time; n.glow = 1; n.v = 0;
    st.edges.forEach((e) => { if (e.a === n.i) st.spikes.push({ e, s: 0, v: e.total / (0.9 + st.r() * 0.5) }); });
  }
  function step(st, dt) {
    st.time += dt; const T = st.time;
    for (let i = st.pend.length - 1; i >= 0; i--) {
      const q = st.pend[i]; if (T < q.t) continue;
      st.pend.splice(i, 1); const n = st.nodes[q.n]; n.v += 1; n.glow = Math.max(n.glow, 0.3); if (n.v >= 0.95) fire(st, n);
    }
    for (let i = st.spikes.length - 1; i >= 0; i--) {
      const sp = st.spikes[i]; sp.s += sp.v * BRAIN_TRAVEL * dt;
      if (sp.s < sp.e.total) continue;
      st.spikes.splice(i, 1); const e = sp.e; e.flash = 1;
      for (let k = 0; k < 5; k++) st.ves.push({ a: e.term, b: v3.add(e.post, v3.mul(randDir(st.r), st.rs * 0.6)), age: -k * 0.03, life: 0.35 + st.r() * 0.2 });
      if (st.r() < st.p) st.pend.push({ t: T + 0.3, n: e.b });
    }
    for (let i = st.ves.length - 1; i >= 0; i--) { st.ves[i].age += dt; if (st.ves[i].age > st.ves[i].life) st.ves.splice(i, 1); }
    st.edges.forEach((e) => { e.flash = Math.max(0, e.flash - dt * 1.5); });
    st.nodes.forEach((n) => { n.v *= Math.exp(-dt * 0.5); n.glow = Math.max(0, n.glow - dt * 0.8); });
    if (T >= st.nextSeed) { fire(st, st.nodes[Math.floor(st.r() * st.nodes.length)]); st.nextSeed = T + 0.45 + st.r() * 0.8; }
  }
  return {
    interact(host, st, repaint) {
      host.classList.add('hm-ascii--drag');
      let id = null, lx = 0, ly = 0, lt = 0;
      host.addEventListener('pointerdown', (e) => {
        id = e.pointerId; lx = e.clientX; ly = e.clientY; lt = performance.now();
        st.dragging = true; st.vy = 0; host.classList.add('is-dragging');
        try { host.setPointerCapture(id); } catch (err) { /* capture is optional */ }
      });
      host.addEventListener('pointermove', (e) => {
        if (e.pointerId !== id) return;
        const now = performance.now(), dx = e.clientX - lx, dy = e.clientY - ly, secs = Math.max(8, now - lt) / 1000;
        lx = e.clientX; ly = e.clientY; lt = now;
        st.yaw = (st.yaw || 0) + dx * 0.009;
        st.pitch = clamp((st.pitch === undefined ? 0.3 : st.pitch) - dy * 0.009, -1.2, 1.2);
        st.vy = clamp(dx * 0.009 / secs, -6, 6);
        repaint();
      });
      const end = (e) => { if (e.pointerId !== id) return; id = null; st.dragging = false; host.classList.remove('is-dragging'); };
      host.addEventListener('pointerup', end); host.addEventListener('pointercancel', end);
    },
    init(st, g) {
      const W = g.W, H = g.H, narrow = W < 560, r = rng(19), N = narrow ? 9 : 12;
      st.S = Math.min(W * 0.42, H * 0.44); st.cx = W / 2; st.cy = H / 2; st.rs = 0.105; st.p = 0.5; st.r = rng(61);
      st.nodes = [];
      for (let tries = 0; st.nodes.length < N && tries < 4000; tries++) {
        const p = [r() * 2 - 1, (r() * 2 - 1) * 0.8, r() * 2 - 1];
        if (v3.len(p) > 1) continue;
        if (st.nodes.every((q) => v3.len(v3.sub(q.p, p)) > 0.48)) st.nodes.push({ p, i: st.nodes.length, v: 0, glow: 0, last: -99, dend: [] });
      }
      st.nodes.forEach((n) => {
        for (let j = 0; j < 5; j++) {
          const d = randDir(r), a = v3.add(n.p, v3.mul(d, st.rs)), b = v3.add(a, v3.mul(d, 0.12 + r() * 0.1));
          n.dend.push([a, b]);
          for (let s = 0; s < 2; s++) if (r() < 0.75) { const d2 = v3.norm(v3.add(d, v3.mul(randDir(r), 0.8))); n.dend.push([b, v3.add(b, v3.mul(d2, 0.07 + r() * 0.06))]); }
        }
      });
      st.edges = [];
      st.nodes.forEach((A) => {
        const near2 = st.nodes.filter((B) => B !== A).sort((x, y) => v3.len(v3.sub(x.p, A.p)) - v3.len(v3.sub(y.p, A.p))).slice(0, 2);
        near2.forEach((B) => {
          const d = v3.len(v3.sub(B.p, A.p)), u = v3.norm(v3.sub(B.p, A.p));
          const tdir = v3.norm(v3.add(v3.mul(u, -1), v3.mul(randDir(r), 0.7)));
          const post = v3.add(B.p, v3.mul(tdir, st.rs * 1.15)), term = v3.add(B.p, v3.mul(tdir, st.rs * 2.1));
          const start = v3.add(A.p, v3.mul(u, st.rs * 1.1)), c = v3.add(v3.mul(v3.add(start, term), 0.5), v3.mul(randDir(r), 0.2 * d));
          const pts = [], cum = [0];
          for (let k = 0; k <= 36; k++) {
            const t = k / 36, w = 1 - t;
            pts.push([0, 1, 2].map((i) => w * w * start[i] + 2 * w * t * c[i] + t * t * term[i]));
            if (k) cum.push(cum[k - 1] + v3.len(v3.sub(pts[k], pts[k - 1])));
          }
          st.edges.push({ a: A.i, b: B.i, pts, cum, total: cum[cum.length - 1], term, post, flash: 0 });
        });
      });
      st.dust = []; for (let i = 0; i < (narrow ? 60 : 100); i++) st.dust.push(v3.mul(randDir(r), 1.1 + r() * 0.6));
      st.time = 0; st.spikes = []; st.ves = []; st.pend = []; st.nextSeed = 0.1; st.warm = false;
    },
    draw(g, st, t, dt) {
      if (!st.warm) { for (let k = 0; k < 150; k++) step(st, 1 / 30); st.warm = true; }
      if (dt > 0) step(st, dt);
      // it turns on its own; a drag turns it by hand and a flick keeps it spinning for a moment
      if (st.yaw === undefined) { st.yaw = 0; st.pitch = 0.3; st.vy = 0; }
      if (!st.dragging && dt > 0) { st.yaw += (0.22 + st.vy) * dt; st.vy *= Math.exp(-dt * 1.5); }
      st.ca = Math.cos(st.yaw); st.sa = Math.sin(st.yaw); st.cb = Math.cos(st.pitch); st.sb = Math.sin(st.pitch);
      const cw = g.cw, ch = g.ch;
      st.dust.forEach((p) => { const q = project(st, p); g.dot(q.x, q.y, 0.06 + 0.2 * near(q.z)); });
      st.nodes.forEach((n) => n.dend.forEach(([a, b]) => {
        const pa = project(st, a), pb = project(st, b), z = (pa.z + pb.z) / 2;
        seg(g, pa, pb, n.glow > 0.4 ? 2 : 0, priOf(z)); // a firing cell's dendrites burst orange
      }));
      st.edges.forEach((e) => {
        const scr = e.pts.map((p) => project(st, p));
        for (let k = 1; k < scr.length; k++) { const z = (scr[k].z + scr[k - 1].z) / 2; seg(g, scr[k - 1], scr[k], layerOf(z), priOf(z)); }
        const q = project(st, e.term);
        g.put(q.x, q.y, 'o', e.flash > 0.3 ? 2 : layerOf(q.z), priOf(q.z) + 1);
        if (e.flash > 0) g.glow(q.x, q.y, cw * 2.5, 0.4 * e.flash, e.flash > 0.3);
      });
      // cell bodies: lit spheres, the character picked by how much light each point faces
      st.nodes.forEach((n) => {
        const c = project(st, n.p), R = st.rs * st.S * c.k, nf = near(c.z), pri = priOf(c.z) + 2;
        const nx = Math.ceil(R / cw), ny = Math.ceil(R / ch);
        for (let gy = -ny; gy <= ny; gy++) for (let gx = -nx; gx <= nx; gx++) {
          const ux = gx * cw / R, uy = gy * ch / R, d2 = ux * ux + uy * uy; if (d2 > 1) continue;
          const uz = Math.sqrt(1 - d2), lam = Math.max(0, ux * LIGHT[0] + uy * LIGHT[1] + uz * LIGHT[2]);
          let v = (0.15 + 0.85 * lam) * (0.55 + 0.45 * nf); v = Math.min(1, v + n.glow * 0.5);
          g.put(c.x + gx * cw, c.y + gy * ch, RAMP[1 + Math.round(v * (RAMP.length - 2))], n.glow > 0.35 ? 2 : nf > 0.45 ? 1 : 0, pri);
        }
        if (n.glow > 0.05) g.arc(c.x, c.y, R * (1.4 + (1 - n.glow) * 2), 0, TAU, n.glow > 0.4 ? 2 : 0, 1, '.', 2);
      });
      st.ves.forEach((v) => {
        if (v.age < 0) return; const f = ease(v.age / v.life);
        const q = project(st, v3.add(v.a, v3.mul(v3.sub(v.b, v.a), f)));
        g.put(q.x, q.y, f < 0.6 ? 'o' : '.', 2, 40);
      });
      st.spikes.forEach((sp) => {
        const h = project(st, along(sp.e, sp.s));
        g.put(h.x, h.y, '@', 2, 50); g.glow(h.x, h.y, cw * 3, 0.5);
        for (let k = 1; k <= 4; k++) {
          if (sp.s - k * 0.035 <= 0) break;
          const q = project(st, along(sp.e, sp.s - k * 0.035)); g.put(q.x, q.y, k <= 2 ? '*' : '+', k <= 2 ? 2 : 1, 45);
        }
      });
    },
  };
}

/* ============ arbor: inputs travel in along the dendrites until the cell fires ============ */
function arbor() {
  return {
    init(st, g) {
      const W = g.W, H = g.H, cw = g.cw, r = rng(77), narrow = W < 560;
      st.n = { x: W * (narrow ? 0.72 : 0.66), y: H * 0.52, v: 0, glow: 0 };
      st.R = clamp(H * 0.12, cw * 2.4, cw * 4);
      st.segs = [];
      const k = narrow ? 4 : 5, L = Math.min(st.n.x * 0.42, H * 1.5);
      for (let j = 0; j < k; j++) {
        const a = Math.PI + (j - (k - 1) / 2) * 0.48 + (r() - 0.5) * 0.15;
        grow(r, st.n.x + Math.cos(a) * st.R, st.n.y + Math.sin(a) * st.R * 0.9, a, L * (0.8 + r() * 0.3), 0, 3, st.segs, null);
      }
      // a few short basal dendrites on the far side
      [-0.9, 0.9].forEach((d) => grow(r, st.n.x + Math.cos(d) * st.R, st.n.y + Math.sin(d) * st.R, d, H * 0.35, 1, 2, st.segs, null));
      st.tips = st.segs.filter((s) => !s.kids.length);
      st.marks = marks(r, st.segs, cw);
      st.axon = bez({ x: st.n.x + st.R * 1.1, y: st.n.y }, { x: (st.n.x + W) / 2, y: st.n.y - H * 0.2 }, { x: W + cw * 2, y: st.n.y + H * 0.1 }, 30);
      st.sig = []; st.out = []; st.next = 0.2; st.time = 0; st.r = rng(3);
      st.dust = dust(r, W, H, 1100);
    },
    draw(g, st, t, dt) {
      st.time += dt;
      if (st.time >= st.next) {
        const tip = st.tips[Math.floor(st.r() * st.tips.length)], chain = [];
        for (let s = tip; s; s = s.parent) chain.push(s);
        st.sig.push({ chain, s: 0, total: chain.reduce((a, c) => a + c.P.total, 0) });
        st.next = st.time + 0.35 + st.r() * 0.6;
      }
      for (let i = st.sig.length - 1; i >= 0; i--) {
        const S = st.sig[i]; S.s += S.total / 1.4 * TRAVEL * dt;
        if (S.s >= S.total) {
          st.sig.splice(i, 1); st.n.v += 0.22; st.n.glow = Math.max(st.n.glow, 0.25);
          if (st.n.v >= 1) { st.n.v = 0; st.n.glow = 1; st.out.push(0); }
        }
      }
      for (let i = st.out.length - 1; i >= 0; i--) { st.out[i] += st.axon.total / 0.9 * TRAVEL * dt; if (st.out[i] > st.axon.total) st.out.splice(i, 1); }
      st.n.v *= Math.exp(-dt * 0.12); st.n.glow = Math.max(0, st.n.glow - dt * 0.9);

      drawDust(g, st.dust, t);
      const hot = st.n.glow > 0.4; // firing: the dendrites burst orange with the body
      st.segs.forEach((sg) => drawPath(g, sg.P, hot ? 2 : 0, 1));
      st.marks.forEach((m) => g.put(m.x, m.y, m.ch, hot ? 2 : 0, 1));
      drawPath(g, st.axon, 1, 2);
      soma(g, st.n, st.R);
      st.sig.forEach((S) => { // walk from the tip back toward the soma
        let rem = S.s;
        for (const sg of S.chain) {
          if (rem <= sg.P.total) { const q = at(sg.P, sg.P.total - rem); g.put(q.x, q.y, '*', 2, 7); g.glow(q.x, q.y, g.cw * 2.2, 0.35); break; }
          rem -= sg.P.total;
        }
      });
      st.out.forEach((s) => spike(g, st.axon, s));
    },
  };
}

const PIECES = {
  network: () => network({
    seed: 11,
    nodes: [[0.14, 0.3], [0.5, 0.17], [0.85, 0.34], [0.3, 0.76], [0.7, 0.8]],
    edges: [[0, 1], [1, 2], [2, 4], [4, 3], [3, 0], [1, 3], [0, 4]],
    sources: [0, 1],
    narrow: {
      nodes: [[0.2, 0.2], [0.8, 0.22], [0.5, 0.52], [0.2, 0.83], [0.8, 0.8]],
      edges: [[0, 2], [1, 2], [2, 3], [2, 4], [3, 0], [4, 1]],
      sources: [0, 1], somaR: 0.06, dlen: 0.9,
    },
  }),
  pair: () => network({
    seed: 29,
    nodes: [[0.12, 0.5], [0.5, 0.42], [0.88, 0.55]],
    edges: [[0, 1], [1, 2], [2, 1]],
    sources: [0, 2], somaR: 0.12, dendrites: 5, dlen: 1.25, bend: 0.14, aspect: 4.6,
  }),
  axon,
  synapses,
  brain3d,
  arbor,
};

/* runs a piece at ~30 fps while it is on screen; one still frame under reduced motion.
   Returns a function that stops it. */
export function mountArt(host, name) {
  const mk = PIECES[name]; if (!mk || !host) return () => {};
  const piece = mk(), g = new Grid(host), st = {};
  let on = false, t0 = performance.now(), last = 0, lastDraw = 0, w0 = -1, h0 = -1, raf = 0, dead = false, rz = 0;
  const fit = () => { g.fit(); w0 = g.W; h0 = g.H; piece.init(st, g); };
  const paint = (t, dt) => { g.clear(); piece.draw(g, st, t, dt); g.render(); };
  const frame = (now) => {
    if (dead) return;
    if (now - lastDraw >= 32) { const t = (now - t0) / 1000 * RATE, dt = Math.min(0.1, t - last); last = t; lastDraw = now; paint(t, dt); }
    if (on) raf = requestAnimationFrame(frame);
  };
  fit(); paint(reduce ? 30 : 0, 0);
  // pieces that can be handled (brain3d is dragged to turn it); repaint by hand when the loop is not running
  if (piece.interact) piece.interact(host, st, () => { if (!on) paint(reduce ? 30 : last, 0); });
  const onResize = () => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      const b = host.getBoundingClientRect(); if (b.width === w0 && b.height === h0) return;
      fit(); paint(last, 0);
    }, 120);
  };
  window.addEventListener('resize', onResize);
  let io = null;
  if (!reduce && 'IntersectionObserver' in window) {
    io = new IntersectionObserver((es) => {
      es.forEach((e) => {
        const was = on; on = e.isIntersecting;
        if (on && !was) { t0 = performance.now() - last * 1000 / RATE; lastDraw = 0; raf = requestAnimationFrame(frame); }
      });
    }, { threshold: 0.05 });
    io.observe(host);
  }
  return () => { dead = true; on = false; cancelAnimationFrame(raf); clearTimeout(rz); window.removeEventListener('resize', onResize); if (io) io.disconnect(); host.textContent = ''; };
}
