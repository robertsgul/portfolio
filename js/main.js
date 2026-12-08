/* Roberts Gulbis portfolio: motion and interaction.
   No framework. Lenis (optional, from CDN) handles smooth scrolling;
   everything else is a single requestAnimationFrame loop reading scroll. */
(() => {
  'use strict';

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;

  let vw = innerWidth, vh = innerHeight;
  addEventListener('resize', () => { vw = innerWidth; vh = innerHeight; }, { passive: true });

  /* ---------------------------------------------------------- smooth scroll */
  let lenis = null;
  if (!reduced && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  const scrollToEl = (el) => {
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { duration: 1.4 });
    else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id === '#main') return;
      const el = id === '#top' ? document.body : $(id);
      if (!el) return;
      e.preventDefault();
      if (id === '#top') { lenis ? lenis.scrollTo(0, { duration: 1.6 }) : scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }); }
      else scrollToEl(el);
    });
  });

  /* ---------------------------------------------------------- hero word split */
  const heroA = $('.hero__frame--a');
  const title = $('[data-split]', heroA);
  if (title && !reduced) {
    const words = title.textContent.trim().split(/\s+/);
    title.setAttribute('aria-label', title.textContent.trim());
    title.innerHTML = words.map((w, i) => `<span class="w" aria-hidden="true"><span style="--i:${i}">${w}</span></span>`).join(' ');
    $$('.hero__kicker, .hero__cols', heroA).forEach((el) => el.classList.add('reveal-fade'));
  }
  const revealHero = () => heroA.classList.add('is-revealed');

  /* ---------------------------------------------------------- loader */
  const loader = $('.loader');
  const code = [
    'def roberts(problem):',
    '    if problem.is_physical():',
    '        return wire(problem)',
    '    return code(problem)',
  ].join('\n');
  const highlight = (s) => s
    .replace(/\b(def|if|return)\b/g, '<span class="kw">$1</span>');

  const seen = sessionStorage.getItem('rg-intro');
  if (reduced || seen || !loader) {
    loader && loader.classList.add('is-gone');
    revealHero();
  } else {
    sessionStorage.setItem('rg-intro', '1');
    document.documentElement.style.overflow = 'hidden';
    lenis && lenis.stop();
    const out = $('code', loader);
    let i = 0;
    const type = () => {
      i += 2;
      out.textContent = code.slice(0, i);
      if (i < code.length) return setTimeout(type, 16);
      out.innerHTML = highlight(code);
      setTimeout(() => {
        loader.classList.add('is-done');
        setTimeout(revealHero, 250);
        setTimeout(() => {
          loader.classList.add('is-gone');
          document.documentElement.style.overflow = '';
          lenis && lenis.start();
        }, 1000);
      }, 450);
    };
    setTimeout(type, 250);
  }

  /* ---------------------------------------------------------- particles */
  class Field {
    constructor(canvas) {
      this.c = canvas;
      this.ctx = canvas.getContext('2d');
      this.N = vw < 760 ? 1100 : 1900;
      this.stage = 0; this.target = 0;
      this.mouse = { x: -9999, y: -9999 };
      this.running = false;
      this.px = new Float32Array(this.N); this.py = new Float32Array(this.N);
      this.vx = new Float32Array(this.N); this.vy = new Float32Array(this.N);
      this.seed = new Float32Array(this.N);
      this.gold = new Uint8Array(this.N);
      for (let k = 0; k < this.N; k++) { this.seed[k] = Math.random() * 6.283; this.gold[k] = Math.random() < 0.09 ? 1 : 0; }
      this.shapes = [this.cloud(), this.gear(), this.chip(), this.cloud()];
      this.resize();
      for (let k = 0; k < this.N; k++) {
        this.px[k] = this.cx + this.shapes[0][k * 2] * this.R;
        this.py[k] = this.cy + this.shapes[0][k * 2 + 1] * this.R;
      }
      addEventListener('resize', () => this.resize(), { passive: true });
      canvas.parentElement.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        this.mouse.x = (e.clientX - r.left) * this.dpr; this.mouse.y = (e.clientY - r.top) * this.dpr;
      });
      canvas.parentElement.addEventListener('pointerleave', () => { this.mouse.x = this.mouse.y = -9999; });
      document.fonts && document.fonts.ready.then(() => { this.shapes[3] = this.glyph('{ }'); });
    }
    resize() {
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      const w = this.c.clientWidth, h = this.c.clientHeight;
      this.c.width = w * this.dpr; this.c.height = h * this.dpr;
      const mobile = w < 760;
      this.cx = (mobile ? w * 0.5 : w * 0.64) * this.dpr;
      this.cy = (mobile ? h * 0.56 : h * 0.47) * this.dpr;
      this.R = Math.min(mobile ? w * 0.4 : w * 0.22, h * 0.3) * this.dpr;
    }
    gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283 * v); }
    cloud() {
      const a = new Float32Array(this.N * 2);
      for (let k = 0; k < this.N; k++) {
        const lobe = Math.random() < 0.6 ? -0.35 : 0.45;
        a[k * 2] = lobe + this.gauss() * 0.55;
        a[k * 2 + 1] = 0.45 + this.gauss() * 0.28 * (1 - Math.abs(lobe) * 0.3);
      }
      return a;
    }
    gear() {
      const a = new Float32Array(this.N * 2), teeth = 10;
      const limit = (t) => { const ph = ((t / 6.283) * teeth % 1 + 1) % 1; return ph > 0.22 && ph < 0.72 ? 1 : 0.8; };
      for (let k = 0; k < this.N; k++) {
        let x, y; const pick = Math.random();
        if (pick < 0.22) { const t = Math.random() * 6.283, r = limit(t); x = Math.cos(t) * r; y = Math.sin(t) * r; }
        else if (pick < 0.32) { const t = Math.random() * 6.283; x = Math.cos(t) * 0.34; y = Math.sin(t) * 0.34; }
        else {
          for (;;) { const t = Math.random() * 6.283, r = Math.sqrt(Math.random()); if (r >= 0.34 && r <= limit(t)) { x = Math.cos(t) * r; y = Math.sin(t) * r; break; } }
        }
        a[k * 2] = x; a[k * 2 + 1] = y;
      }
      return a;
    }
    chip() {
      const a = new Float32Array(this.N * 2), B = 0.58;
      const rectFill = (x0, y0, x1, y1) => [lerp(x0, x1, Math.random()), lerp(y0, y1, Math.random())];
      const rectEdge = (s) => { const t = Math.random() * 4, f = (t % 1) * 2 - 1; const side = Math.floor(t); return side === 0 ? [f * s, -s] : side === 1 ? [s, f * s] : side === 2 ? [f * s, s] : [-s, f * s]; };
      for (let k = 0; k < this.N; k++) {
        const p = Math.random(); let pt;
        if (p < 0.38) pt = rectFill(-B, -B, B, B);
        else if (p < 0.55) pt = rectEdge(B);
        else if (p < 0.7) pt = rectEdge(0.26);
        else {
          const side = Math.floor(Math.random() * 4), pin = Math.floor(Math.random() * 7);
          const c = -B + (pin + 0.5) * (2 * B / 7), w = 0.035;
          const [u, v] = rectFill(c - w, B + 0.02, c + w, B + 0.3);
          pt = side === 0 ? [u, v] : side === 1 ? [u, -v] : side === 2 ? [v, u] : [-v, u];
        }
        a[k * 2] = pt[0]; a[k * 2 + 1] = pt[1];
      }
      return a;
    }
    glyph(text) {
      const W = 600, H = 300, off = document.createElement('canvas');
      off.width = W; off.height = H;
      const g = off.getContext('2d');
      g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '300 240px "Geist Mono", monospace';
      g.fillText(text, W / 2, H / 2 + 10);
      const data = g.getImageData(0, 0, W, H).data, pts = [];
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 120) pts.push(x, y);
      const a = new Float32Array(this.N * 2), n = pts.length / 2;
      if (!n) return this.cloud();
      for (let k = 0; k < this.N; k++) {
        const j = Math.floor(Math.random() * n);
        a[k * 2] = (pts[j * 2] - W / 2) / (W / 2) * 1.25 + (Math.random() - 0.5) * 0.01;
        a[k * 2 + 1] = (pts[j * 2 + 1] - H / 2) / (W / 2) * 1.25;
      }
      return a;
    }
    start() { if (this.running) return; this.running = true; this.last = performance.now(); requestAnimationFrame((t) => this.tick(t)); }
    stop() { this.running = false; }
    tick(now) {
      if (!this.running) return;
      const time = now / 1000;
      this.stage += (this.target - this.stage) * (reduced ? 1 : 0.085);
      const s = clamp(this.stage, 0, 3), i = Math.min(2, Math.floor(s)), t = smooth(0.12, 0.88, s - i);
      const A = this.shapes[i], B = this.shapes[i + 1];
      const rot = time * 0.18, cr = Math.cos(rot), sr = Math.sin(rot);
      const { ctx, N, R, cx, cy, mouse, dpr } = this;
      const rad = 90 * dpr, rad2 = rad * rad;
      ctx.clearRect(0, 0, this.c.width, this.c.height);
      const size = 2 * dpr;
      const ink = [], gold = [];
      for (let k = 0; k < N; k++) {
        let ax = A[k * 2], ay = A[k * 2 + 1], bx = B[k * 2], by = B[k * 2 + 1];
        if (i === 0) { const x = bx * cr - by * sr; by = bx * sr + by * cr; bx = x; }
        if (i === 1) { const x = ax * cr - ay * sr; ay = ax * sr + ay * cr; ax = x; }
        const wob = reduced ? 0 : 0.012;
        const tx = cx + (lerp(ax, bx, t) + Math.sin(time * 0.9 + this.seed[k]) * wob) * R;
        const ty = cy + (lerp(ay, by, t) + Math.cos(time * 0.7 + this.seed[k] * 1.3) * wob) * R;
        let vx = this.vx[k], vy = this.vy[k], px = this.px[k], py = this.py[k];
        vx += (tx - px) * 0.055; vy += (ty - py) * 0.055;
        const dx = px - mouse.x, dy = py - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < rad2) { const f = (1 - d2 / rad2) * 2.2 / Math.sqrt(d2 + 1); vx += dx * f; vy += dy * f; }
        vx *= 0.8; vy *= 0.8;
        px += vx; py += vy;
        this.vx[k] = vx; this.vy[k] = vy; this.px[k] = px; this.py[k] = py;
        (this.gold[k] ? gold : ink).push(px, py);
      }
      ctx.fillStyle = 'rgba(70, 76, 83, .78)';
      for (let j = 0; j < ink.length; j += 2) ctx.fillRect(ink[j], ink[j + 1], size, size);
      ctx.fillStyle = '#C9A13B';
      for (let j = 0; j < gold.length; j += 2) ctx.fillRect(gold[j], gold[j + 1], size * 1.15, size * 1.15);
      requestAnimationFrame((tt) => this.tick(tt));
    }
  }

  const pathCanvas = $('.path__canvas');
  const field = pathCanvas ? new Field(pathCanvas) : null;

  /* contact: "road of evolution". A side view of an endless glowing road. Five stages
     of a project ride in from the right, assemble out of particles in the middle,
     hold, then slide left and fall apart as the next one arrives, on a loop:
     one idea, a first build, connected features, a finished city, a growing network.
     Each stage is a blueprint of line segments in unit space (x -1..1, y 0 on the road,
     up is negative); particles are sampled along those lines. A click skips ahead. */
  const rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const STAGES = ['One idea', 'A first build', 'Features connect', 'A finished project', 'Out in the world'];

  // blueprint(stage) -> { segs: [x1, y1, x2, y2, ...], data: [0 | 1 per segment], lights: [{ x, y, kind, ph, f, on }] }
  // data segments (links, arcs, orbits) are drawn gold; structure is drawn white
  // light kinds: 0 window, 1 node, 2 core
  const blueprint = (stage) => {
    const R = rng(11 + stage * 97);
    const segs = [], data = [], lights = [];
    let gold = 0;
    const line = (x1, y1, x2, y2) => { segs.push(x1, y1, x2, y2); data.push(gold); };
    const poly = (p, closed) => {
      for (let i = 0; i < p.length - 2; i += 2) line(p[i], p[i + 1], p[i + 2], p[i + 3]);
      if (closed) line(p[p.length - 2], p[p.length - 1], p[0], p[1]);
    };
    const light = (x, y, kind) => lights.push({ x, y, kind, ph: R() * 6.283, f: 0.5 + R() * 2.4, on: R() });
    // a building in oblique view: front face plus the visible top and right edges going back
    const box = (x0, x1, h, d) => {
      const dx = d, dy = -d * 0.6;
      poly([x0, 0, x1, 0, x1, -h, x0, -h], true);
      line(x0, -h, x0 + dx, -h + dy); line(x1, -h, x1 + dx, -h + dy); line(x1, 0, x1 + dx, dy);
      line(x0 + dx, -h + dy, x1 + dx, -h + dy); line(x1 + dx, -h + dy, x1 + dx, dy);
    };
    const windows = (x0, x1, h, cols, rows, p) => {
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        if (R() > p) continue;
        light(lerp(x0, x1, (c + 0.5) / cols), lerp(-0.07, -h + 0.06, rows === 1 ? 0.5 : r / (rows - 1)), 0);
      }
    };
    const curve = (x1, y1, x2, y2, lift, steps = 16) => {
      const mx = (x1 + x2) / 2, my = Math.min(y1, y2) - lift;
      let px = x1, py = y1; gold = 1;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, u = 1 - t;
        const x = u * u * x1 + 2 * u * t * mx + t * t * x2, y = u * u * y1 + 2 * u * t * my + t * t * y2;
        line(px, py, x, y); px = x; py = y;
      }
      gold = 0;
    };
    // ellipse (or part of one, a0..a1 radians), optionally tilted by rot
    const ell = (cx, cy, rx, ry, steps, a0 = 0, a1 = 6.283, rot = 0) => {
      const cr = Math.cos(rot), sr = Math.sin(rot);
      const at = (a) => { const x = Math.cos(a) * rx, y = Math.sin(a) * ry; return [cx + x * cr - y * sr, cy + x * sr + y * cr]; };
      for (let i = 0; i < steps; i++) {
        const [x1, y1] = at(a0 + (a1 - a0) * i / steps), [x2, y2] = at(a0 + (a1 - a0) * (i + 1) / steps);
        line(x1, y1, x2, y2);
      }
    };
    const ring = (cx, cy, r, steps) => ell(cx, cy, r, r, steps);

    if (stage === 0) {                                   // one idea: a glowing seed above the road
      ring(0, -0.5, 0.14, 28);
      line(0, -0.36, 0, -0.03); line(-0.07, 0, 0.07, 0);
      light(0, -0.5, 2);
      [0.6, 2.7, 4.4].forEach((a) => light(Math.cos(a) * 0.14, -0.5 + Math.sin(a) * 0.14, 1));
    } else if (stage === 1) {                            // a first build: a small connected home
      const d = 0.14, dx = d, dy = -d * 0.6;
      // main house: front wall, gable roof going back, right wall
      poly([-0.44, 0, 0.16, 0, 0.16, -0.42, -0.44, -0.42], true);
      poly([-0.48, -0.38, -0.14, -0.74, 0.2, -0.38]);
      line(-0.14, -0.74, -0.14 + dx, -0.74 + dy); line(-0.14 + dx, -0.74 + dy, 0.2 + dx, -0.38 + dy);
      line(0.2, -0.38, 0.2 + dx, -0.38 + dy); line(0.16 + dx, -0.42 + dy, 0.16 + dx, -0.26 + dy);
      // garage with a flat roof and a roller door
      poly([0.16, -0.26, 0.62, -0.26, 0.62, 0]);
      poly([0.16 + dx, -0.26 + dy, 0.62 + dx, -0.26 + dy, 0.62 + dx, dy, 0.62, 0]);
      line(0.62, -0.26, 0.62 + dx, -0.26 + dy);
      poly([0.24, 0, 0.24, -0.18, 0.54, -0.18, 0.54, 0]);
      [-0.045, -0.09, -0.135].forEach((y) => line(0.24, y, 0.54, y));
      // door, big paned window, round attic window
      poly([0.0, 0, 0.0, -0.24, 0.11, -0.24, 0.11, 0]); light(0.085, -0.12, 0);
      poly([-0.37, -0.12, -0.11, -0.12, -0.11, -0.32, -0.37, -0.32], true);
      line(-0.24, -0.12, -0.24, -0.32); line(-0.37, -0.22, -0.11, -0.22);
      [[-0.305, -0.17], [-0.175, -0.17], [-0.305, -0.27], [-0.175, -0.27]].forEach(([x, y]) => light(x, y, 0));
      ring(-0.14, -0.54, 0.05, 18); light(-0.14, -0.54, 0);
      // chimney
      poly([0.0, -0.6, 0.0, -0.74, 0.07, -0.74, 0.07, -0.53]);
      // wi-fi waves above the roof
      gold = 1;
      [0.07, 0.13, 0.19].forEach((r) => ell(-0.14, -0.8, r, r, 8, -2.36, -0.78));
      gold = 0;
      light(-0.14, -0.8, 1);
      // a tree and a cable running into the road
      line(-0.64, 0, -0.64, -0.14); ring(-0.64, -0.25, 0.11, 22);
      gold = 1; poly([0.76, -0.12, 0.86, -0.12, 0.92, -0.03, 1.04, -0.03]); gold = 0; light(1.04, -0.03, 1);
    } else if (stage === 2) {                            // features connect: a street of linked buildings
      const b = [[-0.98, -0.66, 0.5, 2, 4], [-0.56, -0.18, 0.78, 3, 7], [-0.06, 0.3, 0.6, 3, 5], [0.44, 0.86, 0.42, 3, 3]];
      b.forEach(([x0, x1, h, cols, rows]) => {
        box(x0, x1, h, 0.1); windows(x0 + 0.04, x1 - 0.04, h, cols, rows, 0.62);
        const xc = (x0 + x1) / 2; line(xc, -h, xc, -h - 0.07); light(xc, -h - 0.07, 1);
      });
      for (let i = 0; i < b.length - 1; i++) {
        const a = b[i], c = b[i + 1];
        curve((a[0] + a[1]) / 2, -a[2] - 0.07, (c[0] + c[1]) / 2, -c[2] - 0.07, 0.14);
      }
      curve(-0.82, -0.57, 0.65, -0.49, 0.42, 28);
      line(0.37, 0, 0.37, -0.3); line(0.37, -0.3, 0.41, -0.3); light(0.41, -0.285, 1);
    } else if (stage === 3) {                            // a finished project: a dense skyline
      const tops = [];
      let x = -1.08;
      while (x < 1.02) {
        const w = 0.09 + R() * 0.1, xc = x + w / 2;
        const h = 0.24 + R() * 0.42 + (1 - Math.abs(xc)) * 0.32;
        box(x, x + w, h, 0.06);
        windows(x + 0.025, x + w - 0.025, h, Math.max(1, Math.round(w / 0.045)), Math.max(2, Math.round(h / 0.085)), 0.42);
        tops.push([xc, h]);
        x += w + 0.016;
      }
      [...tops].sort((a, c) => c[1] - a[1]).slice(0, 3).forEach(([xc, h]) => {
        line(xc, -h, xc, -h - 0.17); light(xc, -h - 0.17, 1);
      });
      for (let i = 0, made = 0; i < 60 && made < 5; i++) {
        const a = tops[Math.floor(R() * tops.length)], c = tops[Math.floor(R() * tops.length)];
        if (Math.abs(a[0] - c[0]) < 0.35) continue;
        curve(a[0], -a[1], c[0], -c[1], 0.12 + R() * 0.22, 20); made++;
      }
    } else {                                             // out in the world: a wireframe globe, linked up
      const cy = -0.62, r = 0.42;
      ring(0, cy, r, 64);
      [-0.55, -0.22, 0.22, 0.55].forEach((sn) => { const w = r * Math.sqrt(1 - sn * sn); line(-w, cy + sn * r, w, cy + sn * r); });
      line(-r, cy, r, cy);
      line(0, cy - r, 0, cy + r);
      [0.5, 0.87].forEach((k) => ell(0, cy, r * k, r, 40));
      // cities on the front of the globe, linked by data arcs
      const cities = [[-0.26, -0.84], [0.12, -0.9], [0.3, -0.66], [-0.18, -0.5], [0.2, -0.38], [-0.3, -0.68]];
      cities.forEach(([x, y]) => light(x, y, 1));
      [[0, 1], [1, 2], [3, 4], [5, 3], [0, 2], [2, 4]].forEach(([a, b]) => curve(cities[a][0], cities[a][1], cities[b][0], cities[b][1], 0.09, 12));
      // a satellite orbit around it
      gold = 1; ell(0, cy, 0.64, 0.14, 48, 0, 6.283, -0.32); gold = 0;
      light(0.64 * Math.cos(-0.32) - 0.0, cy + 0.64 * Math.sin(-0.32), 1);
      // standing on a beam, like the first idea did
      line(0, cy + r, 0, -0.03); line(-0.09, 0, 0.09, 0);
    }
    return { segs, data, lights };
  };

  // samplePoints(bp, n) -> Float32Array [x0, y0, x1, y1, ...], spread evenly along the blueprint's lines
  const samplePoints = (bp, n, R) => {
    const s = bp.segs, m = s.length / 4, cum = new Float32Array(m);
    let total = 0;
    for (let i = 0; i < m; i++) { total += Math.hypot(s[i * 4 + 2] - s[i * 4], s[i * 4 + 3] - s[i * 4 + 1]); cum[i] = total; }
    const out = new Float32Array(n * 2);
    let j = 0;
    for (let k = 0; k < n; k++) {
      const d = (k + R()) / n * total;
      while (j < m - 1 && cum[j] < d) j++;
      const start = j ? cum[j - 1] : 0, len = cum[j] - start || 1, t = (d - start) / len;
      out[k * 2] = lerp(s[j * 4], s[j * 4 + 2], t);
      out[k * 2 + 1] = lerp(s[j * 4 + 1], s[j * 4 + 3], t);
    }
    return out;
  };

  const sprite = (r, g, b) => {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const x = s.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(0.22, `rgba(${r},${g},${b},.42)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return s;
  };
  const easeIO = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

  class RoadField {
    constructor(canvas, section, box) {
      this.c = canvas; this.ctx = canvas.getContext('2d'); this.sec = section; this.box = box;
      this.label = $('.evo__label', box);
      this.running = false; this.mouse = { x: -9999, y: -9999 };
      this.HOLD = 4; this.TRAVEL = 1.6; this.P = this.HOLD + this.TRAVEL; this.L = this.P * STAGES.length;
      this.clock = 0; this.target = 0; this.last = null; this.cur = -1;
      this.road = 0; this.rs = 0; this.tips = new Float32Array(2400);
      const scale = vw < 760 ? 0.55 : 1;
      this.stages = [90, 520, 900, 1500, 1000].map((n, i) => this.makeStage(i, Math.round(n * scale)));
      this.gold = sprite(217, 178, 74); this.white = sprite(247, 248, 246);
      const R = rng(7);
      this.pulses = Array.from({ length: 8 }, () => ({ x: R(), v: 0.05 + R() * 0.12, len: 30 + R() * 70, gold: R() < 0.55 }));
      this.specks = Array.from({ length: 45 }, () => ({ x: R(), y: R(), s: R() * 6.28 }));
      this.layout();
      let to; addEventListener('resize', () => { clearTimeout(to); to = setTimeout(() => this.layout(), 150); }, { passive: true });
      section.addEventListener('pointermove', (e) => {
        const r = section.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        this.mouse.x = x * this.dpr; this.mouse.y = y * this.dpr;
        section.style.setProperty('--mx', `${x}px`); section.style.setProperty('--my', `${y}px`);
      });
      section.addEventListener('pointerleave', () => { this.mouse.x = this.mouse.y = -9999; });
      section.addEventListener('pointerdown', (e) => { if (!e.target.closest('a')) this.skip(); });
    }
    makeStage(i, n) {
      const R = rng(500 + i), bp = blueprint(i), pts = samplePoints(bp, n, R);
      const g = { bp, n, pts, sx: new Float32Array(n), sy: new Float32Array(n), delay: new Float32Array(n),
        seed: new Float32Array(n), gold: new Uint8Array(n), al: new Float32Array(n), hot: new Uint8Array(n),
        px: new Float32Array(n), py: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n), visible: false };
      for (let k = 0; k < n; k++) {
        const ux = pts[k * 2], uy = pts[k * 2 + 1];
        g.sx[k] = ux + (R() - 0.5) * 0.5;               // where it lies on the road before it is built
        g.sy[k] = -R() * 0.015;
        g.delay[k] = clamp(-uy / 1.1) * 0.42 + R() * 0.12; // builds from the road up, falls apart top first
        g.seed[k] = R() * 6.283;
        g.gold[k] = R() < (i === 0 ? 0.5 : 0.07) ? 1 : 0;
      }
      // each line draws itself from the road up, on the same schedule as its particles
      const sg = bp.segs, m = sg.length / 4;
      g.sd = new Float32Array(m);
      for (let j = 0; j < m; j++) g.sd[j] = clamp(-Math.min(sg[j * 4 + 1], sg[j * 4 + 3]) / 1.1) * 0.42 + R() * 0.08;
      return g;
    }
    layout() {
      const dpr = this.dpr = Math.min(devicePixelRatio || 1, 2);
      const W = this.c.clientWidth, H = this.c.clientHeight;
      this.c.width = W * dpr; this.c.height = H * dpr;
      const sr = this.sec.getBoundingClientRect(), br = this.box.getBoundingClientRect();
      const bx = br.left - sr.left, by = br.top - sr.top;
      this.cx = (bx + br.width / 2) * dpr;
      this.roadY = (by + br.height * 0.72) * dpr;
      this.S = Math.min(br.height * 0.6, br.width / 2 * 0.85) * dpr;
      this.D = Math.max(this.cx, this.c.width - this.cx) + this.S * 1.15;
      const ctx = this.ctx, w = this.c.width;
      this.roadLine = ctx.createLinearGradient(0, 0, w, 0);
      this.roadLine.addColorStop(0, 'rgba(247,248,246,0)'); this.roadLine.addColorStop(0.5, 'rgba(247,248,246,.62)'); this.roadLine.addColorStop(1, 'rgba(247,248,246,0)');
      this.roadGlow = ctx.createLinearGradient(0, this.roadY - 14 * dpr, 0, this.roadY + 14 * dpr);
      this.roadGlow.addColorStop(0, 'rgba(217,178,74,0)'); this.roadGlow.addColorStop(0.5, 'rgba(217,178,74,.13)'); this.roadGlow.addColorStop(1, 'rgba(217,178,74,0)');
      this.stages.forEach((g) => { g.visible = false; });
    }
    // stageState(clock) -> [{ i, xn, build }]: at most two stages, xn from +1 (right, off screen) to -1, build 0..1
    stageState(c) {
      const { HOLD, TRAVEL, P, L } = this, out = [];
      for (let i = 0; i < STAGES.length; i++) {
        let u = (((c - i * P) % L) + L) % L;
        if (u > L - TRAVEL) u -= L;
        if (u < HOLD) {
          const p = clamp((u + TRAVEL) / TRAVEL);
          out.push({ i, xn: 1 - easeIO(p), build: smooth(0.05, 1, (u + TRAVEL) / (TRAVEL + 1.2)) });
        } else if (u < HOLD + TRAVEL) {
          const p = (u - HOLD) / TRAVEL;
          out.push({ i, xn: -easeIO(p), build: 1 - smooth(0, 0.85, p) });
        }
      }
      return out;
    }
    skip() {
      if (reduced) return;
      const base = Math.max(this.clock, this.target);
      this.target = (Math.floor(base / this.P + 1e-4) + 1) * this.P;   // the next stage, settled in the middle
    }
    setStage(i) {
      if (i === this.cur || !this.label) return;
      this.cur = i;
      this.label.classList.remove('is-in'); void this.label.offsetWidth;
      this.label.innerHTML = `<span class="evo__n">0${i + 1}/0${STAGES.length}</span>${STAGES[i]}`;
      this.label.classList.add('is-in');
    }
    start() { if (this.running) return; this.running = true; this.last = null; requestAnimationFrame((t) => this.tick(t)); }
    stop() { this.running = false; }
    tick(now) {
      if (!this.running) return;
      const t = now / 1000, dt = this.last === null ? 0 : Math.min(0.05, t - this.last);
      this.last = t;
      if (reduced) this.clock = 3 * this.P + 1.5;           // the finished city, still
      else {
        this.clock += dt;
        if (this.target > this.clock) this.clock += (this.target - this.clock) * (1 - Math.exp(-dt * 2.6));
        if (this.clock > this.L * 2) { this.clock -= this.L; this.target -= this.L; }
      }
      const states = this.stageState(this.clock);
      const { ctx, c, dpr } = this;
      ctx.clearRect(0, 0, c.width, c.height);

      // the road moves faster while a stage is travelling
      const moving = states.some((s) => s.xn !== 0);
      const mv = reduced ? 0 : dt;
      this.rs += ((moving ? this.D * 0.55 / this.TRAVEL : c.width * 0.025) - this.rs) * 0.06;
      this.road += this.rs * mv;
      this.drawRoad(t, mv);

      const centre = states.find((s) => Math.abs(s.xn) < 0.3);
      if (centre) this.setStage(centre.i);
      this.stages.forEach((g, i) => { if (!states.some((s) => s.i === i)) g.visible = false; });
      states.forEach((s) => this.drawStage(s, t));

      // ambient specks drifting up
      ctx.fillStyle = 'rgba(247, 248, 246, .28)';
      for (const p of this.specks) {
        p.y -= 0.012 * mv; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
        ctx.fillRect(p.x * c.width + Math.sin(t * 0.5 + p.s) * 12 * dpr, p.y * c.height, 1.3 * dpr, 1.3 * dpr);
      }
      requestAnimationFrame((tt) => this.tick(tt));
    }
    drawRoad(t, mv) {
      const { ctx, c, dpr, roadY } = this, W = c.width;
      ctx.fillStyle = this.roadGlow; ctx.fillRect(0, roadY - 14 * dpr, W, 28 * dpr);
      ctx.fillStyle = this.roadLine; ctx.fillRect(0, roadY - 0.5 * dpr, W, 1 * dpr);
      // lane dashes and the road's lower edge
      const sp = 42 * dpr, off = this.road % sp;
      ctx.fillStyle = '#F7F8F6';
      for (let x = -off; x < W; x += sp) {
        const e = 1 - Math.abs(x - W / 2) / (W / 2);
        if (e <= 0) continue;
        ctx.globalAlpha = 0.2 * Math.sqrt(e);
        ctx.fillRect(x, roadY + 11 * dpr, 16 * dpr, 1 * dpr);
      }
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = this.roadLine; ctx.fillRect(0, roadY + 22 * dpr, W, 0.6 * dpr);
      ctx.globalAlpha = 1;
      // data pulses running right to left along the road
      ctx.globalCompositeOperation = 'lighter';
      for (const p of this.pulses) {
        p.x -= (p.v + this.rs / W * 0.6) * mv;
        if (p.x < -0.1) { p.x = 1 + Math.random() * 0.3; p.gold = Math.random() < 0.55; }
        const x = p.x * W, len = p.len * dpr, col = p.gold ? '217,178,74' : '247,248,246';
        const gr = ctx.createLinearGradient(x, 0, x + len, 0);
        gr.addColorStop(0, `rgba(${col},.95)`); gr.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = gr; ctx.fillRect(x, roadY - 1 * dpr, len, 2 * dpr);
        const s = 16 * dpr; ctx.globalAlpha = 0.6;
        ctx.drawImage(p.gold ? this.gold : this.white, x - s / 2, roadY - s / 2, s, s);
        ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    drawStage(st, t) {
      const g = this.stages[st.i], { ctx, dpr, S, mouse, roadY } = this;
      const ox = this.cx + st.xn * this.D, b = st.build;
      const fade = 1 - smooth(0.55, 1, Math.abs(st.xn));
      if (fade <= 0) { g.visible = false; return; }
      const snap = !g.visible || reduced; g.visible = true;
      const rad = 110 * dpr, rad2 = rad * rad, glow2 = (rad * 1.5) ** 2;
      const { n, pts, sx, sy, delay, seed, px, py, vx, vy, al, hot } = g;

      for (let k = 0; k < n; k++) {
        const bk = smooth(delay[k], delay[k] + 0.45, b), e = 1 - Math.pow(1 - bk, 3);
        const wob = reduced ? 0 : Math.sin(t * 1.1 + seed[k]) * 0.004 * e;
        const tx = ox + (lerp(sx[k], pts[k * 2], e) + wob) * S;
        const ty = roadY + (lerp(sy[k], pts[k * 2 + 1], e) + wob) * S;
        if (snap) { px[k] = tx; py[k] = ty; vx[k] = vy[k] = 0; }
        let x = px[k], y = py[k], ux = vx[k], uy = vy[k];
        ux += (tx - x) * 0.12; uy += (ty - y) * 0.12;
        const dx = x - mouse.x, dy = y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < rad2) { const f = (1 - d2 / rad2) * 3 / Math.sqrt(d2 + 1); ux += dx * f; uy += dy * f; }
        ux *= 0.72; uy *= 0.72; x += ux; y += uy;
        px[k] = x; py[k] = y; vx[k] = ux; vy[k] = uy;
        al[k] = fade * (0.3 + 0.35 * bk);
        hot[k] = g.gold[k] || d2 < glow2 ? 1 : 0;
      }

      // the lines: each grows from one end to the other as the model builds, glowing, with a spark at
      // the tip; a squashed copy is reflected in the road
      const sg = g.bp.segs, sd = g.sd, dk = g.bp.data, tips = this.tips;
      let nt = 0;
      const path = (kind, mirror) => {
        ctx.beginPath();
        for (let j = 0, i = 0; i < sg.length; j++, i += 4) {
          if (dk[j] !== kind) continue;
          const q = smooth(sd[j], sd[j] + 0.3, b);
          if (q <= 0) continue;
          const x2 = lerp(sg[i], sg[i + 2], q), y2 = lerp(sg[i + 1], sg[i + 3], q);
          if (mirror) { ctx.moveTo(ox + sg[i] * S, roadY - sg[i + 1] * S * 0.55); ctx.lineTo(ox + x2 * S, roadY - y2 * S * 0.55); continue; }
          ctx.moveTo(ox + sg[i] * S, roadY + sg[i + 1] * S); ctx.lineTo(ox + x2 * S, roadY + y2 * S);
          if (q < 1 && nt < tips.length) { tips[nt++] = ox + x2 * S; tips[nt++] = roadY + y2 * S; }
        }
      };
      ctx.lineCap = 'round';
      for (const kind of [0, 1]) {
        const col = kind ? '217, 178, 74' : '226, 234, 242';
        path(kind, false);
        ctx.lineWidth = 4 * dpr; ctx.strokeStyle = `rgba(${col}, ${(0.09 * fade).toFixed(3)})`; ctx.stroke();
        ctx.lineWidth = 1.1 * dpr; ctx.strokeStyle = `rgba(${col}, ${((kind ? 0.8 : 0.72) * fade).toFixed(3)})`; ctx.stroke();
        path(kind, true);
        ctx.lineWidth = 1 * dpr; ctx.strokeStyle = `rgba(${col}, ${(0.1 * fade).toFixed(3)})`; ctx.stroke();
      }
      ctx.fillStyle = '#FFFFFF'; ctx.globalAlpha = fade;
      for (let j = 0; j < nt; j += 2) ctx.fillRect(tips[j] - 1.5 * dpr, tips[j + 1] - 1.5 * dpr, 3 * dpr, 3 * dpr);
      ctx.globalAlpha = 1;

      // particles
      const size = (st.i === 0 ? 2.2 : 1.6) * dpr, h = size / 2;
      ctx.fillStyle = '#F7F8F6';
      for (let k = 0; k < n; k++) if (!hot[k]) { ctx.globalAlpha = al[k]; ctx.fillRect(px[k] - h, py[k] - h, size, size); }
      ctx.fillStyle = '#D9B24A';
      for (let k = 0; k < n; k++) if (hot[k]) { ctx.globalAlpha = al[k]; ctx.fillRect(px[k] - h, py[k] - h, size * 1.15, size * 1.15); }

      // lights: flickering windows, glowing nodes, the core
      const la = fade * smooth(0.7, 1, b);
      if (la > 0.01) {
        const ws = Math.max(2 * dpr, 0.022 * S);
        for (const l of g.bp.lights) {
          const x = ox + l.x * S, y = roadY + l.y * S;
          if (l.kind === 0) {
            let v = 0.55 + 0.45 * Math.sin(t * l.f + l.ph);
            if (l.on < 0.14) v = Math.sin(t * l.f * 2.3 + l.ph) > 0.3 ? 1 : 0.1;   // a few windows blink
            ctx.globalAlpha = la * v * 0.9;
            ctx.fillStyle = l.on > 0.78 ? '#D9B24A' : '#F7F8F6';
            ctx.fillRect(x - ws / 2, y - ws / 2, ws, ws);
          } else {
            const core = l.kind === 2, pulse = reduced ? 1 : 1 + 0.25 * Math.sin(t * (core ? 2.4 : 1.6) + l.ph);
            const s = (core ? 0.62 : 0.15) * S * pulse;
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = la * (core ? 0.75 : 0.55);
            ctx.drawImage(this.gold, x - s / 2, y - s / 2, s, s);
            ctx.globalAlpha = la * 0.18;
            ctx.drawImage(this.gold, x - s / 2, roadY - l.y * S * 0.55 - s / 2, s, s);
            ctx.globalCompositeOperation = 'source-over';
            const cs = (core ? 0.05 : 0.02) * S;
            ctx.globalAlpha = la; ctx.fillStyle = core ? '#FFF6DA' : '#F7F8F6';
            ctx.fillRect(x - cs / 2, y - cs / 2, cs, cs);
          }
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  const contactCanvas = $('.contact__canvas');
  const drift = contactCanvas ? new RoadField(contactCanvas, $('.contact'), $('.contact__mark')) : null;

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const obj = e.target === pathCanvas ? field : drift;
      if (!obj) return;
      e.isIntersecting ? obj.start() : obj.stop();
    });
  });
  pathCanvas && io.observe(pathCanvas);
  contactCanvas && io.observe(contactCanvas);

  /* ---------------------------------------------------------- work: preview + accordion */
  const projects = $$('.project');
  const card = $('.preview__card');
  const caption = $('.preview__caption');
  const arts = projects.map((p) => {
    const tpl = $('#art-' + p.dataset.art);
    const make = () => { const d = document.createElement('div'); d.className = 'art'; d.appendChild(tpl.content.cloneNode(true)); return d; };
    const big = make(); card && card.appendChild(big);
    $('.project__art', p).appendChild(make());
    return big;
  });
  // the CAD gradient id would clash when cloned twice; give each clone its own id
  $$('linearGradient#stress').forEach((g, n) => {
    const id = 'stress' + n; g.id = id;
    g.closest('svg').querySelector('.stress').style.fill = `url(#${id})`;
  });

  const setActive = (idx) => {
    projects.forEach((p, n) => p.classList.toggle('is-active', n === idx));
    arts.forEach((a, n) => {
      if (n === idx && !a.classList.contains('is-active')) {
        // restart the line-draw animation
        a.querySelectorAll('.draw').forEach((d) => { d.style.animation = 'none'; void d.getBoundingClientRect(); d.style.animation = ''; });
      }
      a.classList.toggle('is-active', n === idx);
    });
    if (caption) caption.textContent = $$('.tags li', projects[idx]).map((li) => li.textContent).join(', ');
  };
  setActive(0);

  projects.forEach((p, n) => {
    const head = $('.project__head', p);
    head.addEventListener('pointerenter', () => setActive(n));
    head.addEventListener('focus', () => setActive(n));
    head.addEventListener('click', () => {
      const open = !p.classList.contains('is-open');
      p.classList.toggle('is-open', open);
      head.setAttribute('aria-expanded', String(open));
      setActive(n);
      if (lenis) setTimeout(() => lenis.resize(), 750);
    });
  });

  /* ---------------------------------------------------------- about: words light up on scroll */
  const lead = $('[data-scrub]');
  let leadWords = [];
  if (lead && !reduced) {
    const text = lead.textContent.trim();
    lead.setAttribute('aria-label', text);
    lead.innerHTML = text.split(/\s+/).map((w) => `<span class="sw" aria-hidden="true">${w}</span>`).join(' ');
    leadWords = $$('.sw', lead);
  }

  /* ---------------------------------------------------------- scroll loop */
  const nav = $('.nav');
  const heroTrack = $('.hero-track');
  const heroImg = $('.hero__media img');
  const heroShade = $('.hero__shade');
  const heroB = $('.hero__frame--b');
  const heroHint = $('.hero__hint');
  const heroMedia = $('.hero__media');
  const pathTrack = $('.path-track');
  const pathSec = $('.path');
  const intro = $('.path__intro');
  const steps = $$('.path__step');
  const railItems = $$('.path__rail span');
  const navSections = $$('[data-nav]');
  const navLinks = $$('.nav__links a');
  const linkTargets = navLinks.map((a) => $(a.getAttribute('href')));

  let lastY = scrollY, lastStep = -2;
  const progressOf = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - vh)); };

  const update = () => {
    const y = scrollY;

    // hero: frame A out, frame B in, photo eases back
    const hp = progressOf(heroTrack);
    const aOut = smooth(0.02, 0.18, hp);
    heroA.style.opacity = String(1 - aOut);
    heroA.style.transform = `translateY(${-aOut * 50}px)`;
    heroA.style.filter = aOut > 0.01 && !reduced ? `blur(${aOut * 6}px)` : '';
    const bIn = smooth(0.2, 0.38, hp);
    heroB.style.opacity = String(bIn);
    heroB.style.transform = `translateY(${(1 - bIn) * 50}px)`;
    heroB.style.visibility = bIn > 0.02 ? 'visible' : 'hidden';
    if (!reduced) {
      heroImg.style.setProperty('--hero-scale', (1.16 - hp * 0.1).toFixed(4));
      heroImg.style.setProperty('--hero-y', `${(-hp * 3).toFixed(3)}%`);
    }
    // curtain: the path section rises over the hero from ~41% of the track
    const cover = smooth(0.41, 1, hp);
    heroShade.style.setProperty('--shade', (1 + hp * 0.25 + cover * 0.6).toFixed(3));
    if (!reduced) {
      heroMedia.style.setProperty('--push-y', `${(-cover * 8).toFixed(2)}vh`);
      heroMedia.style.setProperty('--push-s', (1 - cover * 0.05).toFixed(4));
    }
    const pr = pathTrack.getBoundingClientRect().top / vh;
    pathSec.style.setProperty('--curtain-r', `${(clamp(pr) * 28).toFixed(1)}px`);
    pathSec.style.setProperty('--curtain-shadow', (clamp(pr * 4) * clamp((1 - pr) * 4) * 0.25).toFixed(3));
    heroHint && heroHint.style.setProperty('--hint', (1 - smooth(0, 0.15, hp)).toFixed(3));

    // path: stage 0 cloud, 1 gear, 2 chip, 3 code
    const pp = progressOf(pathTrack);
    const s = clamp((pp - 0.03) / 0.87) * 3;
    if (field) field.target = s;
    intro.style.setProperty('--intro-o', (1 - smooth(0.15, 0.6, s)).toFixed(3));
    intro.style.setProperty('--intro-y', `${(-smooth(0.15, 0.6, s) * 40).toFixed(1)}px`);
    pathSec.style.setProperty('--rail-o', smooth(0.4, 0.7, s).toFixed(3));
    const stepIdx = s < 0.55 ? -1 : s < 1.55 ? 0 : s < 2.55 ? 1 : 2;
    if (stepIdx !== lastStep) {
      steps.forEach((el, n) => el.classList.toggle('is-active', n === stepIdx));
      railItems.forEach((el, n) => el.classList.toggle('is-active', n === stepIdx));
      lastStep = stepIdx;
    }

    // about lead
    if (leadWords.length) {
      const r = lead.getBoundingClientRect();
      const p = clamp((vh * 0.85 - r.top) / (vh * 0.55));
      const n = leadWords.length;
      leadWords.forEach((w, k) => w.style.setProperty('--o', (0.18 + 0.82 * clamp(p * n - k)).toFixed(3)));
    }

    // nav colour follows the section under it
    for (const sec of [...navSections].reverse()) {
      const r = sec.getBoundingClientRect();
      if (r.top <= 36 && r.bottom > 36) { nav.dataset.theme = sec.dataset.nav; break; }
    }
    // hide while reading downward, show on the way up
    const past = y > heroTrack.offsetHeight;
    if (Math.abs(y - lastY) > 6) { nav.classList.toggle('is-hidden', past && y > lastY); lastY = y; }

    // active nav link
    navLinks.forEach((a, n) => {
      const el = linkTargets[n]; if (!el) return;
      const r = el.getBoundingClientRect();
      a.classList.toggle('is-active', r.top <= vh * 0.4 && r.bottom > vh * 0.4);
    });
  };

  let ticking = false;
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { update(); ticking = false; }); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  update();
})();
