(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s), $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches;
  const CFG = { follow: 18, rain: [1400, 4200], damp: 0.984 };   // tweak: page follow, rain timing, ripple life

  /* ============ SCROLL ============ */
  const lenis = window.Lenis && !reduce ? new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 }) : null;
  if (lenis) lenis.stop();
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault();
    lenis ? lenis.scrollTo(t, { duration: 1.8 }) : t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }));
  if (lenis) lenis.on('scroll', e => { if (Math.abs(e.velocity) > 1.6 && Math.random() < .25) drop(rnd(0, W), rnd(0, H), 34, 3); });

  /* ============ SOUND (WebAudio, no files) ============ */
  let A = null, mst = null, soundOn = true;
  const snd = $('#snd') || document.createElement('button');
  function audio() {
    if (A) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    A = new AC(); mst = A.createGain(); mst.gain.value = soundOn ? .7 : 0; mst.connect(A.destination);
    const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(mst);
    [110, 164.81, 220, 277.18].forEach(f => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; o.detune.value = rnd(-8, 8); g.gain.value = .035; o.connect(g); g.connect(lp); o.start(); });
    const nb = A.createBuffer(1, A.sampleRate * 3, A.sampleRate), d = nb.getChannelData(0); let l = 0;
    for (let i = 0; i < d.length; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3; }
    const n = A.createBufferSource(); n.buffer = nb; n.loop = true; const ng = A.createGain(); ng.gain.value = .5; n.connect(ng); ng.connect(lp); n.start();
  }
  function tone(f, dur = .5, g = .06, type = 'sine', slide = 0) {
    if (!A || !soundOn) return; const t = A.currentTime, o = A.createOscillator(), v = A.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + dur);
    v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .015); v.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(v); v.connect(mst); o.start(t); o.stop(t + dur + .05);
  }
  const bloop = () => tone(rnd(300, 520), .35, .05, 'sine', 2.2);
  const chime = () => { const f = [659, 784, 988, 1175][(Math.random() * 4) | 0]; tone(f, 1.4, .06); tone(f * 1.5, 1.8, .03); };
  function whoosh() {
    if (!A || !soundOn) return; const t = A.currentTime, s = A.createBufferSource(), b = A.createBuffer(1, A.sampleRate * 2, A.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    s.buffer = b; const f = A.createBiquadFilter(), g = A.createGain(); f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + 1.4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .5); g.gain.linearRampToValueAtTime(0, t + 1.6);
    s.connect(f); f.connect(g); g.connect(mst); s.start(t); s.stop(t + 1.7);
  }
  function toggleSound() {
    audio(); soundOn = !soundOn; if (mst) mst.gain.setTargetAtTime(soundOn ? .7 : 0, A.currentTime, .3);
    snd.textContent = soundOn ? '♪ on' : '♪ off'; dispatchEvent(new CustomEvent('sg:sound', { detail: soundOn }));
  }
  snd.addEventListener('click', toggleSound);
  document.addEventListener('visibilitychange', () => { if (A) document.hidden ? A.suspend() : A.resume(); });
  let lastTick = 0;
  document.addEventListener('pointerover', e => {
    const h = e.target.closest && e.target.closest('a,button'); $('#dot').classList.toggle('h', !!h);
    if (h && !touch && performance.now() - lastTick > 90) { lastTick = performance.now(); tone(rnd(900, 1300), .09, .025); }
  });

  /* ============ POND ============ */
  const cv = $('#pond'), ctx = cv.getContext('2d'), oc = document.createElement('canvas'), octx = oc.getContext('2d');
  let W, H, S, gw, gh, h0, h1, img, mx0, my0, mr, moon, pads = [];
  function init() {
    W = innerWidth; H = innerHeight; S = Math.max(touch ? 5 : 4, Math.round(Math.max(W, H) / (touch ? 240 : 300)) + QS);
    gw = Math.ceil(W / S); gh = Math.ceil(H / S); h0 = new Float32Array(gw * gh); h1 = new Float32Array(gw * gh);
    oc.width = gw; oc.height = gh; img = octx.createImageData(gw, gh); cv.width = W; cv.height = H;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = touch ? 'low' : 'high';
    mx0 = gw * .72; my0 = gh * .2; mr = Math.min(gw, gh) * .55;
    moon = new Float32Array(gw * gh);   // moon glow computed once, not every frame
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const k = Math.hypot((x - mx0) / mr, (y - my0) / (mr * .8)); if (k < 1) moon[y * gw + x] = Math.pow(1 - k, 2) * 70; }
    pads = Array.from({ length: W < 700 ? 4 : 7 }, () => ({ x: rnd(0, W), y: H * rnd(.25, .95), r: rnd(18, 44), a: rnd(0, 6.28), va: rnd(-.0015, .0015), vx: rnd(-.07, .07) }));
    fxc.width = W; fxc.height = H; measure();
  }
  function drop(x, y, amp, rad) {
    if (reduce) return; const cx = (x / S) | 0, cy = (y / S) | 0, r = Math.ceil(rad);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const d = Math.hypot(i, j); if (d > rad) continue; const X = cx + i, Y = cy + j;
      if (X < 1 || Y < 1 || X >= gw - 1 || Y >= gh - 1) continue; h0[Y * gw + X] += amp * (1 - d / rad);
    }
  }
  function step() {
    for (let y = 1; y < gh - 1; y++) { let i = y * gw + 1;
      for (let x = 1; x < gw - 1; x++, i++) h1[i] = ((h0[i - 1] + h0[i + 1] + h0[i - gw] + h0[i + gw]) * .5 - h1[i]) * CFG.damp; }
    const t = h0; h0 = h1; h1 = t;
  }
  function render() {
    const d = img.data;
    for (let y = 0; y < gh; y++) {
      const t = y / gh, br = 14 - 9 * t, bg = 48 - 30 * t, bb = 60 - 34 * t, yu = y ? y - 1 : 0, yd = y < gh - 1 ? y + 1 : y;
      for (let x = 0; x < gw; x++) {
        const xl = x ? x - 1 : 0, xr = x < gw - 1 ? x + 1 : x, i = y * gw + x;
        const l = (h0[y * gw + xr] - h0[y * gw + xl]) * .9 + (h0[yd * gw + x] - h0[yu * gw + x]) * 1.4;
        const mg = moon[i], g = mg ? mg * (1 + clamp(l * .05, -.6, .6)) : 0;
        const v = clamp(l * 1.1, -45, 110), o = i * 4;
        d[o] = br + g * .75 + v * .8; d[o + 1] = bg + g + v; d[o + 2] = bb + g * 1.1 + v * 1.05; d[o + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0); ctx.drawImage(oc, 0, 0, W, H);
    for (const p of pads) {
      p.x += p.vx; p.a += p.va; if (p.x < -60) p.x = W + 60; else if (p.x > W + 60) p.x = -60;
      const bob = h0[clamp((p.y / S) | 0, 0, gh - 1) * gw + clamp((p.x / S) | 0, 0, gw - 1)] * .25;
      ctx.save(); ctx.translate(p.x, p.y + bob); ctx.rotate(p.a); ctx.scale(1, .55);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, p.r, .3, Math.PI * 2 - .3); ctx.closePath();
      ctx.fillStyle = '#1d6a56'; ctx.fill(); ctx.strokeStyle = 'rgba(180,255,230,.25)'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.restore();
    }
  }

  /* ============ PARTICLES ============ */
  const fxc = $('#fx'), fctx = fxc.getContext('2d'), P = [], COL = ['#8ff0dc', '#ffffff', '#ffd9a0'];
  function burst(x, y, n, c) {
    for (let i = 0; i < n && P.length < (touch ? 450 : 1100); i++) {
      const a = rnd(0, 6.283), s = rnd(1, 6); P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, l: 1, d: rnd(.01, .028), r: rnd(1, 2.8), c: c || COL[(Math.random() * 3) | 0] });
    }
  }
  function drawP() {
    if (!P.length) { if (pdirty) { fctx.clearRect(0, 0, W, H); pdirty = false; } return; }
    pdirty = true; fctx.clearRect(0, 0, W, H);
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.vx *= .985; p.vy = p.vy * .985 + .05; p.x += p.vx; p.y += p.vy; p.l -= p.d;
      if (p.l <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; }
      fctx.globalAlpha = p.l; fctx.fillStyle = p.c; fctx.fillRect(p.x, p.y, p.r, p.r);
    }
    fctx.globalAlpha = 1;
  }

  /* ============ POINTER ============ */
  let px = innerWidth / 2, py = innerHeight / 2, lpx = px, lpy = py, tx = 0, ty = 0, mx = 0, my = 0, cx = px, cy = py;
  addEventListener('pointermove', e => {
    px = e.clientX; py = e.clientY; tx = px / innerWidth * 2 - 1; ty = py / innerHeight * 2 - 1;
    const v = Math.hypot(px - lpx, py - lpy); if (v > 14) { drop(px, py, clamp(v * .8, 10, 40), 2.5); lpx = px; lpy = py; }
  }, { passive: true });
  addEventListener('pointerdown', e => {
    audio(); drop(e.clientX, e.clientY, 140, 5); setTimeout(() => drop(e.clientX + 10, e.clientY + 6, 70, 4), 150);
    burst(e.clientX, e.clientY, 14); bloop();
  }, { passive: true });
  const items = $$('[data-d]').map(el => ({ el, d: +el.dataset.d * (CFG.follow / 12) }));

  /* ============ PORTAL INTRO ============ */
  const pname = $('#pname'), portal = $('#portal');
  ['SABUJ', 'GHORAI'].forEach(w => {
    const row = document.createElement('div');
    [...w].forEach((ch, i) => { const s = document.createElement('span'); s.textContent = ch; s.style.animationDelay = (i * .15) + 's'; row.appendChild(s); });
    pname.appendChild(row);
  });
  let entered = false;
  $('#enter').addEventListener('click', () => {
    if (entered) return; entered = true; audio(); whoosh(); setTimeout(chime, 700);
    $$('span', pname).forEach(s => {
      const r = s.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 22);
      s.style.animation = 'none'; s.style.transform = 'translate(' + rnd(-320, 320) + 'px,' + rnd(-320, 320) + 'px) rotate(' + rnd(-200, 200) + 'deg) scale(' + rnd(.2, 1.8) + ')'; s.style.opacity = 0;
    });
    $$('.ring,.pnote,.eyebrow,.enter', portal).forEach(e => { e.style.transition = 'opacity .8s'; e.style.opacity = 0; });
    drop(W / 2, H / 2, 160, 7);
    const t0 = performance.now(), R = Math.hypot(W, H) / 2 + 40;
    (function open(t) {
      const k = clamp((t - t0 - 350) / 1500, 0, 1), r = R * (1 - Math.pow(1 - k, 3));
      const m = 'radial-gradient(circle at 50% 50%,transparent ' + r + 'px,#000 ' + (r + 4) + 'px)';
      portal.style.webkitMaskImage = m; portal.style.maskImage = m;
      if (k < 1) requestAnimationFrame(open);
      else { portal.classList.add('gone'); dispatchEvent(new Event('sg:entered')); document.body.classList.remove('lock'); if (lenis) lenis.start(); $$('.hero .r').forEach((e, i) => setTimeout(() => e.classList.add('in'), 100 + i * 150)); }
    })(t0);
  });

  /* ============ HORIZONTAL JOURNEY + EXPLODED VIEW ============ */
  const hs = $('#journey'), track = $('#track'), hbar = $('#hbar'), bps = $('#blueprint'), stack = $('#stack');
  let hsMax = 0, hp = 0, ep = 0;
  function measure() { hsMax = Math.max(0, track.scrollWidth - innerWidth); hs.style.height = (hsMax + innerHeight) + 'px'; }

  /* ============ FIREFLIES GAME ============ */
  const play = $('#play'), score = $('#score'), FF = []; let caught = 0, playVis = false;
  for (let i = 0; i < 12; i++) {
    const el = document.createElement('button'); el.className = 'ff'; el.setAttribute('aria-label', 'Catch a firefly'); play.appendChild(el);
    const f = { el, bx: rnd(.1, .9), by: rnd(.2, .85), a: rnd(0, 6.28), s: rnd(.0006, .0014), rx: rnd(.03, .09), ry: rnd(.03, .08) };
    el.addEventListener('click', e => {
      e.stopPropagation(); caught++; score.textContent = caught; burst(e.clientX, e.clientY, 28, '#ffe9a8'); drop(e.clientX, e.clientY, 100, 4); chime();
      el.style.display = 'none';
      if (caught === 12) { $('#win').textContent = '— you caught them all ✦'; for (let k = 0; k < 8; k++) setTimeout(() => burst(rnd(0, W), rnd(0, H * .7), 40), k * 140); }
    });
    FF.push(f);
  }

  /* ============ REVEALS ============ */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; e.target.classList.add('in'); io.unobserve(e.target);
    if (e.target.dataset.n) count(e.target);
  }), { threshold: .15, rootMargin: '0px 0px -6% 0px' });
  $$('.r').filter(e => !e.closest('.hero')).forEach((e, i) => { e.style.transitionDelay = (i % 3) * 90 + 'ms'; io.observe(e); });
  $$('[data-n]').forEach(e => io.observe(e));
  new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { bps.classList.add('in'); chime(); } }), { threshold: .3 }).observe(bps);
  new IntersectionObserver(es => es.forEach(e => { playVis = e.isIntersecting; }), { threshold: .1 }).observe(play);
  function count(el) {
    const end = +el.dataset.n, plus = el.hasAttribute('data-p'), t0 = performance.now();
    (function s(t) { const p = Math.min((t - t0) / 1800, 1); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 4))) + (plus && p === 1 ? '+' : ''); if (p < 1) requestAnimationFrame(s); })(t0);
  }

  /* ============ LOOP ============ */
  let nextRain = 0, lastT = 0, acc = 0, fc = 0, frames = 0, ema = 16, lastHp = '', pdirty = false, QS = 0, lite = false;
  function frame(t) {
    if (lenis) lenis.raf(t);
    const dtm = Math.min(64, t - lastT); lastT = t; ema += (dtm - ema) * .05; frames++;
    if (entered || ++fc % 4 === 0) {                       // portal still closed: pond runs at quarter rate
      acc += dtm; let n = 0;
      while (acc >= 16.67 && n < 3) { if (!reduce) step(); acc -= 16.67; n++; }
      if (n === 3) acc = 0;
      if (!reduce && t > nextRain) { drop(rnd(0, W), rnd(H * .2, H), 70, 4); nextRain = t + rnd(CFG.rain[0], CFG.rain[1]); }
      render();
    }
    drawP();
    if (frames % 90 === 0 && ema > 26 && QS < 8 && !lite) { QS++; init(); ema = 16; }   // auto-lower pond detail if slow
    mx += (tx - mx) * .06; my += (ty - my) * .06;
    if (!touch && !reduce) {
      cv.style.transform = 'translate3d(' + (-mx * 16).toFixed(2) + 'px,' + (-my * 11).toFixed(2) + 'px,0) scale(1.05)';
      for (const it of items) it.el.style.transform = 'translate3d(' + (mx * it.d).toFixed(2) + 'px,' + (my * it.d * .7).toFixed(2) + 'px,0)';
      cx += (px - cx) * .18; cy += (py - cy) * .18; $('#dot').style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
    }
    const r = hs.getBoundingClientRect(), p = clamp(-r.top / Math.max(1, hs.offsetHeight - innerHeight), 0, 1);
    hp += (p - hp) * .14; const hv = hp.toFixed(4);
    if (hv !== lastHp) { lastHp = hv; track.style.transform = 'translate3d(' + (-hp * hsMax).toFixed(1) + 'px,0,0)'; hbar.style.transform = 'scaleX(' + hv + ')'; }
    const b = bps.getBoundingClientRect(), q = clamp((-b.top + innerHeight * .1) / Math.max(1, bps.offsetHeight - innerHeight * 1.2), 0, 1);
    ep += (q - ep) * .1;
    if (b.bottom > -50 && b.top < innerHeight + 50) {   // only touch the 3D stack while it is on screen
      stack.style.setProperty('--e', ep.toFixed(3));
      stack.style.transform = 'rotateX(' + (58 - ep * 6) + 'deg) rotateZ(' + (-38 + mx * 14 + ep * 12) + 'deg)';
    }
    if (playVis) { const pr = play.getBoundingClientRect(); for (const f of FF) { f.a += f.s * 16;
      f.el.style.left = ((f.bx + Math.sin(f.a) * f.rx) * 100) + '%'; f.el.style.top = ((f.by + Math.cos(f.a * 1.3) * f.ry) * pr.height) + 'px'; } }
    requestAnimationFrame(frame);
  }
  init(); let rz, lw = innerWidth, lh = innerHeight;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => {
    if (innerWidth !== lw || Math.abs(innerHeight - lh) > 140) { lw = innerWidth; lh = innerHeight; init(); } else measure();   // URL bar show/hide: no rebuild
  }, 200); });
  window.SG = {   // bridge used by react-ui.js
    go: id => { const t = $(id); if (!t) return; lenis ? lenis.scrollTo(t, { duration: 1.8 }) : t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); },
    toggleSound, setLite: v => { lite = v; QS = v ? 3 : 0; init(); }, get sound() { return soundOn; }
  };
  addEventListener('load', measure); if (window.ResizeObserver) new ResizeObserver(() => measure()).observe(track); if (document.fonts) document.fonts.ready.then(measure);
  $('#yr').textContent = new Date().getFullYear(); requestAnimationFrame(frame);
})();