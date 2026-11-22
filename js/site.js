(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, map = (p, a, b) => cl((p - a) / (b - a));
  const E = {
    out: x => 1 - Math.pow(1 - x, 3), in: x => x * x * x, io: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
    back: x => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2),
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const q = new URLSearchParams(location.search);
  const body = document.body;

  // ------------------------------------------------------------------ intro: the logo animation, 5 seconds
  // real seconds -> seconds on the original 10 s timeline (monotone cubic, so speed changes are smooth)
  const WARP = [[0, .10], [.55, 1.10], [.95, 2.00], [1.45, 3.10], [1.95, 4.10], [2.50, 5.20], [3.15, 6.30], [3.50, 7.00], [4.25, 8.00], [4.90, 8.50]];
  function pchip(P) {
    const n = P.length, xs = P.map(p => p[0]), ys = P.map(p => p[1]), h = [], d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } }
    return x => {
      if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0; while (x > xs[i + 1]) i++;
      const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
    };
  }
  async function runIntro() {
    const wrap = $('#intro'), cv = $('#intro-canvas');
    const skip = reduce || q.has('nointro') || (sessionStorage.getItem('sp:intro') && !q.has('intro'));
    if (skip) { wrap.remove(); body.classList.add('logo-landed'); enterHero(); return; }
    let done = false;
    const warp = pchip(WARP), END = WARP[WARP.length - 1][0];
    const fit = () => FILM.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
    try { await Promise.race([FILM.init(cv, 'assets/'), new Promise((_, rej) => setTimeout(() => rej(new Error('intro assets timed out')), 8000))]); }
    catch (e) { console.warn(e); wrap.remove(); body.classList.add('logo-landed'); enterHero(); return; }
    fit(); addEventListener('resize', fit);
    const finish = skipped => { if (done) return; done = true; removeEventListener('resize', fit); try { sessionStorage.setItem('sp:intro', '1'); } catch (e) {} handOver(wrap, cv, skipped); };
    $('#intro-skip').addEventListener('click', () => finish(true));
    if (q.get('intro') === 'seek') { window.__intro = t => { fit(); FILM.draw(warp(t)); }; window.__introEnd = () => finish(false); FILM.draw(warp(0)); return; }
    const t0 = performance.now();
    const loop = now => { if (done) return; const t = (now - t0) / 1000; FILM.draw(warp(Math.min(t, END))); if (t >= END) return finish(false); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  // the finished logo flies to the header while its red oval floods the screen and becomes the hero
  function handOver(wrap, cv, skipped) {
    if (skipped) { wrap.style.transition = 'opacity .35s'; wrap.style.opacity = 0; setTimeout(() => wrap.remove(), 380); body.classList.add('logo-landed'); enterHero(); return; }
    FILM.draw(8.5);
    const r = FILM.logoRect(), d = r.ovalR * 2 * .98;
    const logo = new Image(); logo.src = 'assets/img/logo.png'; logo.className = 'intro-logo'; logo.alt = '';
    logo.style.width = r.w + 'px'; logo.style.height = r.h + 'px'; logo.style.transform = `translate(${r.x}px, ${r.y}px)`;
    const flood = document.createElement('div'); flood.className = 'intro-flood';
    flood.style.cssText = `left:${r.ovalX - d / 2}px;top:${r.ovalY - d / 2}px;width:${d}px;height:${d}px`;
    body.append(flood, logo);
    const far = Math.hypot(Math.max(r.ovalX, innerWidth - r.ovalX), Math.max(r.ovalY, innerHeight - r.ovalY));
    const go = () => {
      const tg = $('.brand img').getBoundingClientRect();
      cv.style.opacity = 0; $('#intro-skip').remove();
      flood.style.transition = 'transform .75s cubic-bezier(.6, 0, .2, 1)'; flood.style.transform = `scale(${far / (d / 2) * 1.08})`;
      logo.style.transition = 'transform .9s cubic-bezier(.6, 0, .2, 1) .05s'; logo.style.transform = `translate(${tg.left}px, ${tg.top}px) scale(${tg.width / r.w})`;
      setTimeout(() => { enterHero(); wrap.remove(); flood.style.transition = 'opacity .45s'; flood.style.opacity = 0; }, 720);
      setTimeout(() => { body.classList.add('logo-landed'); logo.remove(); flood.remove(); }, 1180);
    };
    logo.decode ? logo.decode().then(go, go) : go();
  }

  // ------------------------------------------------------------------ hero scene
  const stage = $('#stage'), hero = $('.hero'), pizza = $('#pizza'), lady = $('#lady'), ladyImg = $('#lady img'), shout = $$('#shout > div'), panel = $('#story');
  const copyKids = [...$('#panel-copy').children], heroBits = [...$('#hero-copy').children], rows = $$('.row'), bar = $('#bar'), panelTop = $('.panel-top'), hint = $('.panel-top .hint');
  rows.forEach(r => { r.textContent = 'Sanpeggio’s  '.repeat(8); });

  // The pizza she holds, as an ellipse inside her picture: centre x, centre y, half-width, half-height (fractions of the picture) and tilt in degrees.
  const PZ = (ladyImg.dataset.pizza || '.5,.72,.42,.2,0').split(',').map(Number);
  // Toppings fall from the top of the screen and land on that pizza only. Each: kind, size (fraction of the pizza's width), how much it lies flat (1 = fully).
  const KIND = { pepperoni: [.14, 4, 1], basil: [.15, 4, 1], mushroom: [.145, 3, 1], olive: [.08, 4, 1], tomato: [.12, 3, 1], pepper: [.155, 3, 1], mozzarella: [.095, 3, .45], chilli: [.19, 2, .8] };
  const DROPS = ['pepperoni', 'basil', 'mushroom', 'olive', 'tomato', 'pepperoni', 'pepper', 'olive', 'basil', 'mozzarella', 'mushroom', 'pepperoni', 'olive', 'tomato', 'basil', 'chilli', 'pepper', 'mozzarella'];
  const used = {}, tops = [];
  DROPS.forEach((kind, i) => {
    used[kind] = (used[kind] || 0) % KIND[kind][1] + 1;
    const el = new Image(); el.src = `assets/img/toppings/${kind}-${used[kind]}.webp`; el.alt = ''; el.decoding = 'async'; el.draggable = false;
    $('#tops-front').append(el);
    // spread over the pizza like seeds in a sunflower, kept off the rim where her hands are
    const k = (i * 7) % DROPS.length, rad = .8 * Math.sqrt((k + .6) / DROPS.length), ang = k * 2.39996 + .6;
    const it = { el, kind, i, u: rad * Math.cos(ang), v: rad * Math.sin(ang), t0: .135 + i * .021, spin0: (i * 67) % 360, dir: i % 2 ? 1 : -1, phase: i * 1.9, kickT: -9, w: 0, h: 0, ar: 1 };
    el.addEventListener('pointerdown', () => { it.kickT = performance.now(); });
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) el.addEventListener('pointerenter', () => { if (performance.now() - it.kickT > 450) it.kickT = performance.now(); });
    tops.push(it);
  });

  let vw = 0, vh = 0, mobile = false, pinPx = 1, D = 0, ladyAR = 1, p = 0, ps = 0, forced = null, live = false;
  function measure() {
    vw = stage.clientWidth; vh = stage.clientHeight; mobile = vw < 760; pinPx = Math.max(1, hero.offsetHeight - vh); D = pizza.offsetWidth;
    ladyAR = (ladyImg.naturalWidth || 1) / (ladyImg.naturalHeight || 1);
    for (const it of tops) { it.el.style.display = mobile && it.i >= 13 ? 'none' : ''; it.ar = (it.el.naturalWidth || 1) / (it.el.naturalHeight || 1); }
  }

  function scene(now) {
    const tt = now / 1000;
    p = forced !== null ? forced : cl(scrollY / pinPx);
    ps = forced !== null ? forced : ps + (p - ps) * (reduce ? 1 : .14);
    if (Math.abs(p - ps) < .0004) ps = p;
    const a = E.back(map(ps, 0, .12)), c = E.io(map(ps, .62, .95));
    // the pointer leans the whole scene a little (set by play.js; zero on touch screens)
    const P = window.__ptr || { tx: 0, ty: 0, x: 0, y: 0 }; P.x += (P.tx - P.x) * .06; P.y += (P.ty - P.y) * .06;

    // giant wordmark rows drift, and slide against each other as you scroll
    const dim = mix(1, .3, map(ps, .05, .16));
    rows.forEach((r, i) => { const dir = i % 2 ? 1 : -1; r.style.transform = `translate3d(${dir * (ps * vw * .38 + (tt * 14) % (vw * .5)) - i * vw * .09 - (dir > 0 ? vw * .5 : 0) + P.x * dir * 18}px, ${P.y * 8}px, 0)`; r.style.opacity = dim; });

    // the top-down pizza turns slowly, then rolls away like a wheel as soon as you scroll
    const tr = E.io(map(ps, 0, .15)), dist = tr * (vw / 2 + D * .75);
    const px = vw / 2 - dist + P.x * 26, py = vh * (mobile ? .42 : .44) - Math.sin(Math.PI * tr) * vh * .05 + P.y * 16;
    pizza.style.transform = `translate3d(${px - D / 2}px, ${py - D / 2}px, 0) rotate(${tt * 6 - dist / (D / 2) * 57.3}deg) scale(${mix(1, .86, tr)})`;

    const hc = map(ps, 0, .07);
    heroBits.forEach((el, i) => { el.style.opacity = 1 - hc; el.style.transform = `translate3d(0, ${-hc * (24 + i * 14)}px, 0)`; });

    // the lady: peeking from the story card, up into the hero, then back down into the card
    const w1 = mobile ? vw * 1.14 : Math.min(vw * .60, vh * .98 * ladyAR), h1 = Math.min(.96 * vh, w1 / ladyAR);
    const w2 = mobile ? vw * .94 : vw * .44, h2 = Math.min((mobile ? .5 : .82) * vh, w2 / ladyAR);
    const top1 = vh - h1 * .985, top2 = vh - h2 * .985, xc2 = mobile ? .5 * vw : .73 * vw, peek = vh * (mobile ? .72 : .585);
    let h = mix(h2, h1, a), xc = mix(xc2, .5 * vw, a), top = mix(peek, top1, a);
    h = mix(h, h2, c); xc = mix(xc, xc2, c) - P.x * 12 * (1 - c); top = mix(top, top2, c) + Math.sin(tt * 1.3) * 4 * (1 - c) - P.y * 6 * (1 - c);
    const lw = h * ladyAR, lx = xc - lw / 2;
    lady.style.transform = `translate3d(${xc - vh * ladyAR / 2}px, ${top}px, 0) scale(${h / vh})`;

    const k = E.out(map(ps, .07, .2)), ko = map(ps, .57, .7);
    shout.forEach((s, i) => { s.style.opacity = k * (1 - ko); s.style.transform = `translate3d(${(1 - k) * (i ? .45 : -.45) * vw}px, ${-ps * 50}px, 0) scale(${mix(.8, 1, k)})`; });

    // the story card rises and takes over the screen
    const inset = mix(mobile ? 10 : 24, 0, c), rad = mix(28, 0, c);
    panel.style.transform = `translate3d(0, ${mix((mobile ? .80 : .78) * vh, 0, c)}px, 0)`;
    panel.style.clipPath = `inset(0 ${inset}px 0 ${inset}px round ${rad}px ${rad}px 0 0)`;
    panelTop.style.opacity = 1 - map(ps, .62, .74); hint.style.opacity = .7 * (1 - map(ps, 0, .06));
    copyKids.forEach((el, i) => { const r = E.out(map(ps, .72 + i * .035, .9 + i * .035)); el.style.opacity = r; el.style.transform = `translate3d(0, ${(1 - r) * 38}px, 0)`; });

    // toppings drop from the top of the screen straight onto her pizza, land with a little pop, and stay on it
    const pcx = lx + PZ[0] * lw, pcy = top + PZ[1] * h, prx = PZ[2] * lw, pry = PZ[3] * h, tilt = PZ[4] * Math.PI / 180, flat = pry / prx;
    for (const it of tops) {
      const [size, , lay] = KIND[it.kind];
      const ex = it.u * prx, ey = it.v * pry;                                   // the spot on the pizza, in its own ellipse
      const X = pcx + ex * Math.cos(tilt) - ey * Math.sin(tilt), Y = pcy + ex * Math.sin(tilt) + ey * Math.cos(tilt);
      const near = mix(.86, 1.1, (it.v + 1) / 2);                               // pieces at the front of the pizza are closer to us
      const s = size * 2 * prx * near, w = it.ar >= 1 ? s : s * it.ar, hh = it.ar >= 1 ? s / it.ar : s;
      if (w !== it.w) { it.w = w; it.h = hh; it.el.style.width = w + 'px'; it.el.style.height = hh + 'px'; }
      const u = map(ps, it.t0, it.t0 + .11), fall = E.in(Math.min(u / .78, 1)), land = map(u, .78, 1), pop = Math.sin(Math.PI * land);
      const kd = (now - it.kickT) / 1000, kick = kd >= 0 && kd < .5 ? Math.sin(Math.PI * kd / .5) : 0;
      const y = mix(-hh * 1.5, Y, fall) - pop * hh * .14 - kick * hh * 1.3;
      // pieces bound for the middle of the pizza start out to one side, so nothing drops across her face
      const sg = Math.abs(it.u) < .08 ? it.dir : Math.sign(it.u);
      const side = sg * Math.max(0, lw * .21 - Math.abs(ex)) * (1 - E.io(map(fall, .4, .97)));
      const x = X + side + Math.sin((1 - fall) * 4 + it.phase) * hh * .3 * (1 - fall);
      const lie = mix(1, mix(1, flat, lay), E.out(map(u, .55, .95))) + kick * (1 - flat) * .6;
      const spin = it.spin0 + it.dir * (1 - fall) * 300 + kick * it.dir * 180;
      it.el.style.transform = `translate3d(${x - w / 2}px, ${y - hh / 2}px, 0) rotate(${PZ[4]}deg) scale(1, ${Math.min(lie, 1)}) rotate(${spin}deg) scale(${(1 + .3 * pop + .2 * kick) * mix(1.25, 1, fall)})`;
    }
    bar.classList.toggle('solid', ps > .8 || scrollY > pinPx + 4);
  }

  // a pizza that rolls across the "why" section as it passes
  const roller = $('#roller'), why = $('.why');
  function roll() {
    const r = why.getBoundingClientRect(), H = innerHeight; if (r.bottom < -200 || r.top > H + 200) return;
    const pr = cl((H - r.top) / (H + r.height)), w = roller.offsetWidth, x = mix(-w * 1.1, innerWidth + w * .1, pr);
    roller.style.transform = `translate3d(${x}px, 0, 0) rotate(${x / (w / 2) * 57.3}deg)`;
  }
  // the build-your-own pizza turns a little as it passes through the screen
  const bPizza = $('#b-pizza');
  function turn() {
    if (!bPizza) return;
    const r = bPizza.getBoundingClientRect(), H = innerHeight; if (r.bottom < -100 || r.top > H + 100) return;
    bPizza.style.transform = `rotate(${((r.top + r.height / 2) - H / 2) * -.07}deg)`;
  }
  function frame(now) {
    if (live) { if (scrollY < hero.offsetHeight + 50 || forced !== null) scene(now); roll(); if (!reduce) turn(); }
    requestAnimationFrame(frame);
  }
  function enterHero() {
    measure(); live = true; body.classList.remove('booting'); body.classList.add('hero-in');
    // images report their size late: measure again once they have it
    Promise.all([...tops.map(t => t.el), ladyImg].map(im => im.decode ? im.decode().catch(() => {}) : 0)).then(measure);
  }
  addEventListener('resize', measure); addEventListener('orientationchange', measure);
  window.__scene = { set(v) { forced = v; }, get p() { return ps; } };

  // ------------------------------------------------------------------ page behaviour
  $('.ticker-in').innerHTML = '<span>Happiness is handmade</span>'.repeat(12);
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .14, rootMargin: '0px 0px -6% 0px' });
  $$('.rv').forEach(el => { const sib = [...el.parentElement.children].filter(x => x.classList.contains('rv')); el.style.setProperty('--d', Math.min(sib.indexOf(el), 5) * 70 + 'ms'); io.observe(el); });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce) {
    $$('[data-tilt]').forEach(el => {
      el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); el.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 9 + 'deg'); el.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 9 + 'deg'); });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
  }
  const sheet = $('#sheet'), menuBtn = $('.menu-btn');
  const setSheet = open => { sheet.hidden = !open; menuBtn.setAttribute('aria-expanded', open); menuBtn.firstElementChild.textContent = open ? 'Close' : 'Menu'; bar.classList.toggle('solid', open || ps > .8 || scrollY > pinPx + 4); };
  menuBtn.addEventListener('click', () => setSheet(sheet.hidden));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) setSheet(false); });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href'); setSheet(false);
    if (id === '#story') { e.preventDefault(); scrollTo({ top: pinPx * .985, behavior: reduce ? 'auto' : 'smooth' }); }
    else if (id === '#top') { e.preventDefault(); scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); }
  }));

  // ------------------------------------------------------------------ build your own pie: tap a topping, it drops onto the pizza
  if (bPizza) {
  const bLayer = $('#b-layer'), bSum = $('#b-sum'), chips = $$('#chips .chip');
  // chip -> image name, how many pictures of it exist, how many pieces to drop, size (fraction of the pizza's width)
  const PIECES = { pepperoni: ['pepperoni', 4, 7, .135], mushrooms: ['mushroom', 3, 6, .125], olives: ['olive', 4, 9, .07], peppers: ['pepper', 3, 5, .15], tomatoes: ['tomato', 3, 5, .105], hot: ['chilli', 2, 3, .17], cheese: ['mozzarella', 3, 6, .085] };
  const onPie = new Map(); let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  function addTopping(key) {
    const [file, variants, count, size] = PIECES[key], els = [];
    for (let n = 0; n < count; n++) {
      let x, y, tries = 0;
      const clash = () => [...bLayer.children].some(c => !c.classList.contains('out') && Math.hypot(parseFloat(c.style.left) - x, parseFloat(c.style.top) - y) < 9);
      do { const r = 37 * Math.sqrt(rnd()), a = rnd() * 6.283; x = 50 + r * Math.cos(a); y = 50 + r * Math.sin(a); tries++; } while (tries < 14 && clash());
      const el = new Image(); el.src = `assets/img/toppings/${file}-${n % variants + 1}.webp`; el.alt = '';
      el.style.cssText = `left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:${size * 100}%;--r0:${Math.round(rnd() * 360)}deg;--r1:${Math.round(rnd() * 360)}deg;--dl:${n * 70}ms`;
      bLayer.append(el); els.push(el);
    }
    onPie.set(key, els);
  }
  function removeTopping(key) {
    for (const el of onPie.get(key) || []) { el.style.setProperty('--dl', '0ms'); el.classList.add('out'); setTimeout(() => el.remove(), 360); }
    onPie.delete(key);
  }
  function sumUp() {
    const names = chips.filter(c => c.getAttribute('aria-pressed') === 'true').map(c => c.textContent.trim().toLowerCase());
    bSum.textContent = names.length ? `On your pie: ${names.join(', ')}.` : 'Cheese pizza. Add a topping.';
  }
  chips.forEach(c => c.addEventListener('click', () => { const on = c.getAttribute('aria-pressed') !== 'true'; c.setAttribute('aria-pressed', on); on ? addTopping(c.dataset.kind) : removeTopping(c.dataset.kind); sumUp(); }));
  $('#b-reset').addEventListener('click', () => { chips.forEach(c => { if (c.getAttribute('aria-pressed') === 'true') { c.setAttribute('aria-pressed', 'false'); removeTopping(c.dataset.kind); } }); sumUp(); });
  // the first time the pizza scrolls into view, drop pepperoni on it to show what the buttons do
  new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); if (!onPie.size) chips[0].click(); } }, { threshold: .45 }).observe(bPizza);
  }

  // ------------------------------------------------------------------ favourites: the pizza following the pointer turns into whichever dish it is over
  const favList = $('#fav-list'), disc = $('#fav-disc');
  const favSrc = k => `assets/img/favs/${k}.webp?v=9`;
  // fetch the six pizzas before the list is reached, so every swap is instant
  new IntersectionObserver((es, ob) => { if (!es[0].isIntersecting) return; ob.disconnect(); $$('#fav-list a[data-pizza]').forEach(a => { const i = new Image(); i.src = favSrc(a.dataset.pizza); }); }, { rootMargin: '600px 0px' }).observe(favList);
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce) {
    const spin = $('.fd-spin', disc), name = $('.fd-name', disc);
    let front = $('.fd-a', disc), back = $('.fd-b', disc), cur = null;
    let dx = 0, dy = 0, tx = 0, ty = 0, rot = 0, on = false, dh = 0;
    function dish(a) {
      const k = a.dataset.pizza; if (!k || k === cur) return;
      const first = !cur; cur = k;
      back.src = favSrc(k); back.style.zIndex = 2; front.style.zIndex = 1;
      back.getAnimations().forEach(x => x.cancel()); front.getAnimations().forEach(x => x.cancel());
      if (first) back.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1, fill: 'forwards' });
      else {
        back.animate([{ opacity: 0, transform: 'rotate(-150deg) scale(.3)' }, { opacity: 1, transform: 'rotate(14deg) scale(1.07)', offset: .7 }, { opacity: 1, transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.3, .7, .3, 1)', fill: 'forwards' });
        front.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'rotate(160deg) scale(.45)' }], { duration: 360, easing: 'cubic-bezier(.5, 0, .9, .4)', fill: 'forwards' });
      }
      [front, back] = [back, front];
      name.textContent = a.querySelector('h3').getAttribute('aria-label') || a.querySelector('h3').textContent;
      name.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'ease-out' });
    }
    $$('#fav-list a[data-pizza]').forEach(a => a.addEventListener('pointerenter', () => dish(a)));
    favList.addEventListener('pointermove', e => {
      tx = e.clientX; ty = e.clientY;
      if (!on) { on = true; dx = tx; dy = ty; dh = disc.offsetWidth; disc.classList.add('on'); const a = e.target.closest('a[data-pizza]'); if (a) dish(a); requestAnimationFrame(follow); }
    });
    favList.addEventListener('pointerleave', () => { on = false; disc.classList.remove('on'); });
    const follow = () => {
      dx += (tx - dx) * .16; dy += (ty - dy) * .16; rot += (tx - dx) * .06 + .35;
      disc.style.transform = `translate3d(${dx + 40}px, ${dy - dh / 2}px, 0)`; spin.style.transform = `rotate(${rot}deg)`;
      if (on) requestAnimationFrame(follow);
    };
  }

  requestAnimationFrame(frame);
  runIntro();
})();
