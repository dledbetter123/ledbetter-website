/* Live ASCII art of synapses for the home page: green type on black, no dependencies.
   The engine is ported from the Messier Labs site's art (corticalml.com, art.js): each piece draws
   into a character grid (density plus explicit characters) rendered as three <pre> layers
   (dim green, green, bright green), about 30 times a second and only while on screen.
   Pieces: network (hero), axon, cleft, arbor, pair (section openers). */

const TAU = Math.PI * 2;
const RAMP = ' .:-=+*#%@';
const SPLIT = 4; // ramp index below SPLIT renders dim
const RATE = 1;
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
  this.d = new Float32Array(n); this.o = new Array(n); this.ol = new Uint8Array(n); this.op = new Uint8Array(n);
};
Grid.prototype.clear = function () { this.d.fill(0); this.op.fill(0); };
Grid.prototype.idx = function (x, y) {
  const c = Math.floor(x / this.cw), r = Math.floor(y / this.ch);
  return c < 0 || r < 0 || c >= this.cols || r >= this.rows ? -1 : r * this.cols + c;
};
Grid.prototype.dot = function (x, y, a) { const i = this.idx(x, y); if (i >= 0) this.d[i] += a; };
/* an explicit character: layer 2 = bright, 1 = green, 0 = dim; higher priority wins */
Grid.prototype.put = function (x, y, ch, layer, pri) {
  const i = this.idx(x, y); if (i < 0 || pri < this.op[i]) return;
  this.o[i] = ch; this.ol[i] = layer; this.op[i] = pri;
};
/* a name with a blank margin around it, so it reads above the tissue */
Grid.prototype.label = function (x, y, s, layer, pri) {
  for (let dy = -1; dy <= 1; dy++) for (let k = -1; k <= s.length; k++) {
    const ch = dy === 0 && k >= 0 && k < s.length ? s[k] : ' ';
    if (ch === ' ') {
      const i = this.idx(x + k * this.cw, y + dy * this.ch);
      if (i >= 0 && this.op[i] < pri) { this.o[i] = ' '; this.ol[i] = 0; this.op[i] = pri - 1 || 1; }
    } else this.put(x + k * this.cw, y, ch, layer, pri);
  }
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
Grid.prototype.glow = function (x, y, rad, a) {
  const cw = this.cw, ch = this.ch, nx = Math.ceil(rad / cw), ny = Math.ceil(rad / ch);
  for (let gy = -ny; gy <= ny; gy++) for (let gx = -nx; gx <= nx; gx++) {
    const d = Math.hypot(gx * cw, gy * ch); if (d < rad) this.dot(x + gx * cw, y + gy * ch, a * (1 - d / rad));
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
        const k = Math.round((1 - Math.exp(-v * K)) * top); ch = RAMP[k]; layer = k >= SPLIT ? 1 : 0;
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
function placeLabel(g, x, y, s) {
  return { x: clamp(x, g.cw, g.W - (s.length + 1) * g.cw), y: clamp(y, g.ch * 1.2, g.H - g.ch * 1.2), s };
}
function soma(g, n, R) {
  g.arc(n.x, n.y, R, 0, TAU, 1, 5);
  const nx = Math.ceil(R / g.cw), ny = Math.ceil(R / g.ch);
  for (let gy = -ny; gy <= ny; gy++) for (let gx = -nx; gx <= nx; gx++) {
    if (Math.hypot(gx * g.cw, gy * g.ch) < R * 0.8) g.dot(n.x + gx * g.cw, n.y + gy * g.ch, 0.16 + n.glow * 0.7 + n.v * 0.25);
  }
  g.put(n.x, n.y, '@', n.glow > 0.15 ? 2 : 1, 6);
  if (n.glow > 0.05) g.arc(n.x, n.y, R * (1.25 + (1 - n.glow) * 2.4), 0, TAU, 0, 2, '.', 2);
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
    for (let i = st.spikes.length - 1; i >= 0; i--) { const sp = st.spikes[i]; sp.s += sp.v * dt; if (sp.s >= sp.e.P.total) { st.spikes.splice(i, 1); arrive(st, sp.e); } }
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
      st.labels = (spec.labels || []).map((L) => {
        if (L.node !== undefined) { const n = st.nodes[L.node]; return placeLabel(g, n.x + R * 1.5, n.y - R * 1.3, L.t); }
        if (L.term !== undefined) { const e = st.edges[L.term]; return placeLabel(g, e.term.x - L.t.length * cw / 2, e.term.y - ch * 2, L.t); }
        if (L.edge !== undefined) {
          const e = st.edges[L.edge], q = at(e.P, e.P.total * (L.at || 0.5)), d = Math.hypot(q.dx, q.dy) || 1;
          return placeLabel(g, q.x - q.dy / d * ch * 1.6 - L.t.length * cw / 2, q.y + q.dx / d * ch * 1.6, L.t);
        }
        const n = st.nodes[L.dend], tips = n.segs.filter((s) => !s.kids.length), tip = at(tips[0].P, tips[0].P.total);
        return placeLabel(g, tip.x - L.t.length * cw / 2, tip.y + ch * 1.5, L.t);
      });
      st.dust = dust(r, W, H, 900);
      st.time = 0; st.spikes = []; st.ves = []; st.pend = []; st.nextSeed = 0.2; st.warm = false;
    },
    draw(g, st, t, dt) {
      if (!st.warm) { for (let k = 0; k < 150; k++) step(st, 1 / 30); st.warm = true; }
      if (dt > 0) step(st, dt);
      drawDust(g, st.dust, t);
      st.nodes.forEach((n) => {
        const hot = n.glow > 0.4;
        n.segs.forEach((sg) => drawPath(g, sg.P, hot && sg.depth < 2 ? 1 : 0, 1));
        n.marks.forEach((m) => g.put(m.x, m.y, m.ch, 0, 1));
      });
      st.edges.forEach((e) => {
        drawPath(g, e.P, 1, 2);
        e.ranvier.forEach((q) => g.put(q.x, q.y, '+', 1, 3));
        g.put(e.term.x, e.term.y, 'o', e.flash > 0.3 ? 2 : 1, 4); g.glow(e.term.x, e.term.y, g.cw * 2, 0.25 + e.flash * 0.4);
        const px = -e.ty, py = e.tx, hot = e.flash > 0.2;
        for (let k = -1; k <= 1; k++) g.put(e.post.x + px * k * g.cw * 1.2, e.post.y + py * k * g.ch * 0.9, slopeChar(px, py), hot ? 2 : 0, hot ? 6 : 3);
      });
      st.ves.forEach((v) => {
        if (v.age < 0) return; const f = ease(v.age / v.life);
        g.put(v.x0 + (v.x1 - v.x0) * f, v.y0 + (v.y1 - v.y0) * f, f < 0.6 ? 'o' : '.', 2, 7);
      });
      st.nodes.forEach((n) => soma(g, n, st.R));
      st.spikes.forEach((sp) => spike(g, sp.e.P, sp.s));
      st.labels.forEach((L) => g.label(L.x, L.y, L.s, 1, 9));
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
      st.labels = narrow
        ? [placeLabel(g, W * 0.36, y0 - amp - g.ch * 1.6, 'MYELIN')]
        : [placeLabel(g, W * 0.12, y0 + amp + g.ch * 1.2, 'AXON'), placeLabel(g, W * 0.38, y0 - amp - g.ch * 1.6, 'MYELIN'), placeLabel(g, W * 0.6, y0 + amp + g.ch * 1.6, 'NODE OF RANVIER')];
      st.spikes = []; st.next = 0.3; st.time = 0; st.r = rng(5);
    },
    draw(g, st, t, dt) {
      st.time += dt;
      const v = st.P.total / 1.7;
      if (st.time >= st.next) { st.spikes.push(0); st.soma.glow = 1; st.next = st.time + (st.r() < 0.35 ? 0.3 : 1.3 + st.r() * 1.2); }
      for (let i = st.spikes.length - 1; i >= 0; i--) {
        st.spikes[i] += v * dt;
        if (st.spikes[i] >= st.P.total) { st.spikes.splice(i, 1); st.terms.forEach((T) => { T.flash = 1; }); }
      }
      st.soma.glow = Math.max(0, st.soma.glow - dt * 1.2);
      st.terms.forEach((T) => { T.flash = Math.max(0, T.flash - dt * 1.3); });
      drawDust(g, st.dust, t);
      drawPath(g, st.P, 1, 2, '=');
      st.nodes.forEach((s) => { const q = at(st.P, s); g.put(q.x, q.y, '+', 1, 3); });
      st.dend.forEach((sg) => drawPath(g, sg.P, st.terms[0].flash > 0.4 ? 1 : 0, 1));
      st.dendMarks.forEach((m) => g.put(m.x, m.y, m.ch, 0, 1));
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
        const q = at(st.P, st.nodes[k]); g.put(q.x, q.y, '@', 2, 8); g.glow(q.x, q.y, g.cw * 3.2, 0.55);
        if (k > 0) { const p = at(st.P, st.nodes[k - 1]); g.put(p.x, p.y, '*', 2, 7); }
      });
      st.labels.forEach((L) => g.label(L.x, L.y, L.s, 1, 9));
    },
  };
}

/* ============ cleft: vesicles release transmitter across the synaptic cleft ============ */
function cleft() {
  return {
    init(st, g) {
      const W = g.W, H = g.H, cw = g.cw, ch = g.ch, r = rng(41), narrow = W < 560;
      const gap = Math.max(cw * 6, Math.min(W * 0.06, cw * 9)), cx = W * (narrow ? 0.52 : 0.46);
      st.Rd = H * 0.4; st.mid = H * 0.5;
      st.dome = { x: cx - gap / 2 - st.Rd, y: st.mid };
      st.mx = cx + gap / 2; // postsynaptic membrane
      st.ves = [];
      for (let i = 0; i < 40 && st.ves.length < (narrow ? 9 : 13); i++) {
        const a = (r() - 0.5) * 2.4, d = st.Rd * (0.25 + r() * 0.6);
        const p = { x: st.dome.x + Math.cos(a) * d, y: st.dome.y + Math.sin(a) * d * 0.95, ph: r() * TAU };
        if (st.ves.every((q) => Math.abs(q.x - p.x) > cw * 2 || Math.abs(q.y - p.y) > ch * 1.2)) st.ves.push(p);
      }
      st.receptors = []; for (let k = -2; k <= 2; k++) st.receptors.push({ y: st.mid + k * ch * 1.6, hot: 0 });
      st.tx = []; st.epsp = []; st.time = 0; st.next = 0.4; st.r = rng(9); st.spike = null; st.fuse = null;
      st.dust = dust(r, W, H, 1300);
      st.labels = [placeLabel(g, cx - 7 * cw, ch * 1.1, 'SYNAPTIC CLEFT'), placeLabel(g, st.mx + cw * 4, st.mid + st.Rd * 0.55, 'RECEPTORS')];
      if (!narrow) st.labels.push(placeLabel(g, st.dome.x - st.Rd * 2.6, st.mid + st.Rd * 0.75, 'VESICLES'));
    },
    draw(g, st, t, dt) {
      const cw = g.cw, ch = g.ch, W = g.W;
      st.time += dt;
      if (st.time >= st.next && !st.spike) st.spike = { x: 0 };
      if (st.spike) {
        st.spike.x += W * 0.55 * dt;
        if (st.spike.x >= st.dome.x) { // release: a docked vesicle fuses and empties into the cleft
          st.spike = null; st.next = st.time + 1.6 + st.r() * 1.2;
          const a = (st.r() - 0.5) * 1.2, fx = st.dome.x + Math.cos(a) * st.Rd, fy = st.dome.y + Math.sin(a) * st.Rd;
          st.fuse = { x: fx, y: fy, age: 0 };
          for (let k = 0; k < 16; k++) st.tx.push({ x: fx, y: fy, vy: (st.r() - 0.5) * 60, vx: 30 + st.r() * 50, age: 0 });
        }
      }
      for (let i = st.tx.length - 1; i >= 0; i--) {
        const p = st.tx[i]; p.age += dt;
        p.x += (p.vx + (st.r() - 0.5) * 80) * dt; p.y += (p.vy + (st.r() - 0.5) * 120) * dt;
        if (p.x >= st.mx - cw * 1.2) { // binds to the nearest receptor, or is cleared
          let best = null; st.receptors.forEach((R) => { if (!best || Math.abs(R.y - p.y) < Math.abs(best.y - p.y)) best = R; });
          if (best && Math.abs(best.y - p.y) < ch * 1.5) { best.hot = 1; if (!st.epsp.length) st.epsp.push({ x: st.mx + cw }); }
          st.tx.splice(i, 1);
        } else if (p.age > 2.5) st.tx.splice(i, 1);
      }
      st.receptors.forEach((R) => { R.hot = Math.max(0, R.hot - dt * 1.5); });
      for (let i = st.epsp.length - 1; i >= 0; i--) { st.epsp[i].x += W * 0.25 * dt; if (st.epsp[i].x > W + cw * 4) st.epsp.splice(i, 1); }
      if (st.fuse) { st.fuse.age += dt; if (st.fuse.age > 0.6) st.fuse = null; }

      drawDust(g, st.dust, t);
      // presynaptic terminal: a rounded bouton narrowing to the axon on the left
      const D = st.dome, Rd = st.Rd, open = Math.PI - Math.asin(0.45);
      g.arc(D.x, D.y, Rd, -open, open, 1, 4); // the bouton, open on the left where the axon comes in
      const nx = D.x + Math.cos(open) * Rd;
      for (let x = 0; x <= nx; x += cw * 0.6) { g.put(x, st.mid - Rd * 0.45, '-', 1, 4); g.put(x, st.mid + Rd * 0.45, '-', 1, 4); }
      st.ves.forEach((v) => g.put(v.x + Math.sin(t * 0.9 + v.ph) * 2, v.y + Math.cos(t * 0.7 + v.ph) * 1.5, 'o', 1, 5));
      if (st.fuse) { g.put(st.fuse.x, st.fuse.y, '@', 2, 8); g.glow(st.fuse.x, st.fuse.y, cw * 3, 0.6 * (1 - st.fuse.age / 0.6)); }
      if (st.spike) { g.put(st.spike.x, st.mid, '@', 2, 8); g.glow(st.spike.x, st.mid, cw * 3, 0.5); for (let k = 1; k <= 4; k++) g.put(st.spike.x - k * cw, st.mid, k <= 1 ? '*' : '-', k <= 1 ? 2 : 1, 7); }
      // postsynaptic side: membrane with receptors, the dendrite running off to the right
      for (let y = st.mid - Rd * 1.05; y <= st.mid + Rd * 1.05; y += ch) g.put(st.mx, y, '|', 1, 4);
      st.receptors.forEach((R) => g.put(st.mx - cw * 0.9, R.y, R.hot > 0.2 ? '}' : ']', R.hot > 0.2 ? 2 : 1, 6));
      for (let x = st.mx + cw; x <= W + cw; x += cw * 0.6) { g.put(x, st.mid - Rd * 1.05, '-', 0, 2); g.put(x, st.mid + Rd * 1.05, '-', 0, 2); }
      st.epsp.forEach((E) => { for (let y = st.mid - Rd * 0.85; y <= st.mid + Rd * 0.85; y += ch) { g.put(E.x, y, ')', 2, 6); g.put(E.x - cw, y, ')', 1, 5); } });
      st.tx.forEach((p) => g.put(p.x, p.y, '.', 2, 7));
      st.labels.forEach((L) => g.label(L.x, L.y, L.s, 1, 9));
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
      st.labels = [placeLabel(g, st.n.x - L * 1.1, g.ch * 1.2, 'DENDRITES'), placeLabel(g, st.n.x - 2 * cw, st.n.y - st.R - g.ch * 1.4, 'SOMA')];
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
        const S = st.sig[i]; S.s += S.total / 1.4 * dt;
        if (S.s >= S.total) {
          st.sig.splice(i, 1); st.n.v += 0.22; st.n.glow = Math.max(st.n.glow, 0.25);
          if (st.n.v >= 1) { st.n.v = 0; st.n.glow = 1; st.out.push(0); }
        }
      }
      for (let i = st.out.length - 1; i >= 0; i--) { st.out[i] += st.axon.total / 0.9 * dt; if (st.out[i] > st.axon.total) st.out.splice(i, 1); }
      st.n.v *= Math.exp(-dt * 0.12); st.n.glow = Math.max(0, st.n.glow - dt * 0.9);

      drawDust(g, st.dust, t);
      const hot = st.n.glow > 0.5;
      st.segs.forEach((sg) => drawPath(g, sg.P, hot && sg.depth === 0 ? 1 : 0, 1));
      st.marks.forEach((m) => g.put(m.x, m.y, m.ch, 0, 1));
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
      st.labels.forEach((L) => g.label(L.x, L.y, L.s, 1, 9));
    },
  };
}

const PIECES = {
  network: () => network({
    seed: 11,
    nodes: [[0.14, 0.3], [0.5, 0.17], [0.85, 0.34], [0.3, 0.76], [0.7, 0.8]],
    edges: [[0, 1], [1, 2], [2, 4], [4, 3], [3, 0], [1, 3], [0, 4]],
    sources: [0, 1],
    labels: [{ t: 'SOMA', node: 1 }, { t: 'AXON', edge: 0, at: 0.45 }, { t: 'SYNAPSE', term: 1 }, { t: 'DENDRITE', dend: 3 }],
    narrow: {
      nodes: [[0.2, 0.2], [0.8, 0.22], [0.5, 0.52], [0.2, 0.83], [0.8, 0.8]],
      edges: [[0, 2], [1, 2], [2, 3], [2, 4], [3, 0], [4, 1]],
      sources: [0, 1], somaR: 0.06, dlen: 0.9,
      labels: [{ t: 'SOMA', node: 2 }, { t: 'SYNAPSE', term: 0 }, { t: 'AXON', edge: 2, at: 0.5 }],
    },
  }),
  pair: () => network({
    seed: 29,
    nodes: [[0.12, 0.5], [0.5, 0.42], [0.88, 0.55]],
    edges: [[0, 1], [1, 2], [2, 1]],
    sources: [0, 2], somaR: 0.12, dendrites: 5, dlen: 1.25, bend: 0.14, aspect: 4.6,
    labels: [{ t: 'SYNAPSE', term: 0 }],
  }),
  axon,
  cleft,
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
