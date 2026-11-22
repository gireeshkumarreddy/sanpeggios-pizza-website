// Offers page: flick or spin the deal pizza; the slice that stops under the pointer lifts out and its deal opens.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const safe = f => { try { f(); } catch (e) { console.warn('offers:', e); } };
  safe(() => {
    const wheel = $('#spin-wheel'); if (!wheel) return;
    const rot = $('.sw-rot', wheel), svg = $('.sw-svg', wheel), slices = $$('.sw-slice', wheel), side = $('.spin-side'), listBtns = $$('.spin-list button'), deals = $$('.deal');
    const LABELS = JSON.parse($('#deal-data').textContent), N = LABELS.length, STEP = 360 / N, C = 320, R = 280;
    const rad = a => a * Math.PI / 180, pt = (a, r) => [C + Math.cos(rad(a)) * r, C + Math.sin(rad(a)) * r];
    let holes = '', lines = '', tags = '';
    for (let i = 0; i < N; i++) {
      const a = -90 + i * STEP, [x1, y1] = pt(a - STEP / 2, R), [x2, y2] = pt(a + STEP / 2, R), [lx, ly] = pt(a, 184), [ex, ey] = pt(a - STEP / 2, R + 2);
      holes += `<path class="sw-hole" d="M${C},${C} L${x1.toFixed(1)},${y1.toFixed(1)} A${R},${R} 0 0 1 ${x2.toFixed(1)},${y2.toFixed(1)} Z"/>`;
      lines += `<line class="sw-line" x1="${C}" y1="${C}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}"/>`;
      const w = Math.max(110, LABELS[i].length * 14 + 34);
      tags += `<g class="sw-tag" data-x="${lx.toFixed(1)}" data-y="${ly.toFixed(1)}" data-r="${i * STEP}" transform="translate(${lx.toFixed(1)} ${ly.toFixed(1)}) rotate(${i * STEP})"><rect x="${-w / 2}" y="-24" width="${w}" height="48" rx="24"/><text text-anchor="middle" y="9">${LABELS[i]}</text></g>`;
      const P = aa => `${(50 + Math.cos(rad(aa)) * 76).toFixed(2)}% ${(50 + Math.sin(rad(aa)) * 76).toFixed(2)}%`;
      slices[i].style.clipPath = `polygon(50% 50%, ${P(a - STEP / 2)}, ${P(a)}, ${P(a + STEP / 2)})`;
    }
    $('.sw-holes', svg).innerHTML = holes; $('.sw-lines', svg).innerHTML = lines; $('.sw-labels', wheel).innerHTML = tags;
    const holeEls = $$('.sw-hole', svg), tagEls = $$('.sw-tag', wheel);
    const placeTag = (i, k) => { const t = tagEls[i], a = rad(-90 + i * STEP); t.setAttribute('transform', `translate(${(+t.dataset.x + Math.cos(a) * 62 * k).toFixed(1)} ${(+t.dataset.y + Math.sin(a) * 62 * k).toFixed(1)}) rotate(${t.dataset.r})`); };

    let ang = 0, vel = 0, mode = 'idle', tw = null, drag = null, sel = -1, raf = 0, last = 0, used = false, vis = true;
    const idxAt = a => ((Math.round(-a / STEP) % N) + N) % N;
    const nearest = (base, ref) => base + Math.round((ref - base) / 360) * 360;
    const center = () => { const r = wheel.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const apply = () => { rot.style.transform = `rotate(${ang.toFixed(2)}deg)`; };
    function lower() {
      if (sel < 0) return;
      slices[sel].classList.remove('up'); slices[sel].style.transform = ''; holeEls[sel].classList.remove('on'); tagEls[sel].classList.remove('on'); placeTag(sel, 0);
      deals[sel].hidden = true; side.classList.remove('has-deal'); listBtns.forEach(b => b.classList.remove('on')); sel = -1;
    }
    function lift(i) {
      sel = i; const a = rad(-90 + i * STEP), d = 9;
      slices[i].classList.add('up'); slices[i].style.transform = `translate(${(Math.cos(a) * d).toFixed(2)}%, ${(Math.sin(a) * d).toFixed(2)}%) scale(1.06)`;
      holeEls[i].classList.add('on'); tagEls[i].classList.add('on'); placeTag(i, 1);
      deals[i].hidden = false; side.classList.add('has-deal'); listBtns[i].classList.add('on');
      if (innerWidth < 1100) setTimeout(() => deals[i].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }), 350);
    }
    function loop(now) {
      raf = 0; const dt = last ? Math.min(.05, (now - last) / 1000) : .016; last = now;
      if (mode === 'free') { ang += vel * dt; vel *= Math.exp(-1.15 * dt); if (Math.abs(vel) < 30) settleTo(nearest(-idxAt(ang + vel * .15) * STEP, ang), 480); }
      else if (mode === 'tween') { const k = tw.d ? cl((now - tw.t0) / tw.d) : 1, e = 1 - Math.pow(1 - k, 3); ang = tw.a + (tw.b - tw.a) * e; if (k >= 1) { mode = 'idle'; ang = tw.b; lift(idxAt(ang)); } }
      else if (!used && !drag && !reduce) ang += 6 * dt;
      apply();
      if (!raf) { if (vis && (mode !== 'idle' || drag || (!used && !reduce))) raf = requestAnimationFrame(loop); else last = 0; }
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    function settleTo(b, d) { mode = 'tween'; tw = { a: ang, b, t0: performance.now(), d: reduce ? 0 : d }; kick(); }
    const touch = () => { used = true; wheel.classList.add('used'); };
    function spin(v) { lower(); touch(); if (reduce) { settleTo(-Math.floor(Math.random() * N) * STEP, 0); return; } mode = 'free'; vel = v; kick(); }
    const randomSpin = () => spin(780 + Math.random() * 560);
    function goTo(i) { lower(); touch(); settleTo(nearest(-i * STEP, ang) + 720, 1800); }

    wheel.addEventListener('pointerdown', e => {
      if (e.button > 0) return; const [cx, cy] = center();
      drag = { a: Math.atan2(e.clientY - cy, e.clientX - cx), t: performance.now(), v: 0, moved: 0, x: e.clientX, y: e.clientY };
      try { wheel.setPointerCapture(e.pointerId); } catch (_) {}
      wheel.classList.add('drag'); lower(); mode = 'idle'; touch(); kick();
    });
    wheel.addEventListener('pointermove', e => {
      if (!drag) return; const [cx, cy] = center(), a = Math.atan2(e.clientY - cy, e.clientX - cx);
      let d = (a - drag.a) * 57.2958; if (d > 180) d -= 360; if (d < -180) d += 360;
      const now = performance.now(), dt = Math.max(8, now - drag.t);
      drag.a = a; drag.t = now; drag.v = drag.v * .4 + (d / dt * 1000) * .6; drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
      ang += d; apply();
    });
    const up = () => {
      if (!drag) return; const d = drag; drag = null; wheel.classList.remove('drag');
      if (d.moved < 8) randomSpin(); else if (Math.abs(d.v) > 140) spin(cl(d.v, -1800, 1800)); else settleTo(nearest(-idxAt(ang) * STEP, ang), 420);
    };
    wheel.addEventListener('pointerup', up); wheel.addEventListener('pointercancel', up);
    wheel.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); randomSpin(); } });
    $$('.spin-go').forEach(b => b.addEventListener('click', randomSpin));
    $$('.deal-again').forEach(b => b.addEventListener('click', () => { randomSpin(); if (innerWidth < 1100) wheel.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); }));
    listBtns.forEach((b, i) => b.addEventListener('click', () => goTo(i)));
    new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis) kick(); }).observe(wheel);
    apply(); kick();
  });
})();
