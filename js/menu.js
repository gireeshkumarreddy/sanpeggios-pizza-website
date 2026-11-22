// Menu page: the category wheel, the rolling pizza lineup, watch it build, the category scenes and "my picks".
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const money = v => '$' + v.toFixed(2);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safe = f => { try { return f(); } catch (e) { console.warn('menu:', e); } };
  const DATA = JSON.parse($('#menu-data').textContent);

  // letters flip in, words never break apart; the last word of a multi-word title is drawn as an outline
  const flipText = (el, text, outlineLast = true) => {
    const words = text.split(' ');
    let n = 0;
    const word = w => '<span class="w">' + [...w].map(c => `<span class="ch" style="--n:${n++}">${esc(c)}</span>`).join('') + '</span>';
    const head = words.length > 1 && outlineLast ? words.slice(0, -1) : words, last = words.length > 1 && outlineLast ? words.slice(-1) : [];
    el.innerHTML = head.map(word).join(' ') + (last.length ? ' <em>' + last.map(word).join(' ') + '</em>' : '');
  };

  // ------------------------------------------------------------------ my picks: a tray that fills as you add dishes
  const Picks = safe(() => {
    const box = $('#picks'); if (!box) return null;
    const list = $('#pk-list'), ul = $('ul', list), thumbs = $('.pk-thumbs', box), count = $('.pk-count', box), total = $('.pk-total', box), openB = $('.pk-open', box);
    let items = [];
    try { items = JSON.parse(localStorage.getItem('sp-picks') || '[]').filter(x => x && x.n && typeof x.p === 'number'); } catch (_) { items = []; }
    const save = () => { try { localStorage.setItem('sp-picks', JSON.stringify(items)); } catch (_) {} };
    const setOpen = o => { list.hidden = !o; openB.setAttribute('aria-expanded', o); };
    function render() {
      box.hidden = !items.length; document.body.classList.toggle('has-picks', items.length > 0);
      thumbs.innerHTML = items.slice(-5).reverse().map(it => `<img src="${esc(it.i)}" alt="">`).join('');
      count.textContent = items.length + (items.length === 1 ? ' item' : ' items');
      total.textContent = money(items.reduce((a, b) => a + b.p, 0));
      ul.innerHTML = items.map((it, k) => `<li><img src="${esc(it.i)}" alt=""><span>${esc(it.n)}</span><b>${money(it.p)}</b><button type="button" data-k="${k}" aria-label="Remove ${esc(it.n)}">×</button></li>`).join('');
      if (!items.length) setOpen(false);
    }
    function fly(fromEl, src) {
      if (!fromEl || reduce) return;
      const r = fromEl.getBoundingClientRect(), t = thumbs.getBoundingClientRect(), s = Math.min(Math.max(r.width, 70), 220);
      const x0 = r.left + r.width / 2 - s / 2, y0 = r.top + r.height / 2 - s / 2, x1 = t.left + 4 - s / 2 + 22, y1 = t.top + t.height / 2 - s / 2;
      const img = new Image(); img.src = src; img.alt = ''; img.className = 'pk-fly'; img.style.width = img.style.height = s + 'px'; document.body.append(img);
      img.animate([{ transform: `translate(${x0}px, ${y0}px) scale(1) rotate(0deg)` }, { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 140}px) scale(.7) rotate(200deg)`, offset: .45 }, { transform: `translate(${x1}px, ${y1}px) scale(${44 / s}) rotate(360deg)`, opacity: .9 }], { duration: 850, easing: 'cubic-bezier(.45,0,.4,1)' }).onfinish = () => img.remove();
    }
    function add(it, fromEl) {
      const was = box.hidden; items.push(it); save(); render(); box.classList.remove('tuck');
      if (was) { box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); }
      requestAnimationFrame(() => fly(fromEl, it.i));
      if (!reduce) total.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 450, delay: 700, easing: 'ease-out' });
    }
    // tuck the bar away while scrolling down so it never sits on top of what you are reading; it comes back when you stop or scroll up
    let lastY = scrollY, idle = 0;
    addEventListener('scroll', () => {
      const y = scrollY; if (!list.hidden) { lastY = y; return; }
      if (y > lastY + 6) box.classList.add('tuck'); else if (y < lastY - 6) box.classList.remove('tuck');
      lastY = y; clearTimeout(idle); idle = setTimeout(() => box.classList.remove('tuck'), 900);
    }, { passive: true });
    openB.addEventListener('click', () => setOpen(list.hidden));
    ul.addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b) return; items.splice(+b.dataset.k, 1); save(); render(); });
    $('.pk-clear', box).addEventListener('click', () => { items = []; save(); render(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !list.hidden) setOpen(false); });
    render();
    return { add };
  });
  const flash = b => { b.classList.add('added'); setTimeout(() => b.classList.remove('added'), 900); };
  // picks go straight into the ordering app's bag when it is on the page (js/appbar.js)
  const addPick = (it, el) => window.SPBag ? window.SPBag.add({ kind: 'fixed', id: 'fixed', n: it.n, unit: it.p, img: it.i }, el) : Picks && Picks.add(it, el);
  $$('[data-pick]').forEach(b => b.addEventListener('click', () => {
    let it; try { it = JSON.parse(b.dataset.pick); } catch (_) { return; }
    addPick(it, b); flash(b);
  }));

  // ------------------------------------------------------------------ the category wheel
  safe(() => {
    const wheel = $('#mw-wheel'); if (!wheel) return;
    const Wd = DATA.wheel, N = Wd.length, STEP = 360 / N;
    const labels = $('.mw-labels', wheel), ls = $$('.mw-l', wheel), list = $$('.mw-list button'), dish = $('.mw-dish', wheel);
    const kick = $('.mw-kick span'), title = $('.mw-title'), desc = $('.mw-desc'), price = $('.mw-price'), go = $('.mw-go'), count = $('.mw-count');
    let ang = reduce ? 0 : 220, target = 0, cur = -1, drag = null, raf = 0;
    const wrapTo = (a, ref) => a + Math.round((ref - a) / 360) * 360;
    const idxOf = a => ((Math.round(-a / STEP) % N) + N) % N;
    const paint = () => {
      labels.setAttribute('transform', `rotate(${ang.toFixed(2)} 300 300)`);
      const i = idxOf(ang); ls.forEach((l, k) => l.classList.toggle('on', k === i));
    };
    const loop = () => {
      raf = 0;
      if (!drag) { ang += (target - ang) * (reduce ? 1 : .12); if (Math.abs(target - ang) < .03) ang = target; }
      paint();
      if (drag || ang !== target) raf = requestAnimationFrame(loop);
    };
    const kickLoop = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const center = () => { const r = wheel.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    function swapDish(src, alt) {
      const old = $$('.mw-img', dish), im = new Image(); im.className = 'mw-img'; im.alt = alt; im.src = src; im.decoding = 'async';
      dish.append(im);
      if (reduce) { old.forEach(o => o.remove()); return; }
      im.animate([{ opacity: 0, transform: 'rotate(-140deg) scale(.45)' }, { opacity: 1, transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      old.forEach(o => o.animate([{ opacity: 1, transform: getComputedStyle(o).transform === 'none' ? 'none' : getComputedStyle(o).transform }, { opacity: 0, transform: 'rotate(150deg) scale(.4)' }], { duration: 420, easing: 'ease-in', fill: 'forwards' }).onfinish = () => o.remove());
    }
    function show(i) {
      if (i === cur) return; cur = i; const w = Wd[i];
      list.forEach((b, k) => b.setAttribute('aria-current', k === i ? 'true' : 'false'));
      kick.textContent = `${String(i + 1).padStart(2, '0')} / ${N} · ${w.kick}`;
      flipText(title, w.title); desc.textContent = w.desc; price.textContent = w.price;
      go.href = w.href; go.innerHTML = esc(w.cta) + ' <b></b>';
      count.textContent = `${i + 1} of ${N}`;
      swapDish(w.img, w.title);
    }
    function goTo(i, extraTurn = 0) {
      i = ((i % N) + N) % N;
      target = wrapTo(-i * STEP, ang) - extraTurn * 360;
      show(i); kickLoop();
    }
    $('.mw-next').addEventListener('click', () => goTo(cur < 0 ? 1 : cur + 1));
    $('.mw-prev').addEventListener('click', () => goTo(cur < 0 ? N - 1 : cur - 1));
    $('.mw-spin').addEventListener('click', () => goTo(cur < 0 ? 1 + Math.floor(Math.random() * (N - 1)) : cur + 1 + Math.floor(Math.random() * (N - 1)), 1));
    list.forEach((b, k) => b.addEventListener('click', () => goTo(k)));
    wheel.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); goTo(cur + 1); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); goTo(cur < 0 ? N - 1 : cur - 1); }
    });
    wheel.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      const [cx, cy] = center();
      drag = { a: Math.atan2(e.clientY - cy, e.clientX - cx), v: 0, moved: 0, x: e.clientX, y: e.clientY, label: e.target.closest && e.target.closest('.mw-l'), t: performance.now() };
      try { wheel.setPointerCapture(e.pointerId); } catch (_) {}
      wheel.classList.add('drag'); kickLoop();
    });
    wheel.addEventListener('pointermove', e => {
      if (!drag) return;
      const [cx, cy] = center(), a = Math.atan2(e.clientY - cy, e.clientX - cx);
      let d = (a - drag.a) * 57.2958; if (d > 180) d -= 360; if (d < -180) d += 360;
      const now = performance.now(), dt = Math.max(8, now - drag.t);
      drag.a = a; drag.t = now; drag.v = drag.v * .5 + (d / dt * 16) * .5; drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
      ang += d;
    });
    const up = () => {
      if (!drag) return; const d = drag; drag = null; wheel.classList.remove('drag');
      if (d.moved < 6) { if (d.label) goTo(+d.label.dataset.i); else goTo(cur < 0 ? 1 : cur + 1); return; }
      const fling = ang + d.v * 9, i = idxOf(fling);
      target = wrapTo(-i * STEP, fling); show(i); kickLoop();
    };
    wheel.addEventListener('pointerup', up); wheel.addEventListener('pointercancel', up);
    $('.mw-img', dish).classList.add(reduce ? 'x' : 'drop');
    paint(); kickLoop();
  });

  // ------------------------------------------------------------------ the pizza lineup: pizzas roll along a track like wheels
  const WIB = safe(() => {
    const dlg = $('#wib'); if (!dlg || !dlg.showModal) return null;
    const steps = $('.wib-steps', dlg), cv = $('.wib-canvas', dlg), g = cv.getContext('2d'), drop = $('.wib-drop', dlg);
    const kick = $('.wib-kick', dlg), priceEl = $('.wib-price', dlg), sizeEl = $('.wib-size', dlg);
    const SPR = [[/pepperoni/i, 'pepperoni', 4, .13], [/mushroom/i, 'mushroom', 3, .12], [/green pepper/i, 'pepper', 3, .14], [/olive/i, 'olive', 4, .07], [/tomato/i, 'tomato', 3, .1], [/jalape|hot pepper/i, 'chilli', 2, .15], [/spinach|arugula|basil|pesto/i, 'basil', 4, .11]];
    const fin = new Image();
    let splats = [], timers = [], full = 0, raf = 0, cur = null, seed = 3;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const later = (ms, f) => timers.push(setTimeout(f, ms));
    function draw() {
      raf = 0; const S = cv.width, now = performance.now();
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, S, S); g.fillStyle = '#000';
      let busy = false;
      for (const s of splats) { const k = cl((now - s.t) / 520); if (k < 1) busy = true; const e = 1 - Math.pow(1 - k, 3); g.beginPath(); g.arc(s.x * S, s.y * S, s.r * S * e, 0, 6.283); g.fill(); }
      if (full) { const k = cl((now - full) / 700); if (k < 1) busy = true; g.beginPath(); g.arc(S / 2, S / 2, S * .72 * (1 - Math.pow(1 - k, 3)), 0, 6.283); g.fill(); }
      g.globalCompositeOperation = 'source-in';
      if (fin.complete && fin.naturalWidth) g.drawImage(fin, 0, 0, S, S);
      g.globalCompositeOperation = 'source-over';
      if (busy) raf = requestAnimationFrame(draw);
    }
    const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
    function sprinkle([, file, variants, size], count) {
      for (let i = 0; i < count; i++) {
        const r = 36 * Math.sqrt(rnd()), a = rnd() * 6.283, el = new Image();
        el.src = `assets/img/toppings/${file}-${i % variants + 1}.webp`; el.alt = '';
        el.style.cssText = `left:${(50 + r * Math.cos(a)).toFixed(1)}%;top:${(50 + r * Math.sin(a)).toFixed(1)}%;width:${size * 100}%;--r0:${(rnd() * 360) | 0}deg;--r1:${(rnd() * 360) | 0}deg;--dl:${i * 70}ms`;
        drop.append(el);
      }
    }
    function play() {
      if (!cur) return;
      timers.forEach(clearTimeout); timers = []; splats = []; full = 0; drop.innerHTML = ''; drop.classList.remove('fade');
      const tokens = cur.pie.d.split(/,\s*|\s+&\s+|\s+and\s+/i).map(t => t.replace(/^and\s+/i, '').trim()).filter(Boolean);
      const all = ['Dough, sauce & cheese', ...tokens];
      steps.innerHTML = all.map(t => `<li>${esc(t)}</li>`).join('');
      const lis = $$('li', steps), per = reduce ? 0 : 820, n = tokens.length, PER = Math.max(6, Math.round(64 / Math.max(n, 1)));
      fin.src = cur.pie.img; redraw();
      lis[0].classList.add('on'); later(per * .6, () => lis[0].classList.add('done'));
      tokens.forEach((t, j) => later(per * (j + 1), () => {
        lis[j + 1].classList.add('on');
        for (let k = 0; k < PER; k++) { const r = .4 * Math.sqrt(rnd()), a = rnd() * 6.283; splats.push({ x: .5 + r * Math.cos(a), y: .5 + r * Math.sin(a), r: .06 + rnd() * .05, t: performance.now() + k * 18 }); }
        const s = SPR.find(([re]) => re.test(t)); if (s && !reduce) sprinkle(s, 5);
        redraw(); later(per * .6, () => lis[j + 1].classList.add('done'));
      }));
      later(per * (n + 1) + 200, () => { full = performance.now(); redraw(); drop.classList.add('fade'); });
    }
    function open(pie, size, price, sizeLabel, from) {
      cur = { pie, size, price, sizeLabel, from };
      kick.textContent = pie.g + (pie.x ? ` · +$${pie.x}` : ''); $('#wib-title').innerHTML = esc(pie.n.split(' ').slice(0, -1).join(' ') || pie.n) + (pie.n.includes(' ') ? ` <em>${esc(pie.n.split(' ').slice(-1)[0])}</em>` : '');
      priceEl.textContent = money(price); sizeEl.textContent = sizeLabel;
      dlg.showModal(); play();
    }
    $('.wib-replay', dlg).addEventListener('click', play);
    $('.wib-x', dlg).addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { timers.forEach(clearTimeout); timers = []; });
    $('.wib-add', dlg).addEventListener('click', e => { if (!cur) return; addPick({ n: `${cur.pie.n} · ${cur.sizeLabel}`, p: cur.price, i: cur.pie.img }, $('.wib-stage', dlg)); flash(e.currentTarget); });
    return { open };
  });

  safe(() => {
    const track = $('.mpz-track'); if (!track) return;
    const P = DATA.pies, SZ = DATA.sizes, pies = $$('.mpz-pie', track), N = P.length;
    const name = $('.mpz-name'), kick = $('.mpz-kick'), desc = $('.mpz-desc'), tops = $('.mpz-tops'), sizeBtns = $$('.mpz-size'), groups = $$('.mpz-groups .chip');
    let pos = 0, target = 0, cur = -1, size = 2, drag = null, raf = 0, pz = 380, gap = 340;
    const measure = () => { const w = innerWidth; pz = Math.round(cl(w < 600 ? w * .6 : w * .27, 220, 420)); gap = pz * (w < 600 ? .8 : .95); track.style.setProperty('--pz', pz + 'px'); render(); };
    function render() {
      pies.forEach((el, i) => {
        const d = i - pos, ad = Math.abs(d);
        if (ad > 3.2) { el.style.visibility = 'hidden'; return; }
        el.style.visibility = '';
        const s = 1 - Math.min(ad, 2.4) * .24, x = Math.sign(d) * (Math.min(ad, 1) * gap + Math.max(0, ad - 1) * gap * .62);
        const rot = x / (pz / 2) * 57.2958 + i * 47;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${(ad * ad * 6).toFixed(1)}px, 0) scale(${s.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
        el.style.opacity = cl(2.9 - ad, 0, 1).toFixed(2); el.style.zIndex = 40 - Math.round(ad * 10);
      });
    }
    const loop = () => {
      raf = 0;
      if (!drag) { pos += (target - pos) * (reduce ? 1 : .12); if (Math.abs(target - pos) < .0015) pos = target; }
      render(); if (drag || pos !== target) raf = requestAnimationFrame(loop);
    };
    const kickLoop = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const priceOf = (i, s) => SZ[s][2] + P[i].x;
    const sizeLabel = s => `${SZ[s][0]} ${SZ[s][1]}`;
    function show(i) {
      if (i === cur) return; cur = i; const p = P[i];
      flipText(name, p.n); kick.textContent = `${p.g} · ${i + 1} of ${N}${p.x ? ` · +$${p.x}` : ''}`; desc.textContent = p.d;
      const tk = p.d.split(/,\s*|\s+&\s+|\s+and\s+/i).map(t => t.replace(/^and\s+/i, '').trim()).filter(Boolean);
      tops.innerHTML = tk.map((t, k) => `<span style="--n:${k}">${esc(t)}</span>`).join('');
      sizeBtns.forEach((b, s) => { $('em', b).textContent = money(priceOf(i, s)); });
      groups.forEach(g => g.setAttribute('aria-pressed', (P[i].g === 'Specialty') === (+g.dataset.go === 0) ? 'true' : 'false'));
      pies.forEach((el, k) => el.setAttribute('aria-current', k === i ? 'true' : 'false'));
    }
    const goTo = i => { target = cl(Math.round(i), 0, N - 1); show(target); kickLoop(); };
    $('.mpz-prev').addEventListener('click', () => goTo(cur - 1));
    $('.mpz-next').addEventListener('click', () => goTo(cur + 1));
    groups.forEach(g => g.addEventListener('click', () => goTo(+g.dataset.go)));
    sizeBtns.forEach((b, s) => b.addEventListener('click', () => { size = s; sizeBtns.forEach((x, k) => x.setAttribute('aria-pressed', k === s ? 'true' : 'false')); }));
    const watch = () => { const from = pies[cur]; WIB ? WIB.open(P[cur], size, priceOf(cur, size), sizeLabel(size), from) : null; };
    $('.mpz-watch').addEventListener('click', watch);
    $('.mpz-add').addEventListener('click', e => { addPick({ n: `${P[cur].n} · ${sizeLabel(size)}`, p: priceOf(cur, size), i: P[cur].img }, $('img', pies[cur])); flash(e.currentTarget); });
    track.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(cur + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(cur - 1); }
      else if (e.key === 'Enter' && e.target === track) watch();
    });
    track.addEventListener('pointerdown', e => {
      if (e.button > 0 || e.target.closest('.mpz-arrow')) return;
      drag = { x: e.clientX, y: e.clientY, p: pos, v: 0, lx: e.clientX, t: performance.now(), moved: 0, pie: e.target.closest('.mpz-pie'), id: e.pointerId, live: false };
    });
    track.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.live) { if (Math.abs(dx) < 6) { if (Math.abs(dy) > 10) drag = null; return; } drag.live = true; try { track.setPointerCapture(drag.id); } catch (_) {} track.classList.add('drag'); kickLoop(); }
      const now = performance.now(); drag.v = (e.clientX - drag.lx) / Math.max(8, now - drag.t); drag.lx = e.clientX; drag.t = now; drag.moved = Math.abs(dx);
      pos = cl(drag.p - dx / gap, -.45, N - .55);
    });
    const up = () => {
      if (!drag) return; const d = drag; drag = null; track.classList.remove('drag');
      if (!d.live) { if (d.pie) { const i = +d.pie.dataset.i; i === cur ? watch() : goTo(i); } return; }
      goTo(pos - d.v * 9);
    };
    track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up);
    track.addEventListener('click', e => { const b = e.target.closest('.mpz-pie'); if (b && e.detail === 0) { const i = +b.dataset.i; i === cur ? watch() : goTo(i); } });
    addEventListener('resize', measure);
    measure(); show(0);
    // the lineup rolls in from the right the first time it is seen
    if (!reduce) { pos = 3.2; render(); new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); kickLoop(); } }, { threshold: .3 }).observe(track); }
  });

  // ------------------------------------------------------------------ category scenes: the dish spins in with the scroll, cards are dealt, drag the dish to spin it
  safe(() => {
    const scenes = $$('[data-scene]'); if (!scenes.length) return;
    const st = scenes.map(s => ({ s, dish: $('.msc-dish', s), dir: s.classList.contains('msc-flip') ? -1 : 1, spin: 0, v: 0, drag: null, vis: false }));
    const deal = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('dealt'); deal.unobserve(e.target); } }), { threshold: .18 });
    scenes.forEach(s => deal.observe(s));
    let raf = 0;
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const vis = new IntersectionObserver(es => es.forEach(e => { const o = st.find(x => x.s === e.target); o.vis = e.isIntersecting; if (o.vis) kick(); }), { rootMargin: '120px 0px' });
    scenes.forEach(s => vis.observe(s));
    function loop() {
      raf = 0; let any = false; const H = innerHeight, small = innerWidth < 900;
      for (const o of st) {
        if (!o.vis) continue; any = true;
        const r = o.dish.parentElement.getBoundingClientRect(), p = cl((H - r.top) / (H * .85)), e = 1 - Math.pow(1 - p, 3);
        if (!o.drag) { o.spin += o.v; o.v *= .95; if (Math.abs(o.v) < .01) o.v = 0; }
        const x = reduce ? 0 : (1 - e) * (small ? 30 : 50) * o.dir, rot = reduce ? o.spin : (1 - e) * 220 * o.dir + (r.top + r.height / 2 - H / 2) * -.06 + o.spin;
        o.dish.style.transform = `translate3d(${x.toFixed(2)}%, 0, 0) rotate(${rot.toFixed(2)}deg) scale(${(reduce ? 1 : .72 + e * .28).toFixed(3)})`;
      }
      if (any) raf = requestAnimationFrame(loop);
    }
    st.forEach(o => {
      o.dish.addEventListener('pointerdown', e => { if (e.button > 0) return; o.drag = { x: e.clientX, s: o.spin, lx: e.clientX, live: false, id: e.pointerId, y: e.clientY }; });
      o.dish.addEventListener('pointermove', e => {
        if (!o.drag) return; const dx = e.clientX - o.drag.x;
        if (!o.drag.live) { if (Math.abs(dx) < 5) { if (Math.abs(e.clientY - o.drag.y) > 10) o.drag = null; return; } o.drag.live = true; try { o.dish.setPointerCapture(o.drag.id); } catch (_) {} }
        o.v = (e.clientX - o.drag.lx) * .5; o.drag.lx = e.clientX; o.spin = o.drag.s + dx * .7; kick();
      });
      const up = () => { if (!o.drag) return; const was = o.drag.live; o.drag = null; if (!was) { o.v = 26; kick(); } };
      o.dish.addEventListener('pointerup', up); o.dish.addEventListener('pointercancel', up);
      o.dish.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.v = 26; kick(); } });
    });
    addEventListener('scroll', kick, { passive: true });
  });
})();
