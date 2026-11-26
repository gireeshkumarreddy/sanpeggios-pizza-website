// Catering page: the rider plays by itself once the page opens (no scrolling needed): he rides across, he brakes, the box opens, red floods out and the party packs pop out;
// then the catering menu tabs and the plan form (pack sizing from the head count, the little rider rides off on send).
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
  const inOut = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2, out3 = t => 1 - Math.pow(1 - t, 3);
  const money = v => '$' + v.toFixed(2);
  const safe = f => { try { f(); } catch (e) { console.warn('catering:', e); } };

  // ------------------------------------------------------------------ the ride
  safe(() => {
    const ride = $('.ride'); if (!ride) return;
    const stage = $('.ride-stage', ride), rider = $('.rider', stage), wheels = $$('.wheel', rider), openImg = $('.rb-open', rider), puffs = $('.puffs', rider);
    const copy = $('.ride-copy', stage), signs = $$('.sign', stage), packs = $$('.pack', stage), feed = $('.ride-feed', stage), hint = $('.ride-hint', stage), flood = $('.ride-flood', stage), road = $('.road', stage);
    const rowsInk = $$('.ride-rows.ink div', stage), rowsCream = $$('.ride-rows.cream div', stage), streaks = $$('.streaks i', stage);
    let W = 0, H = 0, rw = 0, rh = 0, rTop = 0, x0 = 0, x1 = 0, tyre = 1, small = false, targets = [];
    let xs = null, speed = 0, tilt = 0, raf = 0, live = true, lastPuff = 0, p = reduce ? 1 : 0, t0 = 0;
    const HOLD = 1600, PLAY = 7200;   // the headline stays a moment, then the ride plays through in about seven seconds
    function measure() {
      W = stage.clientWidth; H = stage.clientHeight; small = W < 900;
      rw = rider.offsetWidth; rh = rider.offsetHeight; rTop = H - (road.offsetHeight - 24) - rh;
      x0 = small ? -rw * .42 : -rw * .1; x1 = small ? (W - rw) / 2 : W * .54; tyre = rw * .1207;
      stage.style.setProperty('--pole', '0px');
      signs.forEach(s => { $('i', s).style.height = Math.max(40, H - road.offsetHeight - rTop + 16) + 'px'; });
      const pw = packs[0].offsetWidth, ph = packs[0].offsetHeight;
      targets = small
        ? [[W * .035, 92 + 40, -4], [W * .35, 92 + 30, 2], [W * .665, 92 + 40, 5]]
        : [[W * .05, H * .25, -8], [W * .22, H * .16, 3], [W * .39, H * .1, 9]];
      if (small) stage.style.setProperty('--packs-bottom', (92 + 40 + ph) + 'px');
      targets.forEach(t => { t[0] = Math.min(t[0], W - pw - 6); });
      xs = null;
    }
    function puff(now, moving) {
      if (reduce || now - lastPuff < (moving ? 110 : 420)) return; lastPuff = now;
      const i = document.createElement('i'); puffs.append(i);
      const s = .6 + Math.random() * .7, dx = -(moving ? 160 : 70) - Math.random() * 60, dy = -30 - Math.random() * 50;
      i.animate([{ transform: `translate(0, 0) scale(${s * .5})`, opacity: .9 }, { transform: `translate(${dx}%, ${dy}%) scale(${s * 1.6})`, opacity: 0 }], { duration: 900 + Math.random() * 400, easing: 'ease-out' }).onfinish = () => i.remove();
    }
    function frame(now) {
      raf = 0; if (!live) return;
      if (!reduce) { if (!t0) t0 = now; p = cl((now - t0 - HOLD) / PLAY); }
      // rider position: eased along the road between p .06 and .5, smoothed so fast scrolling still looks like riding
      const tx = mix(x0, x1, inOut(cl((p - .06) / .44)));
      if (xs === null || reduce) xs = tx;
      const prev = xs; xs += (tx - xs) * .16; const v = xs - prev; const acc = v - speed; speed = v;
      tilt += (cl(-acc * .9, -2.2, 2.2) - tilt) * .2;
      const bob = Math.abs(speed) > .3 ? Math.sin(xs / 22) * 1.4 : Math.sin(now / 260) * .6;
      rider.style.transform = `translate3d(${xs.toFixed(1)}px, ${bob.toFixed(2)}px, 0) rotate(${tilt.toFixed(2)}deg)`;
      const rot = (xs - x0) / tyre * 57.2958; wheels.forEach(w => { w.style.rotate = rot.toFixed(1) + 'deg'; });
      const blur = cl((Math.abs(speed) - 1.5) / 7); rider.style.setProperty('--blur', blur.toFixed(2));
      streaks.forEach((s, i) => { const len = 120 + i * 60; s.style.width = len + 'px'; s.style.left = (xs - len + rw * (.04 + i * .03)) + 'px'; s.style.top = (rTop + rh * (.3 + i * .15)) + 'px'; s.style.opacity = (blur * .9).toFixed(2); });
      if (p < .5) puff(now, Math.abs(speed) > .4);
      // headline out, signs flip up one by one, then fold away as the box opens
      const c = cl((p - .03) / .12); copy.style.opacity = (1 - c).toFixed(3); copy.style.transform = `translate3d(${(-c * 60).toFixed(1)}px, 0, 0)`; copy.style.visibility = c >= 1 ? 'hidden' : '';
      signs.forEach((s, i) => { const k = out3(cl((p - (.15 + i * .09)) / .07)), gone = cl((p - .48) / .05); s.style.setProperty('--fold', ((1 - k) * 90).toFixed(1) + 'deg'); s.style.opacity = (1 - gone).toFixed(2); });
      // the lid opens, steam, the red flood pours out of the box
      const lid = cl((p - .5) / .03); openImg.style.opacity = lid.toFixed(2); rider.style.setProperty('--steam', cl((p - .51) / .04).toFixed(2));
      const bx = xs + rw * .18, by = rTop + rh * .2, fk = out3(cl((p - .52) / .14));
      flood.style.setProperty('--fx', bx.toFixed(0) + 'px'); flood.style.setProperty('--fy', by.toFixed(0) + 'px'); flood.style.setProperty('--fr', (fk * Math.hypot(W, H) * 1.05).toFixed(0) + 'px');
      // packs fly out of the box to their places
      const pw = packs[0].offsetWidth, ph = packs[0].offsetHeight;
      packs.forEach((el, i) => {
        const t = cl((p - (.56 + i * .045)) / .13), e = out3(t), [tx2, ty2, tr] = targets[i];
        const x = mix(bx - pw / 2, tx2, e), y = mix(by - ph / 2, ty2, e) - Math.sin(Math.PI * t) * H * .16;
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${(tr * e + (1 - e) * -70).toFixed(1)}deg) scale(${(.2 + .8 * e).toFixed(3)})`;
        el.style.opacity = cl(t * 4).toFixed(2); el.style.pointerEvents = t > .9 ? 'auto' : 'none'; el.tabIndex = t > .9 ? 0 : -1;
      });
      const f = cl((p - .66) / .08); feed.style.opacity = f.toFixed(2); feed.style.transform = `translate3d(0, ${((1 - out3(f)) * 30).toFixed(1)}px, 0)`; feed.style.visibility = f <= 0 ? 'hidden' : '';
      hint.style.opacity = cl(1 - p * 14).toFixed(2);
      const d = 1 - p; rowsInk.forEach((r, i) => { r.style.transform = `translate3d(${((i % 2 ? -1 : 1) * p * 22 - 10).toFixed(2)}%, 0, 0)`; }); rowsCream.forEach((r, i) => { r.style.transform = `translate3d(${((i % 2 ? 1 : -1) * d * 18 - 12).toFixed(2)}%, 0, 0)`; });
      if (!reduce && (p < 1 || Math.abs(speed) > .05)) raf = requestAnimationFrame(frame); else raf = 0;
    }
    measure();
    addEventListener('resize', () => { measure(); if (reduce) frame(performance.now()); });
    if (reduce) { frame(performance.now()); return; }
    new IntersectionObserver(es => { live = es[0].isIntersecting; if (live && !raf) raf = requestAnimationFrame(frame); }).observe(ride);
    raf = requestAnimationFrame(frame);
    packs.forEach((el, i) => el.addEventListener('click', () => {
      window.__cmSelect && window.__cmSelect('pizzas');
      const tier = $$('.tier')[i]; tier && tier.click();
      $('#cmenu').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }));
  });

  // ------------------------------------------------------------------ catering menu tabs
  safe(() => {
    const tabs = $$('.cm-tabs [role="tab"]'); if (!tabs.length) return;
    const panelOf = t => $('#' + t.getAttribute('aria-controls'));
    function select(t, focus) {
      tabs.forEach(b => { const on = b === t; b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1; panelOf(b).hidden = !on; });
      if (focus) t.focus();
      const pnl = panelOf(t);
      $$('.ccard', pnl).forEach((c, i) => { c.style.setProperty('--n', i); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; });
      const img = $('.cm-art img', pnl);
      if (img && !reduce) img.animate([{ transform: 'rotate(-120deg) scale(.55)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' });
      const strip = t.parentElement; if (strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: t.offsetLeft - strip.clientWidth / 2 + t.offsetWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', e => {
        const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (k) { e.preventDefault(); select(tabs[(i + k + tabs.length) % tabs.length], true); }
        else if (e.key === 'Home') { e.preventDefault(); select(tabs[0], true); } else if (e.key === 'End') { e.preventDefault(); select(tabs[tabs.length - 1], true); }
      });
    });
    window.__cmSelect = k => { const t = $('#cmt-' + k); t && select(t); };
  });

  // ------------------------------------------------------------------ plan form: pack sizing from the head count; the little rider rides off on send
  safe(() => {
    const f = $('#plan-form'), box = $('#plan-pack'); if (!f || !box) return;
    const inp = f.elements.people, b = $('b', box), s = $('span', box), st = $('strong', box);
    let T = [[10, 'For the ‘Fam’', 11.99], [20, 'For the Gang', 10.99], [Infinity, 'For the Clan', 9.99]];
    try { const d = JSON.parse(box.dataset.tiers); if (d.length) T = d.map((x, i) => [d[i + 1] ? d[i + 1][1] - 1 : Infinity, x[0], x[2]]); } catch (e) { /* the built-in prices */ }
    const upd = () => {
      const n = parseInt(inp.value, 10);
      if (!n || n < 1) { b.textContent = 'How many people?'; s.textContent = 'Type a number in the form and we’ll size it up.'; st.textContent = ''; box.classList.remove('on'); return; }
      if (n < 5) { b.textContent = 'Catering starts at 5'; s.textContent = 'For smaller groups, order online any time.'; st.textContent = ''; box.classList.remove('on'); return; }
      const t = T.find(x => n <= x[0]), pies = Math.ceil(n * 3 / 8);
      b.textContent = `${t[1]} · ${pies} pizzas`; s.textContent = `14” pizzas at ${money(t[2])} each, about 3 slices a guest`; st.textContent = money(pies * t[2]);
      box.classList.add('on'); if (!reduce) st.animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
    };
    inp.addEventListener('input', upd); f.addEventListener('reset', () => setTimeout(upd, 0));
    const mini = $('.rider.mini'), done = $('.fdone', f); if (!mini || !done) return;
    new MutationObserver(() => {
      if (!done.hidden) { mini.classList.remove('back'); mini.classList.add('go'); }
      else if (mini.classList.contains('go')) { mini.classList.remove('go'); void mini.offsetWidth; mini.classList.add('back'); }
    }).observe(done, { attributes: true, attributeFilter: ['hidden'] });
  });
})();
