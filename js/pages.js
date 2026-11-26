// Inner pages: header, menu sheet, reveals, page hero motion and each page's interactive pieces.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const money = v => '$' + v.toFixed(2);
  const safe = f => { try { f(); } catch (e) { console.warn('pages:', e); } };

  // ------------------------------------------------------------------ header and menu sheet
  const bar = $('#bar'), hero = $('.phero'), sheet = $('#sheet'), menuBtn = $('.menu-btn');
  const always = document.body.classList.contains('page-solid');
  const solid = () => bar.classList.toggle('solid', always || !sheet.hidden || scrollY > (hero ? hero.offsetHeight - 90 : 10));
  addEventListener('scroll', solid, { passive: true }); solid();
  const setSheet = open => { sheet.hidden = !open; menuBtn.setAttribute('aria-expanded', open); menuBtn.firstElementChild.textContent = open ? 'Close' : 'Menu'; document.body.style.overflow = open ? 'hidden' : ''; solid(); };
  menuBtn.addEventListener('click', () => setSheet(sheet.hidden));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) setSheet(false); });
  $$('#sheet a').forEach(a => a.addEventListener('click', () => setSheet(false)));

  // ------------------------------------------------------------------ reveals and tilt
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .14, rootMargin: '0px 0px -6% 0px' });
  $$('.rv').forEach(el => { const sib = [...el.parentElement.children].filter(x => x.classList.contains('rv')); el.style.setProperty('--d', Math.min(sib.indexOf(el), 5) * 70 + 'ms'); io.observe(el); });
  if (fine && !reduce) $$('[data-tilt]').forEach(el => {
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); el.style.setProperty('--ry', ((e.clientX - r.left) / r.width - .5) * 8 + 'deg'); el.style.setProperty('--rx', (.5 - (e.clientY - r.top) / r.height) * 8 + 'deg'); });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
  });

  // ------------------------------------------------------------------ page hero: drifting wordmark rows, floating photos, toppings that dodge
  safe(() => {
    if (!hero) return;
    const rows = $$('.phero-rows .row', hero), floats = $$('.phero-float', hero), tops = $$('.phero-top', hero);
    const P = { x: 0, y: 0, tx: 0, ty: 0, px: -999, py: -999 };
    if (fine) addEventListener('pointermove', e => { P.tx = e.clientX / innerWidth * 2 - 1; P.ty = e.clientY / innerHeight * 2 - 1; P.px = e.clientX; P.py = e.clientY; }, { passive: true });
    const T = tops.map((el, i) => ({ el, x: 0, y: 0, vx: 0, vy: 0, ph: i * 1.7, kick: 0 }));
    T.forEach(t => t.el.addEventListener('pointerdown', () => { t.vy -= 18; t.vx += (Math.random() - .5) * 20; t.kick = performance.now(); }));
    let vis = true; new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) requestAnimationFrame(loop); }).observe(hero);
    function loop(now) {
      if (!vis) return;
      const t = now / 1000, sy = scrollY, W = innerWidth;
      P.x += (P.tx - P.x) * .06; P.y += (P.ty - P.y) * .06;
      rows.forEach((r, i) => { const d = i % 2 ? 1 : -1; r.style.transform = `translate3d(${d * (sy * .5 + (t * 16) % (W * .5)) - (d > 0 ? W * .5 : 0) + P.x * d * 20}px, ${P.y * 8}px, 0)`; });
      if (!reduce) floats.forEach((f, i) => { const k = i ? -1 : 1; f.style.transform = `translate3d(${P.x * 18 * k}px, ${Math.sin(t * .9 + i * 2) * 8 + P.y * 12 * k - sy * (i ? .16 : .08)}px, 0)`; });
      for (const p of T) {
        const r = p.el.getBoundingClientRect(), cx = r.left + r.width / 2 - p.x, cy = r.top + r.height / 2 - p.y;
        const dx = cx + p.x - P.px, dy = cy + p.y - P.py, d = Math.hypot(dx, dy);
        let fx = 0, fy = 0; if (d < 150 && d > .1) { const f = (1 - d / 150) * 2.6; fx = dx / d * f; fy = dy / d * f; }
        p.vx = (p.vx + fx - p.x * .07) * .86; p.vy = (p.vy + fy - p.y * .07) * .86; p.x += p.vx; p.y += p.vy;
        const bob = reduce ? 0 : Math.sin(t * 1.2 + p.ph) * 7;
        p.el.style.transform = `translate3d(${p.x}px, ${p.y + bob}px, 0) rotate(${(reduce ? 0 : t * 12) + p.ph * 50 + p.x}deg)`;
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  });

  // ------------------------------------------------------------------ our story: words light up as you read, counters, stacking chapters
  safe(() => {
    const p = $('[data-scrub]'); if (!p) return;
    const hot = /^(2000|Chelsea|Pat|Mike|Tim|Pegg|Sanford|homestyle|themselves\.|tradition\.)/;
    p.innerHTML = p.textContent.split(/(\s+)/).map(w => /^\s+$/.test(w) ? w : `<span class="sw${hot.test(w) ? ' hot-w' : ''}">${w}</span>`).join('');
    const words = $$('.sw', p);
    const run = () => {
      const r = p.getBoundingClientRect(), k = cl((innerHeight * .82 - r.top) / (r.height + innerHeight * .35));
      const n = Math.round(k * words.length);
      words.forEach((w, i) => { const on = i < n; w.classList.toggle('on', on); w.classList.toggle('hot', on && w.classList.contains('hot-w')); });
    };
    addEventListener('scroll', run, { passive: true }); run();
  });
  safe(() => {
    $$('[data-count]').forEach(el => {
      const end = +el.dataset.count, from = el.hasAttribute('data-plain') ? end - 25 : 0; el.textContent = from;
      new IntersectionObserver((es, ob) => {
        if (!es[0].isIntersecting) return; ob.disconnect();
        const t0 = performance.now(), go = now => { const k = Math.min(1, (now - t0) / 1400); el.textContent = Math.round(mix(from, end, 1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(go); };
        requestAnimationFrame(go);
      }, { threshold: .6 }).observe(el);
    });
  });
  safe(() => {
    const chaps = $$('.chap'); if (!chaps.length || reduce) return;
    const run = () => {
      if (innerWidth < 900) { chaps.forEach(c => c.style.transform = ''); return; }
      chaps.forEach((c, i) => {
        const next = chaps[i + 1]; if (!next) return;
        const k = cl(1 - (next.getBoundingClientRect().top - c.getBoundingClientRect().top) / c.offsetHeight);
        c.style.transform = `scale(${1 - k * .06})`; c.style.filter = `brightness(${1 - k * .25})`;
      });
    };
    addEventListener('scroll', run, { passive: true }); run();
  });

  // ------------------------------------------------------------------ menu: section tabs that follow the scroll
  safe(() => {
    const tabs = $$('.mtabs a'); if (!tabs.length) return;
    const secs = tabs.map(a => $(a.getAttribute('href')));
    const strip = $('.mtabs-in'), bar = $('#bar');
    const under = () => { $('.mtabs').style.top = `${bar.offsetHeight - 1}px`; };   // right under the header, whatever its height
    if (bar) { under(); if ('ResizeObserver' in window) new ResizeObserver(under).observe(bar); addEventListener('resize', under); }
    const run = () => {
      let cur = 0; secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < 190) cur = i; });
      tabs.forEach((a, i) => a.classList.toggle('on', i === cur));
      const a = tabs[cur]; if (a && strip.scrollWidth > strip.clientWidth) { const want = a.offsetLeft - strip.clientWidth / 2 + a.offsetWidth / 2; if (Math.abs(strip.scrollLeft - want) > 40) strip.scrollTo({ left: want, behavior: 'smooth' }); }
    };
    addEventListener('scroll', run, { passive: true }); run();
  });

  // ------------------------------------------------------------------ menu: build your own, priced from the real menu
  safe(() => {
    const sizesEl = $('#sizes'); if (!sizesEl) return;
    const D = window.SP, SZ = D ? D.sizes.map((s, i) => ({ in: parseInt(s.in, 10) || 12, name: s.n, price: D.byo.base[i], top: D.byo.top[i] })) : [{ in: 7, name: 'Small', price: 8.49, top: 1.50 }, { in: 12, name: 'Medium', price: 12.49, top: 1.75 }, { in: 14, name: 'Large', price: 14.49, top: 2.25 }, { in: 16, name: 'X-Large', price: 16.49, top: 2.75 }];
    const CR = D ? D.crusts : [{ add: 0 }, { add: 2, only: [2, 3] }, { add: 3, only: [1] }], fits = (c, s) => !CR[c] || !CR[c].only || CR[c].only.includes(s);
    const sizeBtns = $$('.size', sizesEl), crustBtns = $$('#crusts .chip'), topBtns = $$('#mb-tops .chip');
    const pie = $('#mb-pie'), inch = $('#mb-in'), total = $('#mb-total'), each = $('#tp-each'), layer = $('#mb-layer');
    const FILE = Object.fromEntries(Object.entries({ Pepperoni: 'pepperoni', 'Black Olives': 'olive', 'Green Olives': 'olive', 'Green Peppers': 'pepper', 'Banana Peppers': 'pepper', 'Hot Peppers': 'chilli', Jalapeños: 'chilli', Mushrooms: 'mushroom', 'Sun-Dried Tomatoes': 'tomato', Spinach: 'basil' }).map(([k, v]) => [k.toLowerCase(), v])), fileOf = n => FILE[String(n).toLowerCase()];
    let size = 2, crust = 0; const on = new Map(); let seed = 11;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    function render() {
      const s = SZ[size];
      sizeBtns.forEach((b, i) => b.setAttribute('aria-pressed', i === size));
      crustBtns.forEach((b, i) => { b.setAttribute('aria-pressed', i === crust); b.disabled = !fits(i, size) && (CR[i].only || []).length > 1; });
      const frac = .48 + (s.in - 7) / 9 * .52;
      pie.style.width = pie.style.height = (frac * 100) + '%';
      inch.textContent = s.in + '”'; inch.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 350, easing: 'ease-out' });
      layer.style.inset = ((1 - frac) / 2 * 100) + '%';
      const n = topBtns.filter(b => b.getAttribute('aria-pressed') === 'true').length;
      const price = s.price + n * s.top + ((CR[crust] || {}).add || 0);
      total.textContent = money(price); each.textContent = `${money(s.top)} each on a ${s.name}`;
    }
    sizeBtns.forEach((b, i) => b.addEventListener('click', () => { size = i; if (!fits(crust, size)) crust = 0; render(); }));
    crustBtns.forEach((b, i) => b.addEventListener('click', () => { if (b.disabled) return; crust = i; if (!fits(i, size) && CR[i].only) size = CR[i].only[0]; render(); }));
    topBtns.forEach(b => b.addEventListener('click', () => {
      const name = b.textContent.trim(), was = b.getAttribute('aria-pressed') === 'true'; b.setAttribute('aria-pressed', !was);
      if (was) { (on.get(name) || []).forEach(el => { el.classList.add('out'); setTimeout(() => el.remove(), 340); }); on.delete(name); }
      else if (fileOf(name)) {
        const els = []; for (let k = 0; k < 6; k++) {
          const r = 36 * Math.sqrt(rnd()), a = rnd() * 6.283, el = new Image();
          el.src = `assets/img/toppings/${fileOf(name)}-${k % 2 + 1}.webp`; el.alt = '';
          el.style.cssText = `left:${50 + r * Math.cos(a)}%;top:${50 + r * Math.sin(a)}%;width:${fileOf(name) === 'olive' ? 7 : 12}%;--r0:${(rnd() * 360) | 0}deg;--r1:${(rnd() * 360) | 0}deg;--dl:${k * 60}ms`;
          layer.append(el); els.push(el);
        }
        on.set(name, els);
      }
      render();
    }));
    render();
  });

  // ------------------------------------------------------------------ menu: the pizza that follows the pointer turns into the pie it is over
  safe(() => {
    const list = $$('.pies'), disc = $('#fav-disc'); if (!list.length || !disc || !fine || reduce) return;
    const spin = $('.fd-spin', disc), name = $('.fd-name', disc); let front = $('.fd-a', disc), back = $('.fd-b', disc), cur = null, on = false, dx = 0, dy = 0, tx = 0, ty = 0, rot = 0;
    $$('.pie[data-pizza]').forEach(li => {
      li.addEventListener('pointerenter', e => {
        const k = li.dataset.pizza; tx = e.clientX; ty = e.clientY;
        if (!on) { on = true; dx = tx; dy = ty; disc.classList.add('on'); requestAnimationFrame(follow); }
        if (k === cur) return; const first = !cur; cur = k;
        back.src = `assets/img/favs/${k}.webp?v=9`; back.style.zIndex = 2; front.style.zIndex = 1;
        back.getAnimations().forEach(a => a.cancel()); front.getAnimations().forEach(a => a.cancel());
        if (first) back.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1, fill: 'forwards' });
        else { back.animate([{ opacity: 0, transform: 'rotate(-150deg) scale(.3)' }, { opacity: 1, transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'forwards' }); front.animate([{ opacity: 1 }, { opacity: 0, transform: 'rotate(160deg) scale(.45)' }], { duration: 340, fill: 'forwards' }); }
        [front, back] = [back, front]; name.textContent = li.querySelector('h3').firstChild.textContent.trim();
      });
      li.addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; });
      li.addEventListener('pointerleave', () => { on = false; disc.classList.remove('on'); cur = null; });
    });
    const follow = () => { dx += (tx - dx) * .18; dy += (ty - dy) * .18; rot += .6 + (tx - dx) * .05; disc.style.transform = `translate3d(${dx + 40}px, ${dy - disc.offsetWidth / 2}px, 0)`; spin.style.transform = `rotate(${rot}deg)`; if (on) requestAnimationFrame(follow); };
  });

  // ------------------------------------------------------------------ catering: pick a tier, pizzas pop in
  safe(() => {
    const tiers = $$('.tier'); if (!tiers.length) return;
    const fill = t => { const box = $('.tier-pies', t), n = Math.min(+t.dataset.n, 24); box.innerHTML = ''; for (let i = 0; i < n; i++) { const im = new Image(); im.src = 'assets/img/pizza-m.webp'; im.alt = ''; im.style.setProperty('--dl', i * 35 + 'ms'); box.append(im); } };
    tiers.forEach(t => { t.addEventListener('click', () => { tiers.forEach(x => x.setAttribute('aria-pressed', x === t)); fill(t); }); if (fine) t.addEventListener('pointerenter', () => fill(t)); });
    new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); tiers.forEach((t, i) => setTimeout(() => fill(t), i * 300)); } }, { threshold: .3 }).observe(tiers[0]);
  });

  // ------------------------------------------------------------------ forms: check, then send to the team's inbox (read in the admin)
  const FORM_OF = { 'plan-form': 'catering', 'fr-form': 'franchise', 'contact-form': 'contact', 'job-form': 'jobs' };
  const readFile = file => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(file); });
  async function sendForm(f) {
    const btn = $('[type=submit]', f), err = $('.ferr', f), fields = {}; let file = null;
    err.hidden = true; btn.disabled = true; btn.classList.add('sending');
    try {
      for (const l of $$('.fgrid > label', f)) {
        const name = ($('.flabel', l) || l).firstChild.textContent.trim(), el = $('input, select, textarea', l); if (!el) continue;
        if (el.type === 'file') { const x = el.files[0]; if (x) { if (x.size > 3 * 1024 * 1024) throw new Error('The file can be up to 3 MB.'); file = { name: x.name, type: x.type, data: await readFile(x) }; } continue; }
        const v = el.type === 'radio' ? ($$(`input[name="${el.name}"]`, f).find(r => r.checked) || {}).value || '' : el.value; if (String(v).trim()) fields[name] = String(v);
      }
      const r = await fetch('/api/inbox', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ form: FORM_OF[f.id] || 'contact', page: location.pathname, fields, file, hp: f.elements.hp ? f.elements.hp.value : '' }) });
      const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || '');
    } catch (e) {
      err.textContent = (e && e.message ? e.message + ' ' : 'It did not send. ') + 'Please try again, or call us at (205) 623-2777.'; err.hidden = false; btn.disabled = false; btn.classList.remove('sending'); throw e;
    }
    btn.disabled = false; btn.classList.remove('sending');
  }
  // ------------------------------------------------------------------ forms
  safe(() => {
    $$('.sform').forEach(f => {
      const done = $('.fdone', f);
      $$('input[type=file]', f).forEach(inp => inp.addEventListener('change', () => { const s = inp.nextElementSibling; s.textContent = inp.files[0] ? inp.files[0].name : 'Upload file'; }));
      f.addEventListener('submit', e => {
        e.preventDefault(); let ok = true;
        $$('label', f).forEach(l => l.classList.remove('bad'));
        $$('[required]', f).forEach(el => { if (el.type === 'radio') { if (!$$(`input[name="${el.name}"]`, f).some(r => r.checked)) { el.closest('.fgrid > label').classList.add('bad'); ok = false; } } else if (!el.checkValidity() || !String(el.value).trim()) { el.closest('label').classList.add('bad'); ok = false; } });
        if (!ok) { const b = $('.bad', f); b && b.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); return; }
        const n = (f.elements.name && f.elements.name.value.trim().split(' ')[0]) || ''; $('.fname', f).textContent = n ? ', ' + n : '';
        sendForm(f).then(() => { done.hidden = false; done.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); }, () => {});
      });
      $('.freset', f).addEventListener('click', () => { f.reset(); done.hidden = true; $$('input[type=file]', f).forEach(i => i.nextElementSibling.textContent = 'Upload file'); });
    });
  });

  // ------------------------------------------------------------------ offers: scratch to reveal, tap a code to copy
  safe(() => {
    $$('.offer').forEach(card => {
      const cv = $('.scratch', card); if (!cv) return; const g = cv.getContext('2d');
      let w = 0, h = 0, drawing = false, last = null, checks = 0;
      const paint = () => {
        const r = card.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); w = r.width; h = r.height; cv.width = w * dpr; cv.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#FFE9BD'); gr.addColorStop(.5, '#F6D89A'); gr.addColorStop(1, '#FFE9BD'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.fillStyle = 'rgba(77,32,28,.08)'; for (let y = 0; y < h; y += 26) for (let x = (y / 26) % 2 * 13; x < w; x += 26) { g.beginPath(); g.arc(x, y, 3, 0, 6.283); g.fill(); }
        g.fillStyle = '#B00510'; g.font = '400 58px "Bebas Neue", Impact, sans-serif'; g.textAlign = 'center'; g.fillText('SCRATCH ME', w / 2, h / 2 - 6);
        g.font = '600 13px Inter, sans-serif'; g.fillStyle = '#4D201C'; g.fillText('A HANDMADE DEAL IS HIDING HERE', w / 2, h / 2 + 24);
      };
      const reveal = () => { cv.classList.add('done'); card.querySelector('.offer-in').animate([{ transform: 'scale(.96)' }, { transform: 'scale(1.02)' }, { transform: 'none' }], { duration: 500 }); };
      const scratchAt = (x, y) => { g.globalCompositeOperation = 'destination-out'; g.lineWidth = 46; g.lineCap = 'round'; g.beginPath(); if (last) g.moveTo(last[0], last[1]); else g.moveTo(x, y); g.lineTo(x, y); g.stroke(); last = [x, y]; };
      const cleared = () => { const d = g.getImageData(0, 0, cv.width, cv.height).data; let t = 0, n = 0; for (let i = 3; i < d.length; i += 4 * 97) { n++; if (d[i] < 20) t++; } return t / n; };
      cv.addEventListener('pointerdown', e => { drawing = true; last = null; cv.classList.add('started'); try { cv.setPointerCapture(e.pointerId); } catch (_) {} const r = cv.getBoundingClientRect(); scratchAt(e.clientX - r.left, e.clientY - r.top); });
      cv.addEventListener('pointermove', e => { if (!drawing) return; const r = cv.getBoundingClientRect(); scratchAt(e.clientX - r.left, e.clientY - r.top); if (++checks % 8 === 0 && cleared() > .45) { drawing = false; reveal(); } });
      const up = e => { if (!drawing) return; drawing = false; if (cleared() > .45) reveal(); };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('dblclick', reveal);
      let pressT = 0; cv.addEventListener('pointerdown', () => { clearTimeout(pressT); pressT = setTimeout(() => { if (!cv.classList.contains('done') && cleared() < .05) reveal(); }, 650); });
      cv.addEventListener('pointermove', () => clearTimeout(pressT)); cv.addEventListener('pointerup', () => clearTimeout(pressT));
      if (reduce) reveal(); else { paint(); document.fonts && document.fonts.ready.then(() => { if (!cv.classList.contains('started')) paint(); }); addEventListener('resize', () => { if (!cv.classList.contains('started') && !cv.classList.contains('done')) paint(); }); }
    });
    $$('.code').forEach(b => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.code); } catch (_) {}
      b.classList.add('copied'); $('i', b).textContent = 'Copied'; setTimeout(() => { b.classList.remove('copied'); $('i', b).textContent = 'Copy'; }, 1800);
    }));
  });

  // ------------------------------------------------------------------ locations: cards and map pins point at each other
  safe(() => {
    const pins = $$('.pin'), locs = $$('.loc'); if (!pins.length) return;
    const pick = (k, scroll) => {
      pins.forEach(p => p.classList.toggle('on', p.dataset.loc === k)); locs.forEach(l => l.classList.toggle('on', l.dataset.loc === k));
      if (scroll) { const l = locs.find(x => x.dataset.loc === k); l && l.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); }
    };
    locs.forEach(l => { l.addEventListener('pointerenter', () => pick(l.dataset.loc)); l.addEventListener('focus', () => pick(l.dataset.loc)); });
    pins.forEach(p => p.addEventListener('click', () => pick(p.dataset.loc, true)));
    if (!fine) { const ob = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) pick(e.target.dataset.loc); }), { rootMargin: '-45% 0px -45% 0px' }); locs.forEach(l => ob.observe(l)); }
  });

  // ------------------------------------------------------------------ contact: pick a store to see its number
  safe(() => {
    const chips = $$('#tel-chips .chip'), big = $('#tel-big'); if (!chips.length) return;
    chips.forEach(c => c.addEventListener('click', () => { chips.forEach(x => x.setAttribute('aria-pressed', x === c)); big.textContent = c.dataset.tel; big.href = c.dataset.href; big.animate([{ transform: 'scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 400, easing: 'ease-out' }); }));
  });

  // ------------------------------------------------------------------ gift card: tilts and shines with the pointer, flips on tap
  safe(() => {
    const c = $('#gcard'); if (!c) return;
    c.addEventListener('click', () => c.classList.toggle('flipped'));
    if (fine && !reduce) {
      c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; c.style.setProperty('--ry', (x - .5) * 26 + 'deg'); c.style.setProperty('--rx', (.5 - y) * 20 + 'deg'); c.style.setProperty('--gx', x * 100 + '%'); c.style.setProperty('--gy', y * 100 + '%'); });
      c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    }
  });

  // ------------------------------------------------------------------ loyalty: catch coins to reach 80 points
  safe(() => {
    const game = $('#coin-game'); if (!game) return;
    const field = $('#cg-field'), pts = $('#cg-pts'), bar = $('#cg-bar'), win = $('#cg-win');
    let score = 0, live = false, coins = [], last = 0, spawnT = 0, raf = 0;
    function spawn() {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'coin'; b.textContent = '+10'; b.setAttribute('aria-label', 'Catch coin, 10 points');
      const W = field.clientWidth; const c = { el: b, x: 10 + Math.random() * (W - 84), y: -70, v: 90 + Math.random() * 90 + score * 1.2, r: (Math.random() - .5) * 200, a: 0 };
      b.addEventListener('pointerdown', e => { e.preventDefault(); catchIt(c); }); b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') catchIt(c); });
      field.append(b); coins.push(c);
    }
    function catchIt(c) {
      if (c.got) return; c.got = true; c.el.classList.add('got'); setTimeout(() => c.el.remove(), 500);
      const plus = document.createElement('span'); plus.className = 'cg-plus'; plus.textContent = '+10'; plus.style.left = c.x + 14 + 'px'; plus.style.top = c.y + 'px'; field.append(plus); setTimeout(() => plus.remove(), 800);
      score = Math.min(80, score + 10); pts.textContent = score; bar.style.width = score / 80 * 100 + '%';
      if (score >= 80) { live = false; coins.forEach(k => k.el.remove()); coins = []; win.hidden = false; }
    }
    function loop(now) {
      raf = 0; if (!live) return;
      const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now; spawnT -= dt;
      if (spawnT <= 0 && coins.length < 7) { spawn(); spawnT = .55 + Math.random() * .4; }
      const H = field.clientHeight;
      coins = coins.filter(c => { if (c.got) return false; c.y += c.v * dt; c.a += c.r * dt; c.el.style.transform = `translate3d(${c.x}px, ${c.y}px, 0) rotate(${c.a}deg)`; if (c.y > H + 10) { c.el.remove(); return false; } return true; });
      raf = requestAnimationFrame(loop);
    }
    const start = () => { if (live || score >= 80) return; live = true; last = 0; if (!raf) raf = requestAnimationFrame(loop); };
    new IntersectionObserver(es => { if (es[0].isIntersecting) start(); else live = false; }, { threshold: .4 }).observe(game);
    $('#cg-again').addEventListener('click', () => { score = 0; pts.textContent = 0; bar.style.width = '0%'; win.hidden = true; start(); });
  });
})();
