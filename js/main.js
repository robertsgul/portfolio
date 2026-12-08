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

  /* contact: "evolution". One particle divides again and again (1, 2, 4 ... 512)
     and grows into a large connected network that slowly turns: an idea becoming
     a finished project. Plays when the section comes into view; a click replays it.
     How it works: the final network's points are split k-d-tree style, so every
     generation is the centroids of 2^g clusters. Moving from generation g to g+1
     looks like each cluster dividing in two. */
  class EvoField {
    constructor(canvas, section, box) {
      this.c = canvas; this.ctx = canvas.getContext('2d'); this.sec = section; this.box = box;
      this.label = $('.evo__label', box);
      this.running = false; this.mouse = { x: -9999, y: -9999 };
      this.start0 = null; this.stageName = '';
      this.G = vw < 760 ? 8 : 9;                       // 256 or 512 parts
      this.build();
      this.layout();
      let to; addEventListener('resize', () => { clearTimeout(to); to = setTimeout(() => this.layout(), 150); }, { passive: true });
      section.addEventListener('pointermove', (e) => {
        const r = section.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        this.mouse.x = x * this.dpr; this.mouse.y = y * this.dpr;
        section.style.setProperty('--mx', `${x}px`); section.style.setProperty('--my', `${y}px`);
      });
      section.addEventListener('pointerleave', () => { this.mouse.x = this.mouse.y = -9999; });
      section.addEventListener('pointerdown', (e) => {
        if (reduced || e.target.closest('a')) return;
        this.start0 = performance.now() / 1000;      // replay from a single particle
      });
    }
    build() {
      const N = this.n = 1 << this.G;
      // final shape: a slightly irregular sphere of points (fibonacci spiral)
      const P = new Float32Array(N * 3);
      for (let k = 0; k < N; k++) {
        const y = 1 - (k + 0.5) / N * 2, rr = Math.sqrt(1 - y * y), th = k * 2.39996;
        const j = 0.9 + Math.random() * 0.16;
        P[k * 3] = Math.cos(th) * rr * j; P[k * 3 + 1] = y * j; P[k * 3 + 2] = Math.sin(th) * rr * j;
      }
      // k-d split: cent[g] holds, for every final point, the centroid of its cluster at generation g
      this.cent = Array.from({ length: this.G + 1 }, () => new Float32Array(N * 3));
      const split = (idx, g) => {
        let cx = 0, cy = 0, cz = 0;
        for (const i of idx) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; }
        cx /= idx.length; cy /= idx.length; cz /= idx.length;
        for (const i of idx) { const c = this.cent[g]; c[i * 3] = cx; c[i * 3 + 1] = cy; c[i * 3 + 2] = cz; }
        if (idx.length === 1) return;
        const spread = [0, 1, 2].map((a) => { let lo = 9, hi = -9; for (const i of idx) { lo = Math.min(lo, P[i * 3 + a]); hi = Math.max(hi, P[i * 3 + a]); } return hi - lo; });
        const ax = spread.indexOf(Math.max(...spread));
        idx.sort((a, b) => P[a * 3 + ax] - P[b * 3 + ax]);
        split(idx.slice(0, idx.length / 2), g + 1); split(idx.slice(idx.length / 2), g + 1);
      };
      split([...Array(N).keys()], 0);
      // links: each point to its three nearest neighbours in the final shape
      const edges = new Set();
      for (let a = 0; a < N; a++) {
        const near = [];
        for (let b = 0; b < N; b++) {
          if (a === b) continue;
          const dx = P[a * 3] - P[b * 3], dy = P[a * 3 + 1] - P[b * 3 + 1], dz = P[a * 3 + 2] - P[b * 3 + 2];
          near.push([dx * dx + dy * dy + dz * dz, b]);
        }
        near.sort((u, v) => u[0] - v[0]);
        for (let m = 0; m < 3; m++) { const b = near[m][1]; edges.add(a < b ? a * N + b : b * N + a); }
      }
      this.edges = Uint32Array.from(edges);
      this.px = new Float32Array(N); this.py = new Float32Array(N);
      this.vx = new Float32Array(N); this.vy = new Float32Array(N);
      this.depth = new Float32Array(N);
      this.gold = new Uint8Array(N);
      for (let k = 0; k < N; k++) this.gold[k] = Math.random() < 0.08 ? 1 : 0;
      this.extra = 70;
      this.ax = new Float32Array(this.extra); this.ay = new Float32Array(this.extra); this.as = new Float32Array(this.extra);
    }
    layout() {
      const dpr = this.dpr = Math.min(devicePixelRatio || 1, 2);
      const W = this.c.clientWidth, H = this.c.clientHeight;
      this.c.width = W * dpr; this.c.height = H * dpr;
      const sr = this.sec.getBoundingClientRect(), br = this.box.getBoundingClientRect();
      this.S = Math.min(br.height * 0.46, br.width * 0.42) * dpr;
      this.cx = (br.left - sr.left + br.width / 2) * dpr;
      this.cy = (br.top - sr.top + br.height / 2) * dpr;
      for (let k = 0; k < this.n; k++) { this.px[k] = this.cx; this.py[k] = this.cy; }
      for (let j = 0; j < this.extra; j++) { this.ax[j] = Math.random() * W * dpr; this.ay[j] = Math.random() * H * dpr; this.as[j] = Math.random() * 6.28; }
    }
    // evolution progress 0..G from seconds since start: a pause on the single particle, then one division every ~0.8 s
    progress(sec) {
      if (reduced) return this.G;
      const hold = 1.4, per = 0.8;
      if (sec < hold) return 0;
      const raw = (sec - hold) / per;
      if (raw >= this.G) return this.G;
      const g = Math.floor(raw), f = raw - g;
      return g + smooth(0.1, 0.9, f);
    }
    setStage(e) {
      const name = e < 0.5 ? 'One idea' : e < 3.5 ? 'A first prototype' : e < 6.5 ? 'Features connect' : 'A finished project';
      if (name === this.stageName || !this.label) return;
      this.stageName = name;
      this.label.classList.remove('is-in'); void this.label.offsetWidth;
      this.label.textContent = name; this.label.classList.add('is-in');
    }
    start() { if (this.running) return; this.running = true; requestAnimationFrame((t) => this.tick(t)); }
    stop() { this.running = false; }
    tick(now) {
      if (!this.running) return;
      const { ctx, c, dpr, mouse, S, cx, cy, n, G } = this, t = now / 1000;
      const r = this.sec.getBoundingClientRect();
      if (this.start0 === null && r.top < vh * 0.55) this.start0 = t;
      const e = this.start0 === null ? 0 : this.progress(t - this.start0);
      this.setStage(e);
      const g = Math.min(G - 1, Math.floor(e)), f = e - g;
      const A = this.cent[g], B = this.cent[g + 1];

      const yaw = t * 0.22, tilt = 0.32;
      const cyw = Math.cos(yaw), syw = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt);
      // the shape grows as it divides, from a seed to full size
      const grow = 0.22 + 0.78 * Math.pow(e / G, 0.6);
      const rad = 110 * dpr, rad2 = rad * rad;
      ctx.clearRect(0, 0, c.width, c.height);

      for (let k = 0; k < n; k++) {
        const x = lerp(A[k * 3], B[k * 3], f), y = lerp(A[k * 3 + 1], B[k * 3 + 1], f), z = lerp(A[k * 3 + 2], B[k * 3 + 2], f);
        const x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
        const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
        const p = 3.5 / (3.5 - z2 * grow);
        const tx = cx + x1 * S * grow * p, ty = cy - y2 * S * grow * p;
        this.depth[k] = (z2 + 1) / 2;
        let px = this.px[k], py = this.py[k], vx = this.vx[k], vy = this.vy[k];
        vx += (tx - px) * 0.1; vy += (ty - py) * 0.1;
        const dx = px - mouse.x, dy = py - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < rad2) { const fo = (1 - d2 / rad2) * 3 / Math.sqrt(d2 + 1); vx += dx * fo; vy += dy * fo; }
        vx *= 0.7; vy *= 0.7; px += vx; py += vy;
        this.px[k] = px; this.py[k] = py; this.vx[k] = vx; this.vy[k] = vy;
      }

      // links fade in once there are enough parts to connect
      const linkA = smooth(1, 6, e);
      if (linkA > 0.01) {
        ctx.lineWidth = dpr * 0.8;
        ctx.strokeStyle = `rgba(247, 248, 246, ${(0.26 * linkA).toFixed(3)})`;
        ctx.beginPath();
        for (let m = 0; m < this.edges.length; m++) {
          const a = Math.floor(this.edges[m] / n), b = this.edges[m] % n;
          if (this.depth[a] + this.depth[b] < 0.7) continue;       // skip links at the very back
          ctx.moveTo(this.px[a], this.py[a]); ctx.lineTo(this.px[b], this.py[b]);
        }
        ctx.stroke();
      }

      // particles: big and gold while there are few, finer and white as they multiply
      const few = 1 - smooth(0, 8, e);
      const size = (1.8 + 6 * few) * dpr;
      const pulse = e < 0.5 && !reduced ? 1 + 0.35 * Math.sin(t * 3.2) : 1;
      const glow2 = (rad * 1.5) ** 2;
      for (let k = 0; k < n; k++) {
        const dx = this.px[k] - mouse.x, dy = this.py[k] - mouse.y;
        const isGold = this.gold[k] || few > 0.55 || dx * dx + dy * dy < glow2;
        const a = 0.25 + 0.75 * this.depth[k];
        ctx.fillStyle = isGold ? `rgba(217, 178, 74, ${a})` : `rgba(247, 248, 246, ${a})`;
        const s = size * pulse * (0.7 + 0.5 * this.depth[k]);
        ctx.fillRect(this.px[k] - s / 2, this.py[k] - s / 2, s, s);
      }
      // a soft halo while it is still a single idea
      if (few > 0.5) {
        const h = ctx.createRadialGradient(cx, cy, 0, cx, cy, 70 * dpr * pulse);
        h.addColorStop(0, `rgba(217, 178, 74, ${0.35 * (few - 0.5) * 2})`); h.addColorStop(1, 'rgba(217, 178, 74, 0)');
        ctx.fillStyle = h; ctx.fillRect(cx - 80 * dpr, cy - 80 * dpr, 160 * dpr, 160 * dpr);
      }

      // ambient specks drifting up
      ctx.fillStyle = 'rgba(247, 248, 246, .4)';
      for (let j = 0; j < this.extra; j++) {
        if (!reduced) { this.ay[j] -= 0.25 * dpr; if (this.ay[j] < -10) { this.ay[j] = c.height + 10; this.ax[j] = Math.random() * c.width; } }
        ctx.beginPath(); ctx.arc(this.ax[j] + Math.sin(t * 0.5 + this.as[j]) * 12 * dpr, this.ay[j], 1.3 * dpr, 0, 6.283); ctx.fill();
      }
      requestAnimationFrame((tt) => this.tick(tt));
    }
  }
  const contactCanvas = $('.contact__canvas');
  const drift = contactCanvas ? new EvoField(contactCanvas, $('.contact'), $('.contact__mark')) : null;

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
