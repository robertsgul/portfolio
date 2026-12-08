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

  /* contact: "Say hello." drawn in particles. Scroll assembles it, the cursor
     scatters it (and lights particles gold), a click sends out a shockwave. */
  class Wordmark {
    constructor(canvas, section, box) {
      this.c = canvas; this.ctx = canvas.getContext('2d'); this.sec = section; this.box = box;
      this.running = false; this.form = 0; this.mouse = { x: -9999, y: -9999 };
      this.build();
      let to; addEventListener('resize', () => { clearTimeout(to); to = setTimeout(() => this.build(), 150); }, { passive: true });
      document.fonts && document.fonts.ready.then(() => this.build());
      section.addEventListener('pointermove', (e) => {
        const r = section.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        this.mouse.x = x * this.dpr; this.mouse.y = y * this.dpr;
        section.style.setProperty('--mx', `${x}px`); section.style.setProperty('--my', `${y}px`);
      });
      section.addEventListener('pointerleave', () => { this.mouse.x = this.mouse.y = -9999; });
      section.addEventListener('pointerdown', (e) => {
        if (reduced || e.target.closest('a')) return;
        const r = section.getBoundingClientRect();
        this.blast((e.clientX - r.left) * this.dpr, (e.clientY - r.top) * this.dpr);
      });
    }
    build() {
      const dpr = this.dpr = Math.min(devicePixelRatio || 1, 2);
      const W = this.c.clientWidth, H = this.c.clientHeight;
      this.c.width = W * dpr; this.c.height = H * dpr;
      const sr = this.sec.getBoundingClientRect(), br = this.box.getBoundingClientRect();
      const bx = br.left - sr.left, by = br.top - sr.top, bw = br.width, bh = br.height;
      const lines = W < 760 ? ['Say', 'hello.'] : ['Say hello.'];

      // draw the text into an offscreen canvas sized to the box, then sample it
      const off = document.createElement('canvas'); off.width = Math.ceil(bw); off.height = Math.ceil(bh);
      const g = off.getContext('2d');
      const setFont = (px) => { g.font = `500 ${px}px Geist, "Helvetica Neue", Arial, sans-serif`; if ('letterSpacing' in g) g.letterSpacing = `${(-0.045 * px).toFixed(1)}px`; };
      setFont(100);
      const widest = Math.max(...lines.map((l) => g.measureText(l).width));
      // fit the width, then shrink if ascenders + descenders would overflow the box
      let size = (bw / widest) * 100 * 0.99;
      const fit = () => {
        setFont(size);
        const m = lines.map((l) => g.measureText(l));
        const asc = m[0].actualBoundingBoxAscent || size * 0.72;
        const desc = m[m.length - 1].actualBoundingBoxDescent || 0;
        return { asc, desc, need: asc + size * 0.9 * (lines.length - 1) + desc + 6 };
      };
      let met = fit();
      if (met.need > bh) { size *= bh / met.need; met = fit(); }
      g.fillStyle = '#000'; g.textBaseline = 'alphabetic';
      const lineH = size * 0.9;
      // bottom-align the text in its box, leaving room for descenders (the y in "Say")
      const lastBase = bh - 3 - met.desc;
      lines.forEach((l, n) => g.fillText(l, 0, lastBase - (lines.length - 1 - n) * lineH));
      const data = g.getImageData(0, 0, off.width, off.height).data;
      let gap = Math.max(3, Math.round(size / 48));
      let pts;
      for (;;) {
        pts = [];
        for (let y = 0; y < off.height; y += gap) for (let x = 0; x < off.width; x += gap) if (data[(y * off.width + x) * 4 + 3] > 128) pts.push(x, y);
        if (pts.length / 2 <= 4200 || gap > 12) break;
        gap++;
      }
      const n = pts.length / 2, extra = 70;
      this.N = n + extra; this.nText = n;
      this.hx = new Float32Array(this.N); this.hy = new Float32Array(this.N);
      this.sx = new Float32Array(this.N); this.sy = new Float32Array(this.N);
      this.px = new Float32Array(this.N); this.py = new Float32Array(this.N);
      this.vx = new Float32Array(this.N); this.vy = new Float32Array(this.N);
      this.delay = new Float32Array(this.N); this.seed = new Float32Array(this.N); this.gold = new Uint8Array(this.N);
      for (let k = 0; k < this.N; k++) {
        if (k < n) { this.hx[k] = (bx + pts[k * 2]) * dpr; this.hy[k] = (by + pts[k * 2 + 1]) * dpr; this.delay[k] = (pts[k * 2] / bw) * 0.4 + Math.random() * 0.08; }
        else { this.hx[k] = Math.random() * W * dpr; this.hy[k] = Math.random() * H * dpr; this.delay[k] = 0; }
        this.sx[k] = Math.random() * W * dpr; this.sy[k] = Math.random() * H * 0.85 * dpr;
        this.px[k] = this.sx[k]; this.py[k] = this.sy[k];
        this.seed[k] = Math.random() * 6.283; this.gold[k] = Math.random() < 0.07 ? 1 : 0;
      }
      this.size = Math.max(1.6, gap * 0.48) * dpr;
    }
    blast(x, y) {
      for (let k = 0; k < this.N; k++) {
        const dx = this.px[k] - x, dy = this.py[k] - y, d = Math.sqrt(dx * dx + dy * dy) + 1;
        const f = Math.max(0, 1 - d / (420 * this.dpr)) * 38 * this.dpr;
        this.vx[k] += (dx / d) * f; this.vy[k] += (dy / d) * f;
      }
    }
    start() { if (this.running) return; this.running = true; requestAnimationFrame((t) => this.tick(t)); }
    stop() { this.running = false; }
    tick(now) {
      if (!this.running) return;
      const { ctx, c, dpr, mouse } = this, t = now / 1000;
      const r = this.sec.getBoundingClientRect();
      const target = reduced ? 1 : clamp((vh - r.top) / (vh * 0.8));
      this.form += (target - this.form) * 0.08;
      const rad = 120 * dpr, rad2 = rad * rad, glow2 = (rad * 1.5) ** 2;
      ctx.clearRect(0, 0, c.width, c.height);
      const white = [], gold = [], dim = [];
      for (let k = 0; k < this.N; k++) {
        const text = k < this.nText;
        let tx, ty;
        if (text) {
          const f = clamp((this.form - this.delay[k]) / 0.55), e = 1 - Math.pow(1 - f, 3);
          const fx = this.sx[k] + Math.sin(t * 0.3 + this.seed[k]) * 30 * dpr, fy = this.sy[k] + Math.cos(t * 0.25 + this.seed[k]) * 30 * dpr;
          tx = lerp(fx, this.hx[k], e); ty = lerp(fy, this.hy[k], e);
        } else {
          this.hy[k] -= 0.25 * dpr; if (this.hy[k] < -10) { this.hy[k] = c.height + 10; this.hx[k] = Math.random() * c.width; }
          tx = this.hx[k] + Math.sin(t * 0.5 + this.seed[k]) * 12 * dpr; ty = this.hy[k];
        }
        let px = this.px[k], py = this.py[k], vx = this.vx[k], vy = this.vy[k];
        vx += (tx - px) * 0.04; vy += (ty - py) * 0.04;
        const dx = px - mouse.x, dy = py - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < rad2) { const f = (1 - d2 / rad2) * 3 / Math.sqrt(d2 + 1); vx += dx * f; vy += dy * f; }
        vx *= 0.84; vy *= 0.84; px += vx; py += vy;
        this.px[k] = px; this.py[k] = py; this.vx[k] = vx; this.vy[k] = vy;
        (!text ? dim : (this.gold[k] || d2 < glow2) ? gold : white).push(px, py);
      }
      const s = this.size;
      ctx.fillStyle = 'rgba(247, 248, 246, .9)';
      for (let j = 0; j < white.length; j += 2) ctx.fillRect(white[j], white[j + 1], s, s);
      ctx.fillStyle = '#D9B24A';
      for (let j = 0; j < gold.length; j += 2) ctx.fillRect(gold[j], gold[j + 1], s, s);
      ctx.fillStyle = 'rgba(247, 248, 246, .45)';
      for (let j = 0; j < dim.length; j += 2) { ctx.beginPath(); ctx.arc(dim[j], dim[j + 1], 1.3 * dpr, 0, 6.283); ctx.fill(); }
      requestAnimationFrame((tt) => this.tick(tt));
    }
  }
  const contactCanvas = $('.contact__canvas');
  const drift = contactCanvas ? new Wordmark(contactCanvas, $('.contact'), $('.contact__mark')) : null;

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
