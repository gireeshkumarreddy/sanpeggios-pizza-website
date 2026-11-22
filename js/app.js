/* Sanpeggio's ordering app. Everything runs in the browser: the bag, orders, favourites and points live in localStorage ('sp-app').
   Preview build: no order reaches a store and no card is charged. In the live version the store system (Toast) supplies
   menus, prices, ready times and payments. */
(() => {
  'use strict';
  const D = window.SP;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isWide = () => matchMedia('(min-width: 1024px)').matches;
  const r2 = n => Math.round(n * 100) / 100;
  const money = n => '$' + r2(n).toFixed(2);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const img = k => `assets/img/app/${k}.webp`, imgL = k => `assets/img/app/${k}-l.webp`, topImg = k => `assets/img/app/top/${k}.webp`;
  const ic = (n, c = '') => `<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const clone = o => JSON.parse(JSON.stringify(o));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const ITEM = Object.fromEntries(D.items.map(i => [i.id, i])), TOP = Object.fromEntries(D.tops.map(t => [t.k, t]));
  const STORE = Object.fromEntries(D.stores.map(s => [s.id, s])), DEAL = Object.fromEntries(D.deals.map(d => [d.id, d]));
  const R = D.rules;
  const view = $('#view'), heroNode = $('#hero'), sheet = $('#sheet'), scrim = $('#scrim'), toastEl = $('#toast');

  // ------------------------------------------------------------------ state
  const KEY = 'sp-app';
  const fresh = () => ({ v: 1, mode: 'pickup', store: null, addr: '', when: null, cart: [], orders: [], favs: [], profile: null, guest: {}, code: '', loc: null, seq: 1041, redeem: false });
  let S = fresh();
  const load = () => { try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = fresh(); } };
  load();
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode: the app still works for this visit */ } };
  const save = () => { persist(); refresh(); };
  addEventListener('storage', e => { if (e.key === KEY) { load(); refresh(); if (cur === 'bag') route(); } });
  if (S.when && S.when < Date.now()) S.when = null;

  // ------------------------------------------------------------------ prices
  const { pizzaCfg, simpleCfg, choiceP, unit } = D;
  function totals() {
    const sub = r2(S.cart.reduce((a, l) => a + unit(l) * l.qty, 0));
    let disc = 0, dn = ''; const rule = D.codes[S.code];
    if (rule) {
      const u = []; S.cart.forEach(l => { if (rule.test(l)) for (let i = 0; i < l.qty; i++) u.push(unit(l)); });
      u.sort((a, b) => b - a); for (let i = 1; i < u.length; i += 2) disc += u[i] * .5;
      disc = r2(disc); dn = rule.n;
    }
    const fee = S.mode === 'delivery' && S.cart.length ? (sub - disc >= R.freeOver ? 0 : R.fee) : 0;
    const tax = r2((sub - disc) * R.tax);
    return { sub, disc, dn, fee, tax, total: r2(sub - disc + fee + tax), count: S.cart.reduce((a, l) => a + l.qty, 0) };
  }

  // ------------------------------------------------------------------ names and descriptions
  const sizeLabel = i => `${D.sizes[i].in} ${D.sizes[i].n}`;
  const lineImg = l => l.kind === 'fixed' ? null : l.kind === 'deal' ? DEAL[l.id].img : ITEM[l.id].img;
  const lsrc = l => l.kind === 'fixed' ? l.img : img(lineImg(l) || 'cheese');
  const lineMark = l => l.kind === 'simple' && !ITEM[l.id].img ? ITEM[l.id].mark : '';
  function lineTitle(l) {
    if (l.kind === 'fixed') return l.n;
    if (l.kind === 'deal') return DEAL[l.id].title;
    if (l.free) return ITEM[l.id].n + ' (reward)';
    return ITEM[l.id].n;
  }
  const topTxt = (k, v) => TOP[k].n + (v.x > 1 ? ' ×2' : '') + (v.w !== 'whole' ? ` (${v.w})` : '');
  function lineDesc(l) {
    if (l.kind === 'fixed') return l.d || '';
    if (l.kind === 'deal') return dealDesc(l);
    const it = ITEM[l.id];
    if (l.kind === 'simple') {
      const sel = l.cfg.sel, out = [];
      it.groups.forEach(g => { const v = sel[g.k]; if (g.one) { const c = g.ch[v || 0]; if (c && c.n !== 'Regular' && g.ch.length > 1) out.push(c.n); } else (v || []).forEach(i => out.push('+ ' + g.ch[i].n)); });
      return out.join(' · ');
    }
    const c = l.cfg, parts = [sizeLabel(c.size), D.crusts.find(x => x.k === c.crust).n];
    if (c.sauce !== (it.sauce || 'Homemade red')) parts.push(c.sauce + ' sauce');
    if (c.cheese !== 'Regular') parts.push(c.cheese === 'None' ? 'No cheese' : c.cheese + ' cheese');
    if (it.kind === 'pizza') {
      const pre = new Set(it.tops);
      Object.entries(c.tops).forEach(([k, v]) => { if (!pre.has(k) || v.x > 1 || v.w !== 'whole') parts.push('+ ' + topTxt(k, v)); });
      it.tops.forEach(k => { if (!c.tops[k]) parts.push('no ' + TOP[k].n.toLowerCase()); });
    } else {
      const t = Object.entries(c.tops).map(([k, v]) => topTxt(k, v));
      parts.push(t.length ? t.join(', ') : 'Cheese');
    }
    return parts.join(' · ');
  }
  function dealDesc(l) {
    const d = DEAL[l.id], v = l.cfg.p || [];
    return d.parts.map((p, i) => p.kind === 'flav' ? `Wings: ${v[i] || 'Mild Buffalo'}` : `${p.n.replace('Large p', 'P')}: ${(v[i] || ['Cheese']).filter(Boolean).join(' & ') || 'Cheese'}`).join(' · ');
  }
  const sig = l => l.kind + '|' + l.id + '|' + JSON.stringify(l.cfg || {}) + (l.free ? '|f' : '') + (l.kind === 'fixed' ? l.n + l.unit : '');
  function addLine(l) {
    const k = sig(l), ex = S.cart.find(x => sig(x) === k && !x.free);
    if (ex && !l.free) ex.qty += l.qty || 1; else S.cart.push({ ...l, qty: l.qty || 1, uid: uid() });
    save(); return ex || S.cart[S.cart.length - 1];
  }
  function fromPrice(it) {
    if (it.kind === 'pizza') return money(it.prices[2]);
    if (it.kind === 'byo') return it.id === 'byo' ? 'from ' + money(D.byo.base[0]) : money(unit({ kind: 'byo', id: it.id, cfg: pizzaCfg(it) }));
    const g = it.groups[0], ps = g.ch.map(c => choiceP(c, 0)).filter(Boolean);
    return (ps.length > 1 ? 'from ' : '') + money(Math.min(...ps));
  }
  function metaTxt(it) {
    if (it.kind === 'pizza' || it.kind === 'byo') return it.id === 'byo' ? 'Any size' : '14” Large';
    const sz = it.groups.find(g => g.k === 'size');
    if (sz && sz.ch.length > 1) return sz.ch.map(c => c.n).join(' or ');
    const fl = it.groups.find(g => g.k === 'flav'); if (fl) return `${fl.ch.length} choices`;
    return it.d.length < 34 ? it.d : it.sec;
  }

  // ------------------------------------------------------------------ time and place
  const prep = () => (STORE[S.store] ? STORE[S.store].prep : 18) + (S.mode === 'delivery' ? R.deliveryExtra : 0);
  // store clock: every time is Birmingham time (Central), whatever the viewer's own time zone is
  const TZ = 'America/Chicago';
  const tzFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'long' });
  const wall = t => { const p = Object.fromEntries(tzFmt.formatToParts(new Date(t)).map(x => [x.type, x.value])); return { y: +p.year, mo: +p.month - 1, d: +p.day, h: +p.hour % 24, mi: +p.minute, wd: p.weekday }; };
  const tzOff = t => { const w = wall(t); return Date.UTC(w.y, w.mo, w.d, w.h, w.mi) - Math.floor(t / 6e4) * 6e4; };
  const at = (y, mo, d, h, mi) => { const g = Date.UTC(y, mo, d, h, mi); return g - tzOff(g - tzOff(g)); };
  const openAt = t => { const w = wall(t), h = w.h + w.mi / 60; return h >= R.open && h <= R.close - .5; };
  const asapOK = () => openAt(Date.now()) && openAt(Date.now() + prep() * 6e4);
  function slotsFor(day) {
    const w = wall(Date.now() + day * 864e5), start = at(w.y, w.mo, w.d, R.open, 0), end = at(w.y, w.mo, w.d, R.close, 0) - 30 * 6e4;
    const min = Date.now() + (prep() + 10) * 6e4, out = [];
    for (let t = start; t <= end; t += 15 * 6e4) if (t >= min) out.push(t);
    return out;
  }
  const readyAt = () => S.when && S.when > Date.now() ? new Date(S.when) : new Date(Date.now() + prep() * 6e4);
  const fmtT = d => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ });
  const weekday = d => wall(+new Date(d)).wd;
  function fmtDay(d) {
    const a = wall(Date.now()), b = wall(+new Date(d)), n = Math.round((Date.UTC(b.y, b.mo, b.d) - Date.UTC(a.y, a.mo, a.d)) / 864e5);
    return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: TZ });
  }
  const opensTxt = () => { const n = slotsFor(0)[0] || slotsFor(1)[0]; return n ? `${fmtDay(n)} ${fmtT(n)}` : ''; };
  const verb = () => S.mode === 'delivery' ? 'arrives' : 'ready';
  function whenTxt(short) {
    if (S.when && S.when > Date.now()) return `${fmtDay(S.when)} · ${fmtT(S.when)}`;
    if (!asapOK()) return short ? `Closed now · order ahead for ${opensTxt()}` : 'Closed now · order ahead';
    return short ? `${verb() === 'ready' ? 'Ready' : 'Arrives'} about ${fmtT(readyAt())}` : `ASAP · ${verb()} about ${fmtT(readyAt())}`;
  }
  const miles = (a, b) => { const R0 = 3958.8, t = x => x * Math.PI / 180, dl = t(b.lat - a.lat), dn = t(b.lon - a.lon); const h = Math.sin(dl / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dn / 2) ** 2; return 2 * R0 * Math.asin(Math.sqrt(h)); };
  const dist = st => S.loc ? miles(S.loc, st) : null;
  const sortedStores = () => S.loc ? [...D.stores].sort((a, b) => dist(a) - dist(b)) : D.stores;
  const nearest = () => S.loc ? sortedStores()[0].id : null;

  // ------------------------------------------------------------------ header, ticket, bag buttons, pane
  let shownTotal = 0;
  function refresh() {
    const st = STORE[S.store];
    $('#op-a').textContent = st ? (S.mode === 'delivery' ? `Delivery · ${S.addr || 'add your address'}` : `Pickup · ${st.n}`) : 'Choose pickup or delivery';
    $('#op-b').textContent = st ? whenTxt(true) : '7 kitchens around Birmingham';
    $('#op-ic').innerHTML = ic(S.mode === 'delivery' ? 'moto' : 'box');
    document.documentElement.classList.toggle('has-store', !!S.store);
    // ticket (first screen)
    const seg = $('#ticket .seg'); if (seg) { seg.style.setProperty('--at', S.mode === 'delivery' ? 1 : 0); $$('button', seg).forEach(b => b.setAttribute('aria-checked', b.dataset.mode === S.mode)); }
    const sug = STORE[S.store || nearest()];
    if ($('#tk-a')) {
      if (S.mode === 'delivery') { $('#tk-a').textContent = S.addr || 'Add your address'; $('#tk-b').textContent = sug ? `From ${sug.n}${dist(sug) != null ? ' · ' + dist(sug).toFixed(1) + ' mi' : ''}` : 'We’ll find the closest kitchen'; }
      else if (sug) { $('#tk-a').textContent = sug.n; $('#tk-b').textContent = `${sug.a}${dist(sug) != null ? ' · ' + dist(sug).toFixed(1) + ' mi' : ''}`; }
      else { $('#tk-a').textContent = 'Choose your store'; $('#tk-b').textContent = '7 kitchens around Birmingham'; }
      const sch = S.when && S.when > Date.now();
      $('#tk-c').textContent = sch ? `${fmtDay(S.when)} · ${fmtT(S.when)}` : asapOK() ? 'ASAP' : 'Closed now · order ahead';
      $('#tk-d').textContent = sch ? 'Scheduled · change any time' : asapOK() ? `${verb() === 'ready' ? 'Ready' : 'Arrives'} about ${fmtT(readyAt())} · or pick a time` : `Earliest: ${opensTxt()} (Birmingham time)`;
      $('#ticket .ln .ch').textContent = sug ? 'CHANGE' : 'CHOOSE';
    }
    // bag buttons
    const t = totals(), btns = [$('#tab-bag'), $('#ah-bag')].filter(Boolean);
    btns.forEach(b => { b.classList.toggle('full', t.count > 0); const n = $('.bag-n', b); n.hidden = !t.count; n.textContent = t.count; b.setAttribute('aria-label', t.count ? `Bag, ${t.count} item${t.count > 1 ? 's' : ''}, ${money(t.sub)}` : 'Bag, empty'); });
    countTo(t.count ? t.sub : 0);
    renderPane(); renderAcct();
  }
  function countTo(target) {
    const els = $$('.tab-bag .bag-t, .ah-bag .bag-t'), from = shownTotal; shownTotal = target;
    if (!target) { els.forEach(e => { e.textContent = 'Bag'; }); return; }
    if (reduce || !from) { els.forEach(e => { e.textContent = money(target); }); return; }
    const t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / 450), v = from + (target - from) * (1 - (1 - k) ** 3); els.forEach(e => { e.textContent = money(v); }); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function renderAcct() {
    const a = $('#ah-acct'); if (!a) return;
    $('span', a).textContent = S.profile ? S.profile.name.split(' ')[0] + ' · ' + S.profile.points + ' pts' : 'Sign in';
  }
  function renderRail() {
    const rail = $('#rail'); if (!rail) return;
    rail.innerHTML = `<p class="k">Menu</p>${D.cats.map(c => `<a class="cat" href="#menu/${c.k}" data-cat="${c.k}"><img src="${img(c.img)}" alt="" loading="lazy" fetchpriority="low" decoding="async">${c.n}</a>`).join('')}
      <a class="cat" href="#deals"><img src="${img('pepperoni')}" alt="" loading="lazy" fetchpriority="low" decoding="async">Deals</a>
      <div class="rail-foot"><a href="catering.html">Catering</a> · <a href="gift-cards.html">Gift cards</a> · <a href="locations.html">Locations</a><br><a href="our-story.html">Our story</a> · <a href="franchise.html">Franchise</a> · <a href="join-team.html">Careers</a> · <a href="contact-us.html">Contact</a></div>`;
  }
  function renderPane() {
    const pane = $('#pane'); if (!pane || !isWide()) return;
    pane.innerHTML = `<h2 class="disp">Your bag</h2>${bagBody(true)}`; fillBars();
  }

  // ------------------------------------------------------------------ toast + fly to bag
  let toastT, toastAt = 0;
  function toast(o) {
    clearTimeout(toastT); toastAt = Date.now();
    toastEl.innerHTML = `${o.img ? `<img src="${img(o.img)}" alt="">` : ''}<div class="grow"><b>${esc(o.t)}</b>${o.s ? `<small>${esc(o.s)}</small>` : ''}</div>${(o.acts || []).map((a, i) => `<button type="button" data-ti="${i}">${esc(a[0])}</button>`).join('')}`;
    $$('button', toastEl).forEach(b => b.addEventListener('click', () => { hideToast(); o.acts[+b.dataset.ti][1](); }));
    toastEl.classList.toggle('top', ['bag', 'checkout'].includes(cur)); toastEl.classList.add('on'); toastT = setTimeout(hideToast, o.ms || 4200);
  }
  const hideToast = () => toastEl.classList.remove('on');
  const bagTarget = () => isWide() ? $('#pane h2') : $('#tab-bag');
  function fly(from) {
    const tgt = bagTarget(); if (!from || !tgt || reduce) { bump(); return; }
    const r = from.getBoundingClientRect(), t = tgt.getBoundingClientRect(); if (!r.width) { bump(); return; }
    const c = from.cloneNode(); c.className = 'flyer'; c.removeAttribute('loading');
    Object.assign(c.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    document.body.append(c);
    const dx = t.left + t.width / 2 - (r.left + r.width / 2), dy = t.top + t.height / 2 - (r.top + r.height / 2);
    const a = c.animate([{ transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
      { offset: .55, transform: `translate(${dx * .45}px, ${Math.min(dy * .35, 0) - 70}px) scale(.62) rotate(160deg)`, opacity: 1 },
      { transform: `translate(${dx}px, ${dy}px) scale(.14) rotate(320deg)`, opacity: .5 }], { duration: 720, easing: 'cubic-bezier(.45,0,.55,1)' });
    a.onfinish = () => { c.remove(); bump(); };
  }
  function bump() { [$('#tab-bag'), $('#pane h2')].forEach(b => { if (!b) return; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }); }

  // ------------------------------------------------------------------ sheet
  let sheetDone = null, lastFocus = null;
  function openSheet(html, o = {}) {
    lastFocus = document.activeElement; hideToast();
    sheet.innerHTML = `<div class="grab" aria-hidden="true"></div>${html}`;
    sheet.setAttribute('aria-label', o.label || 'Details');
    sheet.hidden = false; scrim.hidden = false; sheetDone = o.onClose || null;
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('sheet-open')));
    document.body.style.overflow = 'hidden';
    setTimeout(() => { const f = o.focus ? $(o.focus, sheet) : $('.sh-x', sheet); f && f.focus({ preventScroll: true }); }, 60);
  }
  function closeSheet() {
    if (sheet.hidden) return;
    document.body.classList.remove('sheet-open'); document.body.style.overflow = '';
    sheet.style.transform = ''; const done = sheetDone; sheetDone = null;
    setTimeout(() => { if (!document.body.classList.contains('sheet-open')) { sheet.hidden = true; scrim.hidden = true; sheet.innerHTML = ''; } }, 380);
    if (done) done();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  // drag the sheet down to close it (phones)
  let drag = null;
  sheet.addEventListener('pointerdown', e => {
    if (isWide() || !e.target.closest('.grab, .sh-head') || e.target.closest('button, input, select')) return;
    drag = { y: e.clientY, dy: 0, id: e.pointerId }; sheet.classList.add('dragging'); sheet.setPointerCapture(e.pointerId);
  });
  sheet.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; drag.dy = Math.max(0, e.clientY - drag.y); sheet.style.transform = `translateY(${drag.dy}px)`; });
  const endDrag = () => { if (!drag) return; sheet.classList.remove('dragging'); const close = drag.dy > 110; drag = null; if (close) closeSheet(); else sheet.style.transform = ''; };
  sheet.addEventListener('pointerup', endDrag); sheet.addEventListener('pointercancel', endDrag);
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && !sheet.hidden) closeSheet();
    if (e.key === 'Tab' && !sheet.hidden) { const f = $$('button:not([disabled]), input, select, a[href]', sheet).filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  const head = (t, k) => `<div class="sh-head">${k ? `<div class="grow"><p class="k">${esc(k)}</p><h2 class="disp">${t}</h2></div>` : `<h2 class="disp">${t}</h2>`}<button class="sh-x" type="button" data-act="close" aria-label="Close">${ic('x')}</button></div>`;

  // ------------------------------------------------------------------ store + time sheet
  let SS = null;
  function openStore(o = {}) {
    SS = { mode: S.mode, store: S.store || nearest(), addr: S.addr, when: S.when && S.when > Date.now() ? S.when : null, q: '', day: 0, later: !!(S.when && S.when > Date.now()), then: o.then || null, msg: o.msg || '' };
    if (o.mode) SS.mode = o.mode;
    openSheet(`${head('Where & when?')}<div class="sh-body" id="ss"></div><div class="sh-foot"><button class="btn" type="button" data-act="ss-ok" id="ss-ok"></button></div>`, { label: 'Choose pickup or delivery, store and time', focus: o.focusWhen ? '#ss-when' : '.sh-x', onClose: () => { SS = null; } });
    renderStore(); if (o.focusWhen) setTimeout(() => { const w = $('#ss-when'); w && w.scrollIntoView({ block: 'center' }); }, 80);
  }
  function storePrep(st) { return st.prep + (SS.mode === 'delivery' ? R.deliveryExtra : 0); }
  function renderStore() {
    const box = $('#ss'); if (!box || !SS) return;
    const q = SS.q.trim().toLowerCase();
    const list = sortedStores().filter(s => !q || (s.n + ' ' + s.a + ' ' + s.c).toLowerCase().includes(q));
    const la = D.stores.map(s => s.lat), lo = D.stores.map(s => s.lon), mx = [Math.min(...lo), Math.max(...lo)], my = [Math.min(...la), Math.max(...la)];
    const P = (lat, lon) => [8 + (lon - mx[0]) / (mx[1] - mx[0]) * 84, 30 + (my[1] - lat) / (my[1] - my[0]) * 62];
    const pins = D.stores.map((s, i) => { const [x, y] = P(s.lat, s.lon); return `<button type="button" class="mpin${s.id === SS.store ? ' sel' : ''}" style="left:${x}%;top:${y}%;--d:${i * 50}ms" data-act="ss-store" data-id="${s.id}" aria-label="${esc(s.n)}"><i></i>${s.id === SS.store ? `<b>${esc(s.n)}</b>` : ''}</button>`; }).join('');
    let me = ''; if (S.loc) { const [x, y] = P(S.loc.lat, S.loc.lon); if (x > -5 && x < 105 && y > -5 && y < 105) me = `<span class="me" style="left:${Math.min(96, Math.max(4, x))}%;top:${Math.min(94, Math.max(6, y))}%"></span>`; }
    const sOK = (() => { const sv = S.mode; S.mode = SS.mode; const ok = asapOK(); const sl = [0, 1, 2, 3, 4, 5, 6].map(slotsFor); S.mode = sv; return { ok, sl }; })();
    const today = sOK.sl[0].slice(0, 5);
    const days = sOK.sl.map((l, i) => l.length ? `<option value="${i}"${i === SS.day ? ' selected' : ''}>${fmtDay(Date.now() + i * 864e5)}</option>` : '').join('');
    const daySlots = sOK.sl[SS.day] || [];
    box.innerHTML = `
      ${SS.msg ? `<p class="note" style="margin-bottom:12px">${ic('store')}<span>${esc(SS.msg)}</span></p>` : ''}
      <div class="seg" role="radiogroup" aria-label="Pickup or delivery" style="--at:${SS.mode === 'delivery' ? 1 : 0}"><button type="button" role="radio" aria-checked="${SS.mode === 'pickup'}" data-act="ss-mode" data-mode="pickup">${ic('box')}Pickup</button><button type="button" role="radio" aria-checked="${SS.mode === 'delivery'}" data-act="ss-mode" data-mode="delivery">${ic('moto')}Delivery</button></div>
      ${SS.mode === 'delivery' ? `<label class="field" style="margin-top:12px"><span>Deliver to</span><input id="ss-addr" autocomplete="street-address" placeholder="Street address, apt" value="${esc(SS.addr)}"></label>` : ''}
      <div class="search-row"><input id="ss-q" type="search" placeholder="City, ZIP or store name" aria-label="Find a store by city, ZIP or name" value="${esc(SS.q)}"><button class="locate" type="button" data-act="locate" aria-label="Use my location">${ic('loc')}</button></div>
      <div class="smap" aria-hidden="false"><svg viewBox="0 0 360 180" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 40 C 80 70, 150 60, 200 110 S 300 150, 370 130" stroke="#fff" stroke-width="9" fill="none"/><path d="M40 -10 C 70 60, 120 120, 110 200" stroke="#fff" stroke-width="7" fill="none"/><path d="M230 -10 C 220 60, 260 120, 250 200" stroke="#fff" stroke-width="7" fill="none"/><path d="M-10 150 C 90 130, 180 170, 370 60" stroke="#fff" stroke-width="5" fill="none" opacity=".8"/></svg>${pins}${me}</div>
      <p class="k" style="margin:16px 0 8px">${SS.mode === 'delivery' ? 'Delivering from' : 'Pick up from'}</p>
      <div class="stores" role="radiogroup" aria-label="Stores">${list.map(s => { const d = dist(s); return `<button type="button" class="store" role="radio" aria-checked="${s.id === SS.store}" data-act="ss-store" data-id="${s.id}"><span class="radio"></span><span class="grow"><b>${esc(s.n)}</b><small>${esc(s.a)}, ${esc(s.c.split(',')[0])}</small><small class="ok">${SS.mode === 'delivery' ? 'Delivery' : 'Ready'} in ~${storePrep(s)} min</small></span>${d != null ? `<span class="mi">${d.toFixed(1)} mi</span>` : ''}</button>`; }).join('') || '<p class="note">No store matches that. Try a city such as Hoover, Pelham or Birmingham.</p>'}</div>
      <p class="k" id="ss-when" style="margin:18px 0 8px">When</p>
      <div class="slots" role="radiogroup" aria-label="Time">
        <button type="button" class="chip" role="radio" aria-checked="${!SS.later && !SS.when && sOK.ok}" data-act="ss-when" data-t="asap" ${sOK.ok ? '' : 'disabled'}>ASAP${sOK.ok ? '' : ' · closed'}</button>
        ${today.map(t => `<button type="button" class="chip" role="radio" aria-checked="${SS.when === t && !SS.later}" data-act="ss-when" data-t="${t}">${fmtT(t)}</button>`).join('')}
        <button type="button" class="chip" role="radio" aria-checked="${SS.later}" data-act="ss-later">Later…</button>
      </div>
      ${SS.later ? `<div class="two" style="margin-top:10px"><label class="field"><span>Day</span><select id="ss-day">${days}</select></label><label class="field"><span>Time</span><select id="ss-time">${daySlots.map(t => `<option value="${t}"${t === SS.when ? ' selected' : ''}>${fmtT(t)}</option>`).join('')}</select></label></div><p class="lede" style="padding:8px 0 0;margin:0">Order up to 7 days ahead.</p>` : ''}
      <p class="lede" style="padding:12px 0 0;margin:0">Times are Birmingham time. Hours (11 AM–10 PM) and prep times are sample values in this preview; the live app uses each store’s real ones.</p>`;
    const st = STORE[SS.store], ok = $('#ss-ok');
    const needAddr = SS.mode === 'delivery' && !SS.addr.trim();
    ok.disabled = !st || needAddr || (!sOK.ok && !SS.when);
    ok.innerHTML = !st ? 'Choose a store' : needAddr ? 'Add your delivery address' : `${SS.mode === 'delivery' ? 'Deliver from' : 'Order from'} ${esc(st.n)} ${ic('right')}`;
    const qi = $('#ss-q'); qi.addEventListener('input', () => { SS.q = qi.value; const pos = qi.selectionStart; renderStore(); const n = $('#ss-q'); n.focus(); n.setSelectionRange(pos, pos); });
    const ai = $('#ss-addr'); if (ai) ai.addEventListener('input', () => { SS.addr = ai.value; const okb = $('#ss-ok'); const need = !SS.addr.trim(); okb.disabled = !STORE[SS.store] || need; okb.innerHTML = need ? 'Add your delivery address' : `Deliver from ${esc(STORE[SS.store] ? STORE[SS.store].n : '')} ${ic('right')}`; });
    const dsel = $('#ss-day'); if (dsel) dsel.addEventListener('change', () => { SS.day = +dsel.value; const l = sOK.sl[SS.day]; SS.when = l[Math.min(l.length - 1, 24)] || null; renderStore(); });
    const tsel = $('#ss-time'); if (tsel) { if (!SS.when || !daySlots.includes(SS.when)) SS.when = daySlots[Math.min(daySlots.length - 1, 24)] || null; tsel.value = SS.when; tsel.addEventListener('change', () => { SS.when = +tsel.value; renderStore(); }); }
  }
  function confirmStore() {
    if (!SS || !STORE[SS.store]) return;
    const first = !S.store;
    S.mode = SS.mode; S.store = SS.store; S.addr = SS.addr.trim(); S.when = SS.when;
    if (!S.when && !asapOK()) S.when = slotsFor(0)[0] || slotsFor(1)[0];
    const then = SS.then; persist(); closeSheet(); refresh();
    toast({ t: `${S.mode === 'delivery' ? 'Delivery from' : 'Pickup at'} ${STORE[S.store].n}`, s: whenTxt(), ms: 2600 });
    if (cur === 'menu' && first) { route(); scrollTo({ top: 0 }); }
    else if (cur === 'menu' || cur === 'bag' || cur === 'checkout') route(true);
    if (then) setTimeout(then, 350);
  }
  function needStore(fn, msg) { if (S.store) return fn(); openStore({ then: fn, msg: msg || 'Pick your store first, so prices, deals and ready times are right for it.' }); }
  function locate(cb) {
    const b = $('.locate'); if (!navigator.geolocation) { toast({ t: 'Location isn’t available', s: 'Search by city or ZIP instead.' }); return; }
    b && b.classList.add('busy');
    navigator.geolocation.getCurrentPosition(p => {
      S.loc = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }; persist();
      if (SS) { SS.store = nearest(); renderStore(); } refresh(); cb && cb();
    }, () => { b && b.classList.remove('busy'); toast({ t: 'Location is off', s: 'Search by city, ZIP or store name instead.' }); }, { timeout: 9000, maximumAge: 6e5 });
  }

  // ------------------------------------------------------------------ item sheets
  const RING = [.36, .63, .86, 1];
  let IS = null;
  function openItem(id, editUid) {
    const it = ITEM[id]; const l = editUid ? S.cart.find(x => x.uid === editUid) : null;
    if (it.id === 'byo') return openBuilder({ id, cfg: l && l.cfg, editUid, qty: l && l.qty });
    if (it.kind === 'simple') return openSimple(it, l);
    IS = { it, cfg: l ? clone(l.cfg) : pizzaCfg(it), qty: l ? l.qty : 1, editUid: l ? l.uid : null };
    openSheet(`${head(esc(it.n), it.kind === 'pizza' ? it.sec + ' pizza' : 'Classic')}<div class="sh-body" id="is"></div><div class="sh-foot" id="is-foot"></div>`, { label: it.n, onClose: () => { IS = null; } });
    renderItem(true);
  }
  function renderItem(first) {
    const { it, cfg } = IS, box = $('#is'); if (!box) return;
    const sz = cfg.size, l = { kind: it.kind, id: it.id, cfg };
    const tops = Object.keys(cfg.tops);
    const rings = [3, 2, 1, 0].map(i => `<button type="button" class="rg${i === sz ? ' on' : i < sz ? ' in' : ''}" style="width:${RING[i] * 100}%;height:${RING[i] * 100}%" data-act="is-size" data-i="${i}" aria-label="${sizeLabel(i)}"><span>${D.sizes[i].in}${i === sz ? ' ' + D.sizes[i].n.toUpperCase() : ''}</span></button>`).join('');
    const pz = $('.rings img', box);
    if (first || !pz) {
      box.innerHTML = `<div class="rings">${rings}<img src="${imgL(it.img)}" alt="${esc(it.n)}" style="width:${RING[sz] * 92}%;height:${RING[sz] * 92}%"></div>
        <div class="it-name"><p class="it-d" style="margin:0;flex:1">${esc(it.d)}</p></div>
        <div class="grp"><p class="k">Size</p><div class="chips" role="radiogroup" aria-label="Size" id="is-sizes"></div></div>
        <div class="grp"><p class="k">Crust</p><div class="chips" role="radiogroup" aria-label="Crust" id="is-crust"></div></div>
        <button class="tops-row" type="button" data-act="is-edit"><span class="stack-imgs">${tops.slice(0, 4).map(k => `<img src="${topImg(k)}" alt="">`).join('') || `<img src="${topImg('pepperoni')}" alt="">`}</span><span class="grow"><b style="font:900 14px/1.15 Nunito;display:block">${tops.length ? `${tops.length} topping${tops.length > 1 ? 's' : ''} on it` : 'Cheese pizza'}</b><small style="display:block;font:700 12px/1.3 Nunito;color:var(--mute)">Remove, add or go half-and-half</small></span><span class="link">Edit</span></button>
        <p class="it-d" id="is-desc"></p>`;
    } else {
      $$('.rg', box).forEach(r => r.remove()); $('.rings', box).insertAdjacentHTML('afterbegin', rings);
      pz.style.width = pz.style.height = RING[sz] * 92 + '%'; pz.style.rotate = (sz * 40) + 'deg';
    }
    $('#is-sizes').innerHTML = D.sizes.map((s, i) => `<button type="button" class="chip" role="radio" aria-checked="${i === sz}" data-act="is-size" data-i="${i}">${s.in} ${s.n}<small>${money(unit({ ...l, cfg: { ...cfg, size: i, crust: 'ny' } }))}</small></button>`).join('');
    $('#is-crust').innerHTML = D.crusts.map(c => { const okc = !c.only || c.only.includes(sz); return `<button type="button" class="chip" role="radio" aria-checked="${cfg.crust === c.k}" data-act="is-crust" data-k="${c.k}" ${okc ? '' : 'disabled'}>${c.n}${c.add ? `<small>+${money(c.add)}${c.note ? ' · ' + c.note : ''}</small>` : ''}</button>`; }).join('');
    const d = lineDesc(l); $('#is-desc').textContent = d;
    $('#is-foot').innerHTML = `<div class="qty"><button type="button" data-act="is-qty" data-d="-1" aria-label="One less">${ic('minus')}</button><b>${IS.qty}</b><button type="button" data-act="is-qty" data-d="1" aria-label="One more">${ic('plus')}</button></div><button class="btn" type="button" data-act="is-add">${IS.editUid ? 'Update' : 'Add to bag'} · ${money(unit(l) * IS.qty)}</button>`;
  }
  function itemCommit() {
    const { it, cfg, qty, editUid } = IS; const l = { kind: it.kind, id: it.id, cfg: clone(cfg), qty };
    const from = $('.rings img', sheet) || $('.it-ph img', sheet);
    needStore(() => {
      if (editUid) { const i = S.cart.findIndex(x => x.uid === editUid); if (i >= 0) S.cart[i] = { ...l, uid: editUid }; save(); toast({ img: it.img, t: 'Updated', s: lineDesc(l) }); }
      else { addLine(l); fly(from); toast({ img: it.img, t: `Added: ${qty > 1 ? qty + ' × ' : ''}${it.n}`, s: lineDesc(l), acts: [['View bag', () => go('bag')]] }); }
      closeSheet(); markAdded(it.id); if (cur === 'bag') route(true);
    });
  }
  let SI = null;
  function openSimple(it, l) {
    SI = { it, cfg: l ? clone(l.cfg) : simpleCfg(it), qty: l ? l.qty : 1, editUid: l ? l.uid : null };
    openSheet(`${head(esc(it.n), it.sec)}<div class="sh-body" id="si"></div><div class="sh-foot" id="si-foot"></div>`, { label: it.n, onClose: () => { SI = null; } });
    renderSimple();
  }
  function renderSimple() {
    const { it, cfg } = SI, si = cfg.sel.size || 0, box = $('#si'); if (!box) return;
    box.innerHTML = `<div class="it-ph">${it.img ? `<img src="${imgL(it.img)}" alt="${esc(it.n)}">` : `<span class="mark" aria-hidden="true">${it.mark}</span>`}</div>
      <p class="it-d">${esc(it.d)}</p>
      ${it.groups.map(g => {
        if (g.one && g.ch.length < 2 && !g.ch[0].p) return '';
        if (g.one && g.ch.length < 2) return '';
        if (g.one) return `<div class="grp"><p class="k">${esc(g.n)}</p><div class="chips" role="radiogroup" aria-label="${esc(g.n)}">${g.ch.map((c, i) => `<button type="button" class="chip" role="radio" aria-checked="${(cfg.sel[g.k] || 0) === i}" data-act="si-one" data-g="${g.k}" data-i="${i}">${esc(c.n)}${c.p ? `<small>${money(choiceP(c, si))}</small>` : ''}</button>`).join('')}</div></div>`;
        return `<div class="grp"><p class="k">${esc(g.n)} <em>optional</em></p>${g.ch.map((c, i) => `<button type="button" class="opt" role="checkbox" aria-checked="${(cfg.sel[g.k] || []).includes(i)}" data-act="si-multi" data-g="${g.k}" data-i="${i}"><span class="box">${ic('check')}</span>${esc(c.n)}<em>+${money(choiceP(c, si))}</em></button>`).join('')}</div>`;
      }).join('')}`;
    const l = { kind: 'simple', id: it.id, cfg };
    $('#si-foot').innerHTML = `<div class="qty"><button type="button" data-act="si-qty" data-d="-1" aria-label="One less">${ic('minus')}</button><b>${SI.qty}</b><button type="button" data-act="si-qty" data-d="1" aria-label="One more">${ic('plus')}</button></div><button class="btn" type="button" data-act="si-add">${SI.editUid ? 'Update' : 'Add to bag'} · ${money(unit(l) * SI.qty)}</button>`;
  }
  function simpleCommit() {
    const { it, cfg, qty, editUid } = SI, l = { kind: 'simple', id: it.id, cfg: clone(cfg), qty }, from = $('.it-ph img', sheet);
    needStore(() => {
      if (editUid) { const i = S.cart.findIndex(x => x.uid === editUid); if (i >= 0) S.cart[i] = { ...l, uid: editUid, free: S.cart[i].free }; save(); }
      else { addLine(l); fly(from); toast({ img: it.img, t: `Added: ${qty > 1 ? qty + ' × ' : ''}${it.n}`, s: lineDesc(l), acts: [['View bag', () => go('bag')]] }); }
      closeSheet(); markAdded(it.id); if (cur === 'bag') route(true);
    });
  }
  // deals
  let DS = null;
  const topOpts = sel => `<option value="">Cheese</option>${D.tops.filter(t => t.byo).map(t => `<option value="${t.n}"${t.n === sel ? ' selected' : ''}>${t.n}</option>`).join('')}`;
  const defDeal = id => ({ double: ['Pepperoni', '', 'Mild Buffalo'], duo: [['Pepperoni', 'Sausage'], ['Pepperoni', 'Mushrooms']] }[id]);
  function dealCfg(id) { const d = defDeal(id); return { p: d.map(v => Array.isArray(v) ? v : v === '' ? [''] : (DEAL[id].parts[d.indexOf(v)].kind === 'flav' ? v : [v])) }; }
  function openDeal(id, editUid) {
    const d = DEAL[id], l = editUid ? S.cart.find(x => x.uid === editUid) : null;
    DS = { d, cfg: l ? clone(l.cfg) : dealCfg(id), editUid };
    const flav = ['Mild Buffalo', 'Hot Buffalo', 'Parmesan Garlic', 'Lemon Pepper', 'Mango Habanero'];
    openSheet(`${head(esc(d.title), 'Online deal · ' + money(d.price))}<div class="sh-body"><div class="it-ph"><img src="${imgL(d.img)}" alt=""></div><p class="it-d">${esc(d.line)}. Choose what goes in it.</p>
      ${d.parts.map((p, i) => p.kind === 'flav' ? `<div class="grp"><label class="field"><span>${esc(p.n)}: flavour</span><select data-dp="${i}">${flav.map(f => `<option${f === DS.cfg.p[i] ? ' selected' : ''}>${f}</option>`).join('')}</select></label></div>`
        : `<div class="grp"><p class="k">${esc(p.n)} · ${p.kind === 'top2' ? 'two toppings' : 'one topping'}</p><div class="two">${[0, ...(p.kind === 'top2' ? [1] : [])].map(j => `<label class="field"><span class="sr">Topping ${j + 1}</span><select data-dp="${i}" data-j="${j}">${topOpts((DS.cfg.p[i] || [])[j])}</select></label>`).join('')}</div></div>`).join('')}
      </div><div class="sh-foot"><button class="btn" type="button" data-act="deal-add">${editUid ? 'Update deal' : 'Add deal'} · ${money(d.price)}</button></div>`, { label: d.title, onClose: () => { DS = null; } });
    $$('[data-dp]', sheet).forEach(s => s.addEventListener('change', () => { const i = +s.dataset.dp; if (s.dataset.j == null) DS.cfg.p[i] = s.value; else { const a = DS.cfg.p[i] = [...(DS.cfg.p[i] || [])]; a[+s.dataset.j] = s.value; } }));
  }
  function addDeal(id, quickFrom) {
    const d = DEAL[id];
    needStore(() => {
      if (id === 'bogo') {
        if (!S.cart.some(l => D.codes.BOGOPIZZA.test(l))) { addLine({ kind: 'byo', id: 'cheese', cfg: pizzaCfg(ITEM.cheese), qty: 2 }); }
        S.code = 'BOGOPIZZA'; save(); fly(quickFrom);
        toast({ img: 'cheese', t: '2nd large pizza 50% off', s: 'Code BOGOPIZZA is on your bag. Swap the pizzas for any large.', acts: [['View bag', () => go('bag')]] });
        return;
      }
      if (id === 'free') { S.mode = 'delivery'; persist(); openStore({ mode: 'delivery' }); return; }
      const l = { kind: 'deal', id, cfg: DS && DS.d.id === id ? clone(DS.cfg) : dealCfg(id), qty: 1 };
      if (DS && DS.editUid) { const i = S.cart.findIndex(x => x.uid === DS.editUid); S.cart[i] = { ...l, uid: DS.editUid }; save(); closeSheet(); return; }
      addLine(l); fly(quickFrom || $('.it-ph img', sheet)); closeSheet();
      toast({ img: d.img, t: `Added: ${d.title}`, s: dealDesc(l), acts: [['Customize', () => openDeal(id, S.cart[S.cart.length - 1].uid)]] });
    });
  }

  // ------------------------------------------------------------------ builder
  const STEPS = ['Size', 'Crust', 'Sauce', 'Cheese', 'Toppings'];
  const PZ = [150, 196, 228, 258];
  let B = null;
  function openBuilder(o = {}) {
    const it = ITEM[o.id || 'byo'];
    B = { id: it.id, cfg: o.cfg ? clone(o.cfg) : pizzaCfg(it), editUid: o.editUid || null, qty: o.qty || 1, step: o.step ?? (it.kind === 'pizza' ? 4 : 0), place: 'whole', drawn: new Set() };
    closeSheet(); go('build');
  }
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  function piecesFor(k, v) {
    let seed = hash(k) || 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const n = Math.round((v.w === 'whole' ? 8 : 5) * (v.x > 1 ? 1.6 : 1)), out = [];
    for (let i = 0; i < n; i++) {
      let x, y, t = 0;
      do { const r = 36 * Math.sqrt(rnd()), a = rnd() * Math.PI * 2; x = 50 + r * Math.cos(a); y = 50 + r * Math.sin(a); t++; } while (t < 30 && ((v.w === 'left' && x > 46) || (v.w === 'right' && x < 54)));
      out.push([x, y, Math.round(rnd() * 360)]);
    }
    return out;
  }
  function drawTops(animateKeys) {
    const pz = $('#bpz'); if (!pz) return;
    $$('.tp', pz).forEach(e => e.remove());
    const frag = document.createDocumentFragment();
    Object.entries(B.cfg.tops).forEach(([k, v]) => piecesFor(k, v).forEach(([x, y, r], i) => {
      const e = new Image(); e.src = topImg(k); e.alt = ''; e.className = 'tp' + (animateKeys && animateKeys.has(k) && !reduce ? ' drop' : '');
      e.style.cssText = `left:${x}%;top:${y}%;rotate:${r}deg;--r0:${r + 90}deg;--dl:${i * 45}ms`; frag.append(e);
    }));
    pz.insertBefore(frag, $('.split', pz));
  }
  function vBuild() {
    if (!B) B = { id: 'byo', cfg: pizzaCfg(ITEM.byo), editUid: null, qty: 1, step: 0, place: 'whole' };
    const it = ITEM[B.id];
    view.innerHTML = `<div class="vw bld" id="bld"><div class="page-h bld-h"><a class="hbtn" href="#menu" aria-label="Back to the menu">${ic('left')}</a><h1 class="disp" style="font-size:30px">${it.id === 'byo' ? 'Build your own' : esc(it.n)}</h1></div><div class="bld-top">
        <div class="steps" role="tablist" aria-label="Build steps" id="b-steps"></div>
        <div class="bpz" id="bpz" data-place="${B.place}" style="--pz:${PZ[B.cfg.size]}px"><span class="hl"></span><img class="base" src="assets/img/app/pie.webp" alt="Your pizza"><span class="split"></span><button type="button" class="half l" data-act="b-half" data-w="left" aria-label="Put toppings on the left half"></button><button type="button" class="half r" data-act="b-half" data-w="right" aria-label="Put toppings on the right half"></button></div>
      </div>
      <div class="bld-panel" id="b-panel"></div>
      <div class="bld-foot" id="b-foot"></div></div>`;
    renderBuild(); drawTops(new Set(Object.keys(B.cfg.tops)));
  }
  function renderBuild() {
    const it = ITEM[B.id], c = B.cfg, l = { kind: it.kind, id: it.id, cfg: c };
    requestAnimationFrame(() => { const st = $('#b-steps'), on = st && $('.on', st); if (on) st.scrollTo({ left: Math.max(0, on.offsetLeft - 16), behavior: reduce ? 'auto' : 'smooth' }); });
    $('#b-steps').innerHTML = STEPS.map((s, i) => `<button type="button" role="tab" aria-selected="${i === B.step}" class="${i === B.step ? 'on' : i < B.step ? 'done' : ''}" data-act="b-step" data-i="${i}">${i < B.step ? ic('check') : ''}${s}</button>`).join('');
    const pz = $('#bpz'); pz.style.setProperty('--pz', PZ[c.size] + 'px'); pz.dataset.place = B.step === 4 ? B.place : 'whole'; $('#bld').dataset.step = B.step;
    const P = $('#b-panel'); let h = '';
    if (B.step === 0) h = `<h2>Size</h2><p>Watch the pizza grow. Prices for a cheese pizza${it.kind === 'pizza' ? ' as the chef makes it' : ''}.</p><div class="sizes" role="radiogroup" aria-label="Size">${D.sizes.map((s, i) => `<button type="button" class="sz" role="radio" aria-checked="${c.size === i}" data-act="b-size" data-i="${i}"><i style="width:${12 + i * 7}px;height:${12 + i * 7}px"></i><b>${s.in}</b><small>${s.n}</small><em>${money(unit({ ...l, cfg: { ...c, size: i, crust: 'ny', cheese: 'Regular', tops: it.kind === 'pizza' ? Object.fromEntries(it.tops.map(k => [k, { w: 'whole', x: 1 }])) : {} } }))}</em></button>`).join('')}</div>`;
    if (B.step === 1) h = `<h2>Crust</h2><p>Hand-tossed New York-style dough, made in every store.</p>${D.crusts.map(cr => { const okc = !cr.only || cr.only.includes(c.size); return `<button type="button" class="opt" role="radio" aria-checked="${c.crust === cr.k}" data-act="b-crust" data-k="${cr.k}" ${okc ? '' : 'disabled style="opacity:.45"'}><span class="box">${ic('check')}</span>${cr.n}${cr.note ? ` <small style="color:var(--mute);font-weight:700">(${cr.note})</small>` : ''}<em>${cr.add ? '+' + money(cr.add) : 'Included'}</em></button>`; }).join('')}`;
    if (B.step === 2) h = `<h2>Sauce</h2><p>Our homemade red, or something different.</p><div class="chips" role="radiogroup" aria-label="Sauce">${D.sauces.filter(s => s !== 'Tikka masala' || it.sauce === 'Tikka masala').map(s => `<button type="button" class="chip" role="radio" aria-checked="${c.sauce === s}" data-act="b-sauce" data-v="${s}">${s}</button>`).join('')}</div>`;
    if (B.step === 3) h = `<h2>Cheese</h2><p>A melty medley, as much as you like.</p><div class="chips" role="radiogroup" aria-label="Cheese">${D.cheeses.map(s => `<button type="button" class="chip" role="radio" aria-checked="${c.cheese === s}" data-act="b-cheese" data-v="${s}">${s}${s === 'Extra' ? `<small>+${money(D.byo.xcheese[c.size])}</small>` : ''}</button>`).join('')}</div>`;
    if (B.step === 4) {
      const pre = new Set(it.kind === 'pizza' ? it.tops : []);
      h = `<h2>Toppings</h2><div class="seg" role="radiogroup" aria-label="Where the next topping goes" style="--n:3;--at:${['left', 'whole', 'right'].indexOf(B.place)};margin-bottom:8px">${['left', 'whole', 'right'].map(w => `<button type="button" role="radio" aria-checked="${B.place === w}" data-act="b-half" data-w="${w}">${w === 'whole' ? 'Whole' : w[0].toUpperCase() + w.slice(1) + ' half'}</button>`).join('')}</div>
        <p>Tap a side of the pizza, or choose above. Tap a topping again for <b style="color:var(--ink)">extra</b>, a third time to take it off. ${money(D.byo.top[c.size])} each on a ${D.sizes[c.size].in}.</p>
        <div class="tiles">${D.tops.filter(t => t.byo || pre.has(t.k)).map(t => { const v = c.tops[t.k]; return `<button type="button" class="tile${v ? ' on' : ''}${pre.has(t.k) ? ' preset' : ''}" data-act="b-top" data-k="${t.k}" aria-pressed="${!!v}" aria-label="${esc(t.n)}${v ? `, on the ${v.w === 'whole' ? 'whole pizza' : v.w + ' half'}${v.x > 1 ? ', extra' : ''}` : ''}">${v ? `<span class="where">${v.w.toUpperCase()}${v.x > 1 ? ' ×2' : ''}</span>` : ''}<img src="${topImg(t.k)}" alt="" loading="lazy" fetchpriority="low" decoding="async">${esc(t.n)}<small>${pre.has(t.k) ? 'On this pizza' : '+' + money(D.byo.top[c.size])}</small></button>`; }).join('')}</div>`;
    }
    P.innerHTML = h;
    const price = unit(l) * B.qty, last = B.step === 4;
    const extra = lineDesc(l).split(' · ').slice(2).join(' · ') || 'Cheese pizza';
    $('#b-foot').innerHTML = `<div class="bf-sum"><span class="price money">${money(price)}</span><small title="${esc(extra)}">${D.sizes[c.size].in} · ${esc(extra)}</small></div>
      <div class="btns">${last ? '' : `<button class="btn line" type="button" data-act="b-add" aria-label="Add to bag now, ${money(price)}">Add</button>`}<button class="btn" type="button" data-act="${last ? 'b-add' : 'b-next'}">${last ? `${B.editUid ? 'Update bag' : 'Add to bag'}` : `Next: ${STEPS[B.step + 1]} ${ic('right')}`}</button></div>`;
  }
  function buildCommit() {
    const it = ITEM[B.id], l = { kind: it.kind, id: it.id, cfg: clone(B.cfg), qty: B.qty };
    needStore(() => {
      if (B.editUid) { const i = S.cart.findIndex(x => x.uid === B.editUid); if (i >= 0) S.cart[i] = { ...l, uid: B.editUid }; save(); toast({ img: it.img, t: 'Updated in your bag', s: lineDesc(l) }); B = null; go('bag'); return; }
      fly($('#bpz .base')); addLine(l);
      toast({ img: it.img, t: `Added: ${it.id === 'byo' ? 'your pizza' : it.n}`, s: lineDesc(l), acts: [['View bag', () => go('bag')], ['Build another', () => openBuilder()]] });
      B = null; setTimeout(() => go('menu'), 650);
    });
  }

  // ------------------------------------------------------------------ views
  let cur = '', timers = [], spy = null;
  const R_ = { menu: vHome, deals: vDeals, bag: vBag, checkout: vCheckout, order: vOrder, orders: vOrders, more: vMore, build: vBuild, search: vSearch };
  function go(h) { if (location.hash.slice(1) === h) route(); else location.hash = h; }
  function route(keepScroll) {
    timers.forEach(clearInterval); timers = []; if (spy) { spy.disconnect(); spy = null; }
    const [name, arg] = (location.hash.slice(1) || 'menu').split('/');
    const prev = cur; cur = R_[name] ? name : 'menu';
    document.body.dataset.view = cur;
    if (!sheet.hidden) closeSheet();
    if (Date.now() - toastAt > 900) hideToast();
    const y = scrollY;
    const run = () => { R_[cur](arg); $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === cur)); fxObserve(); heroState(); };
    if (document.startViewTransition && !reduce && prev && prev !== cur) document.startViewTransition(run); else run();
    if (keepScroll) scrollTo({ top: y }); else if (!(cur === 'menu' && arg)) scrollTo({ top: 0 });
    if (prev && prev !== cur) view.focus({ preventScroll: true });
  }
  addEventListener('hashchange', () => route());
  const fxIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); fxIO.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' }) : null;
  const fxObserve = () => $$('.fx:not(.in)').forEach(el => fxIO ? fxIO.observe(el) : el.classList.add('in'));
  function heroState() { const on = cur === 'menu' && !S.store && document.contains(heroNode) && scrollY < 260; document.body.classList.toggle('on-hero', on); }
  addEventListener('scroll', heroState, { passive: true });

  function card(it, i) {
    if (it.id === 'byo') return `<article class="item wide fx" data-id="byo"><button class="item-hit" type="button" data-act="build" aria-label="Build your own pizza"></button><div class="ph"><img src="${img('cheese')}" alt="" loading="lazy" fetchpriority="low" decoding="async" width="360" height="360"></div><div class="grow"><h3>Build your own</h3><p class="meta">4 sizes · 3 crusts · 18 toppings · half-and-half</p><div class="pr"><span class="price">from ${money(D.byo.base[0])}</span><button class="plus go" type="button" data-act="build" aria-label="Open the pizza builder">${ic('right')}</button></div></div></article>`;
    return `<article class="item fx${it.small ? ' small' : ''}" style="--d:${(i % 3) * 60}ms" data-id="${it.id}">
      <button class="item-hit" type="button" data-act="item" data-id="${it.id}" aria-label="${esc(it.n)}: see sizes and options"></button>
      ${it.tag ? `<span class="badge">${esc(it.tag)}</span>` : ''}
      <div class="ph">${it.img ? `<img src="${img(it.img)}" alt="${esc(it.n)}" loading="lazy" fetchpriority="low" decoding="async" width="360" height="360">` : `<span class="mark" aria-hidden="true">${it.mark}</span>`}</div>
      <h3>${esc(it.n)}</h3><p class="meta">${esc(metaTxt(it))}</p>
      <div class="pr"><span class="price">${fromPrice(it)}</span><button class="plus" type="button" data-act="quick" data-id="${it.id}" aria-label="Add ${esc(it.kind === 'simple' ? it.n : 'a large ' + it.n)} to your bag">${ic('plus')}</button></div></article>`;
  }
  function dealTicket(d, i, big) {
    const act = d.id === 'free' ? 'Switch' : 'Add deal';
    return `<div class="deal ${d.tone}${big ? '' : ' fx'}" style="--d:${i * 70}ms${big ? ';width:auto' : ''}"><span class="tag">${esc(d.id === 'bogo' ? 'Code ' + d.code : d.id === 'free' ? 'Delivery' : 'Online only · ' + d.small)}</span><span class="big">${esc(d.big)}${d.id !== 'double' ? ` <small>${esc(d.small)}</small>` : ''}</span><p>${esc(d.line)}</p>${d.img ? `<img src="${img(d.img)}" alt="" loading="lazy" fetchpriority="low" decoding="async">` : ''}<button class="chip add" type="button" data-act="deal" data-id="${d.id}">${act}</button>${d.parts ? `<button class="sr" type="button" data-act="deal-open" data-id="${d.id}">Customize ${esc(d.title)}</button>` : ''}</div>`;
  }
  function ptsBar() {
    if (!S.profile) return '';
    const p = S.profile.points, k = Math.min(1, p / R.reward);
    return `<div class="pts">${ic('star')}<div class="grow"><b>${p} / ${R.reward} points</b><div class="bar-p"><i data-w="${k * 100}%"></i></div></div><small>${p >= R.reward ? 'Free cheese bread ready in your bag' : `${R.reward - p} more = free cheese bread`}</small></div>`;
  }
  const fillBars = () => setTimeout(() => $$('.bar-p i[data-w]').forEach(i => { i.style.width = i.dataset.w; }), 60);
  function usualHTML() {
    const o = S.orders[0]; if (!o) return '';
    const lines = o.lines.filter(l => !l.free), n = lines.reduce((a, l) => a + l.qty, 0);
    const title = shortName(lines[0]) + (lines.length > 1 ? ` + ${lines.length - 1} more` : '');
    const sub = lines.reduce((a, l) => a + unit(l) * l.qty, 0);
    const imgs = lines.map(lineImg).filter(Boolean);
    return `<div class="usual fx"><p class="k">Your usual · ${fmtDay(o.placed) === 'Today' ? 'ordered today' : 'last ordered ' + weekday(o.placed)}</p><h2 class="disp">${esc(title)}</h2><p>${n} item${n > 1 ? 's' : ''} · ${esc(lines.slice(1).map(shortName).join(', ') || 'same as last time')}</p>${imgs[0] ? `<img class="u1" src="${img(imgs[0])}" alt="">` : ''}${imgs[1] && imgs[1] !== imgs[0] ? `<img class="u2" src="${img(imgs[1])}" alt="">` : ''}<button class="btn cream" type="button" data-act="reorder" data-id="${o.id}">Reorder · ${money(sub)}</button></div>`;
  }
  const shortName = l => l.kind === 'deal' ? DEAL[l.id].title : (l.kind === 'pizza' || l.kind === 'byo') ? `${D.sizes[l.cfg.size].n} ${ITEM[l.id].id === 'byo' ? 'build-your-own' : ITEM[l.id].n}` : lineTitle(l);
  function vHome(arg) {
    view.innerHTML = '';
    if (!S.store) { view.append(heroNode); refresh(); }
    const rest = document.createElement('div'); rest.className = 'home'; rest.id = 'home-rest';
    const greet = S.store && (S.orders.length || S.profile);
    const secs = D.cats.map(c => {
      const its = D.items.filter(i => i.cat === c.k);
      const subs = [...new Set(its.map(i => i.sec))];
      const body = c.k === 'build' ? `<div class="grid">${card(ITEM.byo, 0)}</div>` : subs.map(s => `${subs.length > 1 || c.k === 'pizza' ? `<p class="sub-h">${esc(s)}</p>` : ''}<div class="grid">${its.filter(i => i.sec === s).map(card).join('')}</div>`).join('');
      return `<section class="msec" id="c-${c.k}" data-cat="${c.k}" aria-label="${esc(c.n)}"><div class="sec-h"><h2>${esc(c.n)}</h2><small>${c.k === 'pizza' ? '14” Large shown · tap + to add' : c.k === 'build' ? 'Half-and-half welcome' : ''}</small></div>${body}</section>`;
    }).join('');
    rest.innerHTML = `${greet ? `<div class="welcome fx"><h1 class="disp">${S.profile ? 'Welcome back, ' + esc(S.profile.name.split(' ')[0]) : 'Welcome back'}</h1>${ptsBar()}</div>${usualHTML()}${S.favs.length ? `<div class="sec-h" style="padding-top:18px"><h2 style="font-size:24px">Your favorites</h2><small>One tap</small></div><div class="favs">${S.favs.map(favCard).join('')}</div>` : ''}` : ''}
      <div class="sec-h"><h2>Online deals</h2><a class="link" href="#deals">See all</a></div>
      <div class="strip">${D.deals.map((d, i) => dealTicket(d, i)).join('')}</div>
      <nav class="cats" id="cats" aria-label="Menu categories">${D.cats.map((c, i) => `<a class="cat${i ? '' : ' on'}" href="#menu/${c.k}" data-cat="${c.k}"><img src="${img(c.img)}" alt="" loading="lazy" fetchpriority="low" decoding="async">${esc(c.n)}</a>`).join('')}</nav>
      ${secs}
      <section class="brand fx" aria-label="More from Sanpeggio’s"><p class="k" style="margin-bottom:10px">Handmade is happiness</p><div class="brand-grid">
        <a class="bcard c1" href="catering.html"><img src="${img('wings')}" alt="" loading="lazy" fetchpriority="low" decoding="async"><b>Catering</b><small>Feed 5 to 50+</small></a>
        <a class="bcard c2" href="our-story.html"><img src="${img('superduper')}" alt="" loading="lazy" fetchpriority="low" decoding="async"><b>Our story</b><small>Since 2000, in Chelsea</small></a>
        <a class="bcard c3" href="inside.html"><img src="${img('pepperoni')}" alt="" loading="lazy" fetchpriority="low" decoding="async"><b>Inside the kitchen</b><small>How every pie is made</small></a>
        <a class="bcard c4" href="franchise.html"><img src="${img('cheese')}" alt="" loading="lazy" fetchpriority="low" decoding="async"><b>Franchise</b><small>Open a Sanpeggio’s</small></a></div></section>
      <footer class="foot"><nav aria-label="Footer"><a href="locations.html">Locations</a><a href="gift-cards.html">Gift cards</a><a href="loyalty.html">Rewards</a><a href="join-team.html">Careers</a><a href="contact-us.html">Contact</a><a href="menu.html">Full menu</a></nav><p>© 2026 Sanpeggio’s Pizza · Preview build: orders are not sent to a store and no card is charged.</p></footer>`;
    view.append(rest); fillBars();
    // categories follow the scroll
    const chips = $$('#cats .cat, #rail .cat[data-cat]');
    spy = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; const k = e.target.dataset.cat;
      chips.forEach(c => c.classList.toggle('on', c.dataset.cat === k));
      const on = $(`#cats .cat[data-cat="${k}"]`), bar = $('#cats'); if (on && bar) bar.scrollTo({ left: on.offsetLeft - 16, behavior: reduce ? 'auto' : 'smooth' });
    }), { rootMargin: '-45% 0px -50% 0px' });
    $$('.msec').forEach(s => spy.observe(s));
    if (arg) requestAnimationFrame(() => { const s = $('#c-' + arg); s && s.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
    S.cart.forEach(l => markAdded(l.id, true));
  }
  function markAdded(id, quiet) {
    const el = $(`.item[data-id="${id}"]`); if (!el) return;
    el.classList.add('added'); const p = $('.plus', el); if (!p || p.classList.contains('go')) return;
    if (quiet) return;
    p.classList.add('done'); p.innerHTML = ic('check'); setTimeout(() => { p.classList.remove('done'); p.innerHTML = ic('plus'); }, 1400);
  }
  function favCard(f) {
    const tot = f.lines.reduce((a, l) => a + unit(l) * l.qty, 0);
    return `<div class="card fav"><img src="${lsrc(f.lines[0])}" alt=""><b>${esc(f.name)}</b><small>${esc(f.lines.map(shortName).join(', '))}</small><div class="row"><span class="price">${money(tot)}</span><button class="plus" type="button" data-act="fav" data-id="${f.id}" aria-label="Add ${esc(f.name)} to your bag">${ic('plus')}</button></div></div>`;
  }

  function vDeals() {
    view.innerHTML = `<div class="vw"><div class="page-h"><h1 class="disp">Deals</h1></div><p class="lede">Only when you order here, not on delivery apps. Tap one and it builds itself; customize it in the bag.</p>
      ${S.profile ? `<div class="pad">${ptsBar()}</div>` : `<div class="pad"><button class="reward-row" type="button" data-act="account">${ic('star')}<span class="grow">Earn a point for every dollar. ${R.reward} points = a free cheese bread. <u>Join free</u></span></button></div>`}
      <div class="pad stack" style="margin-top:12px">${D.deals.map((d, i) => dealTicket(d, i, true)).join('')}
        <a class="card row" href="offers.html" style="padding:14px"><img src="${img('superduper')}" alt="" style="width:58px;rotate:30deg"><span class="grow"><b style="font:900 15px/1.15 Nunito;display:block">Spin for a deal</b><small style="display:block;font:700 12.5px/1.3 Nunito;color:var(--mute)">Spin the pizza on our offers page for this week’s codes</small></span><span class="chip on">${ic('spin')}Spin</span></a>
        <p class="note">${ic('tag')}<span>Codes: BOGOPIZZA (2nd large pizza 50% off), BOGOWINGS (2nd 12 pc wings), BOGOPASTA (2nd Fettuccine Alfredo). Enter them in your bag.</span></p></div></div>`;
    fillBars();
  }

  function bagBody(pane) {
    const t = totals();
    if (!S.cart.length) return pane ? `<div class="empty" style="padding:20px 0"><img src="${img('cheese')}" alt="" style="width:120px"><p>Your bag is empty. Tap + on anything to add it.</p></div>${S.store ? promise() : ''}`
      : `<div class="empty"><img src="${img('cheese')}" alt=""><h2>Your bag is empty</h2><p>Tap + on any pizza and it lands here, with the total always on screen.</p><a class="btn" href="#menu">Browse the menu ${ic('right')}</a></div>`;
    const sugg = D.addons.filter(id => !S.cart.some(l => l.id === id)).slice(0, 3);
    const freeBar = S.mode === 'delivery' ? `<div class="free">${t.sub - t.disc >= R.freeOver ? `${ic('check')} Free delivery unlocked` : `${money(R.freeOver - (t.sub - t.disc))} away from free delivery`}<div class="bar-p"><i data-w="${Math.min(100, (t.sub - t.disc) / R.freeOver * 100)}%"></i></div></div>` : '';
    const canRedeem = S.profile && S.profile.points >= R.reward && !S.cart.some(l => l.free);
    return `${promise()}
      <div class="lines">${S.cart.map(l => `<div class="line" data-uid="${l.uid}">${lineMark(l) ? `<span class="mark">${lineMark(l)}</span>` : `<img src="${lsrc(l)}" alt="">`}<div class="grow"><b>${esc(lineTitle(l))}</b><span class="ds">${esc(lineDesc(l))}</span><span class="acts">${l.free ? '' : `<button class="link" type="button" data-act="edit" data-uid="${l.uid}">Edit</button>`}<button class="link" type="button" data-act="remove" data-uid="${l.uid}" style="color:var(--mute)">Remove</button></span></div><div class="r"><span class="price money" style="font-size:19px">${l.free ? 'Free' : money(unit(l) * l.qty)}</span>${l.free ? '' : `<span class="mini-q"><button type="button" data-act="qty" data-uid="${l.uid}" data-d="-1" aria-label="One less ${esc(lineTitle(l))}">${ic(l.qty > 1 ? 'minus' : 'trash')}</button><b>${l.qty}</b><button type="button" data-act="qty" data-uid="${l.uid}" data-d="1" aria-label="One more ${esc(lineTitle(l))}">${ic('plus')}</button></span>`}</div></div>`).join('')}</div>
      ${freeBar}
      ${canRedeem ? `<button class="reward-row" type="button" data-act="redeem">${ic('star')}<span class="grow">Use ${R.reward} points: a free small cheese bread</span><span class="link">Add</span></button>` : ''}
      ${sugg.length ? `<p class="k" style="margin-top:4px">Goes great with · tap + to add</p><div class="addons">${sugg.map(id => { const it = ITEM[id]; return `<div class="addon"><img src="${img(it.img)}" alt="" loading="lazy" fetchpriority="low" decoding="async"><b>${esc(it.n)}</b><small>${fromPrice(it).replace('from ', '')}</small><button class="plus" type="button" data-act="quick" data-id="${id}" aria-label="Add ${esc(it.n)}">${ic('plus')}</button></div>`; }).join('')}</div>` : ''}
      <div class="code"><input id="code" placeholder="Deal or promo code" aria-label="Deal or promo code" value="${esc(S.code)}" autocapitalize="characters"><button class="btn dark sm" type="button" data-act="code">${S.code ? 'Change' : 'Apply'}</button></div>
      ${S.code ? (t.disc ? `<p class="code-ok">${ic('check')}${esc(S.code)}: ${esc(t.dn)}</p>` : `<p class="code-bad">${esc(S.code)} is on, but needs a second qualifying item: ${esc(D.codes[S.code].n)}.</p>`) : ''}
      <div><div class="sum"><span>Subtotal</span><span class="money">${money(t.sub)}</span></div>${t.disc ? `<div class="sum g"><span>Deal</span><span class="money">−${money(t.disc)}</span></div>` : ''}${S.mode === 'delivery' ? `<div class="sum"><span>Delivery</span><span class="money">${t.fee ? money(t.fee) : 'Free'}</span></div>` : ''}<div class="sum"><span>Estimated tax</span><span class="money">${money(t.tax)}</span></div><div class="sum t"><span>Total</span><span class="money">${money(t.total)}</span></div></div>
      ${pane ? `<button class="btn" type="button" data-act="checkout">Checkout · ${money(t.total)}</button>` : ''}`;
  }
  function promise() {
    const st = STORE[S.store]; if (!st) return `<button class="promise" type="button" data-act="store" style="background:var(--ink)"><span class="clk">${ic('store')}</span><span class="grow"><b>Choose pickup or delivery</b><small>So prices and ready times match your store</small></span><span class="ch">CHOOSE</span></button>`;
    const r = readyAt(), sch = S.when && S.when > Date.now();
    return `<button class="promise" type="button" data-act="store"><span class="clk">${fmtT(r).replace(/ ?[AP]M/, '')}<small>${fmtT(r).slice(-2)}</small></span><span class="grow"><b>${S.mode === 'delivery' ? 'Arrives' : 'Ready for pickup'} ${sch ? fmtDay(r).toLowerCase() === 'today' ? 'at ' + fmtT(r) : fmtDay(r) + ' ' + fmtT(r) : 'about ' + fmtT(r)}</b><small>${S.mode === 'delivery' ? `To ${esc(S.addr)} · from ${esc(st.n)}` : `${esc(st.n)} · ${esc(st.a)}`} · we’ll text you</small></span><span class="ch">CHANGE</span></button>`;
  }
  function vBag() {
    const t = totals();
    view.innerHTML = `<div class="vw"><div class="page-h"><a class="hbtn" href="#menu" aria-label="Back to the menu">${ic('left')}</a><h1 class="disp">Your bag</h1>${t.count ? `<span class="k">${t.count} item${t.count > 1 ? 's' : ''}</span>` : ''}</div>
      <div class="pad stack" id="bag-b">${bagBody(false)}</div>
      ${S.cart.length ? `<div class="foot-bar"><button class="btn" type="button" data-act="checkout">Checkout · ${money(t.total)} ${ic('right')}</button></div>` : ''}</div>`;
    fillBars();
  }

  // ------------------------------------------------------------------ checkout
  const digits = s => String(s || '').replace(/\D/g, '');
  const fmtPhone = s => { const d = digits(s).replace(/^1(?=\d{10}$)/, ''); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : s; };
  const luhn = n => { let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return s % 10 === 0; };
  let CO = { pay: 'card' };
  function vCheckout() {
    if (!S.cart.length) { go('bag'); return; }
    const t = totals(), g = S.profile || S.guest || {}, st = STORE[S.store];
    view.innerHTML = `<div class="vw"><div class="page-h"><a class="hbtn" href="#bag" aria-label="Back to the bag">${ic('left')}</a><h1 class="disp">Checkout</h1><span class="k ok">1 page</span></div>
      <form class="pad stack" id="co" novalidate>
        ${promise()}
        ${!st ? '' : ''}
        <p class="k" style="margin-top:6px">Fastest: one tap</p>
        <button class="apay" type="button" data-act="wallet" data-w="Apple Pay" aria-label="Pay with Apple Pay"><svg width="18" height="22" viewBox="0 0 17 21" fill="#fff" aria-hidden="true"><path d="M14.1 11.1c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9C3.8 5.4 2.2 6.4 1.3 8c-1.9 3.2-.5 8 1.3 10.6.9 1.3 2 2.7 3.3 2.7 1.3-.1 1.8-.9 3.4-.9s2 .9 3.4.8c1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.7-1-2.8-4.1zM11.6 3.6c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>Pay</button>
        <button class="gpay" type="button" data-act="wallet" data-w="Google Pay" aria-label="Pay with Google Pay"><svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2.1 5-4.4 6.6v5.5h7.1c4.2-3.9 6.5-9.6 6.5-16.1z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.6-3.9-12.3-9.1H4.4v5.7C8 41.1 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.7 28.1c-.4-1.3-.7-2.7-.7-4.1s.3-2.8.7-4.1v-5.7H4.4C2.9 17.1 2 20.5 2 24s.9 6.9 2.4 9.8l7.3-5.7z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.4 2 8 6.9 4.4 14.2l7.3 5.7c1.7-5.2 6.6-9.1 12.3-9.1z"/></svg>Pay</button>
        <p class="or">or pay as a guest</p>
        <label class="field" id="f-name"><span>Name for the order</span><input name="name" autocomplete="name" value="${esc(g.name || '')}" required></label>
        <label class="field" id="f-phone"><span>Mobile · for the “ready” text</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(g.phone || '')}" placeholder="(205) 555-0142" required></label>
        ${S.mode === 'delivery' ? `<label class="field" id="f-addr"><span>Deliver to</span><input name="addr" autocomplete="street-address" value="${esc(S.addr)}" required></label>` : ''}
        <div class="seg" role="radiogroup" aria-label="How to pay" style="--at:${CO.pay === 'card' ? 0 : 1};${S.mode === 'delivery' ? '--n:1' : ''}"><button type="button" role="radio" aria-checked="${CO.pay === 'card'}" data-act="co-pay" data-p="card">${ic('card')}Card</button>${S.mode === 'pickup' ? `<button type="button" role="radio" aria-checked="${CO.pay === 'store'}" data-act="co-pay" data-p="store">${ic('store')}Pay at pickup</button>` : ''}</div>
        ${CO.pay === 'card' || S.mode === 'delivery' ? `<label class="field" id="f-card"><span>Card number</span><input name="card" inputmode="numeric" autocomplete="off" placeholder="4242 4242 4242 4242"></label>
        <div class="two"><label class="field" id="f-exp"><span>Expiry</span><input name="exp" inputmode="numeric" autocomplete="off" placeholder="MM/YY"></label><label class="field" id="f-cvc"><span>CVC</span><input name="cvc" inputmode="numeric" autocomplete="off" placeholder="123"></label></div>
        <p class="note">${ic('card')}<span>Preview: nothing is charged and card details are never saved. Use 4242 4242 4242 4242 to try it.</span></p>` : ''}
        ${S.profile ? `<p class="reward-row">${ic('star')}<span class="grow">You’ll earn <b>${Math.floor(t.sub - t.disc)} points</b> on this order.</span></p>` : `<button class="reward-row" type="button" data-act="account">${ic('star')}<span class="grow">Earn <b>${Math.floor(t.sub - t.disc)} points</b> on this order. <u>Sign in or join</u> (optional)</span></button>`}
        <div><div class="sum"><span>Subtotal</span><span class="money">${money(t.sub)}</span></div>${t.disc ? `<div class="sum g"><span>Deal</span><span class="money">−${money(t.disc)}</span></div>` : ''}${S.mode === 'delivery' ? `<div class="sum"><span>Delivery</span><span class="money">${t.fee ? money(t.fee) : 'Free'}</span></div>` : ''}<div class="sum"><span>Estimated tax</span><span class="money">${money(t.tax)}</span></div><div class="sum t"><span>Total</span><span class="money">${money(t.total)}</span></div></div>
      </form>
      <div class="foot-bar"><button class="btn" type="button" data-act="place">Place order · ${money(t.total)}</button><p style="text-align:center;font:700 11.5px/1.3 Nunito;color:var(--mute);margin-top:9px">No account needed · Preview build: no order is sent to the store</p></div></div>`;
    const f = $('#co'); f.addEventListener('input', e => { const fl = e.target.closest('.field'); if (fl) { fl.classList.remove('bad'); const er = $('.err', fl); er && er.remove(); } if (e.target.name === 'exp') { let v = digits(e.target.value).slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2); e.target.value = v; } if (e.target.name === 'card') { e.target.value = digits(e.target.value).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 '); } });
  }
  function validate(wallet) {
    const f = $('#co'), v = n => (f.elements[n] ? f.elements[n].value.trim() : ''), bad = [];
    $$('.field.bad', f).forEach(x => { x.classList.remove('bad'); const e = $('.err', x); e && e.remove(); });
    const err = (id, m) => { const fl = $('#' + id); if (!fl) return; fl.classList.add('bad'); fl.insertAdjacentHTML('beforeend', `<span class="err">${m}</span>`); bad.push(fl); };
    if (!wallet) {
      if (v('name').length < 2) err('f-name', 'Add a name so the store knows whose order it is.');
      const p = digits(v('phone')); if (!(p.length === 10 || (p.length === 11 && p[0] === '1'))) err('f-phone', 'Enter a 10-digit US mobile number.');
      if (S.mode === 'delivery' && v('addr').length < 5) err('f-addr', 'Add the street address for delivery.');
      if (CO.pay === 'card' || S.mode === 'delivery') {
        const c = digits(v('card')); if (c.length < 13 || !luhn(c)) err('f-card', 'That card number doesn’t look right.');
        const m = v('exp').match(/^(\d{2})\/(\d{2})$/); const now = new Date(); if (!m || +m[1] < 1 || +m[1] > 12 || new Date(2000 + +m[2], +m[1]) <= now) err('f-exp', 'Use MM/YY, in the future.');
        if (!/^\d{3,4}$/.test(v('cvc'))) err('f-cvc', '3 or 4 digits.');
      }
    }
    if (bad.length) { bad[0].scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); $('input', bad[0]).focus({ preventScroll: true }); return null; }
    return { name: v('name') || (S.profile && S.profile.name) || 'Guest', phone: fmtPhone(v('phone') || (S.profile && S.profile.phone) || ''), addr: v('addr') };
  }
  function place(wallet) {
    if (!S.store) return needStore(() => go('checkout'));
    const who = validate(wallet); if (!who) return;
    if (S.mode === 'delivery' && who.addr) S.addr = who.addr;
    const ov = document.createElement('div'); ov.className = 'paying'; ov.innerHTML = `<div><i></i><b style="font:900 17px/1.2 Nunito;display:block">${wallet ? 'Paying with ' + esc(wallet) : 'Placing your order'}…</b><small style="display:block;font:700 12.5px/1.4 Nunito;color:var(--mute);margin-top:6px">Preview: nothing is charged</small></div>`;
    document.body.append(ov);
    setTimeout(() => {
      const t = totals(), ready = readyAt().getTime(), id = ++S.seq;
      const o = { id, placed: Date.now(), ready, mode: S.mode, store: S.store, addr: S.addr, lines: clone(S.cart), totals: t, name: who.name, phone: who.phone, pay: wallet || (CO.pay === 'store' && S.mode === 'pickup' ? 'Pay at pickup' : 'Card'), skip: 0, scheduled: !!(S.when && S.when > Date.now()) };
      S.orders.unshift(o); S.orders = S.orders.slice(0, 20);
      if (S.profile) { S.profile.points += Math.floor(t.sub - t.disc); if (S.cart.some(l => l.free)) S.profile.points -= R.reward; }
      S.guest = { name: who.name, phone: who.phone }; S.cart = []; S.code = ''; S.when = null; persist(); ov.remove(); refresh(); go('order/' + id);
    }, wallet ? 1400 : 1000);
  }

  // ------------------------------------------------------------------ tracker
  const STEP_P = [['Received', 0], ['Hand-tossed', .22], ['In the oven', .45], ['Ready', 1]];
  const STEP_D = [['Received', 0], ['Baked', .5], ['On its way', .62], ['At your door', 1]];
  function orderClock(o) {
    const st = STORE[o.store], prepMs = ((st ? st.prep : 18) + (o.mode === 'delivery' ? R.deliveryExtra : 0)) * 6e4;
    const start = Math.max(o.placed, o.ready - prepMs), now = Date.now() + (o.skip || 0);
    return { p: Math.max(0, Math.min(1, (now - start) / Math.max(1, o.ready - start))), left: Math.max(0, o.ready - now), start, now };
  }
  function vOrder(id) {
    const o = S.orders.find(x => String(x.id) === String(id)); if (!o) { go('orders'); return; }
    const st = STORE[o.store], del = o.mode === 'delivery', steps = del ? STEP_D : STEP_P;
    const dirs = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(st.n + ' Sanpeggio’s Pizza ' + st.a + ' ' + st.c)}`;
    view.innerHTML = `<div class="vw trk ${del ? 'delivery' : 'pickup'}">
      <div class="trk-h"><p class="k">Order #${o.id} · ${esc(st.n)}${o.scheduled ? ' · scheduled' : ''}</p><h1 class="disp" id="t-h"></h1><p id="t-s"></p></div>
      ${del ? `<div class="dmap" id="dmap"><svg viewBox="0 0 358 290" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 60 L120 90 L200 40 L370 70" stroke="#fff" stroke-width="14" fill="none" opacity=".85"/><path d="M-10 230 L140 200 L260 250 L370 220" stroke="#fff" stroke-width="14" fill="none" opacity=".85"/><path d="M90 -10 L120 90 L140 200 L120 310" stroke="#fff" stroke-width="10" fill="none" opacity=".85"/><path d="M260 -10 L250 130 L260 250 L250 310" stroke="#fff" stroke-width="10" fill="none" opacity=".85"/><path id="route" d="M84 92 C 130 100, 135 150, 145 200 S 230 240, 290 232" stroke="var(--red)" stroke-width="5" fill="none" stroke-linecap="round"/><path id="route-done" d="M84 92 C 130 100, 135 150, 145 200 S 230 240, 290 232" stroke="var(--green)" stroke-width="5" fill="none" stroke-linecap="round"/></svg><span class="shop" style="left:23.5%;top:31.7%">${ic('store')}</span><span class="home" style="left:81%;top:80%">${ic('user')}</span><img class="rider" id="rider" src="assets/img/app/rider.webp" alt="Your delivery on its way"></div>`
        : `<div class="oven" id="oven"><svg class="ring" viewBox="0 0 270 270" aria-hidden="true"><circle cx="135" cy="135" r="124" fill="none" stroke="rgba(255,233,189,.14)" stroke-width="10"/><circle id="t-ring" cx="135" cy="135" r="124" fill="none" stroke="#FF7A1A" stroke-width="10" stroke-linecap="round" stroke-dasharray="779" stroke-dashoffset="779"/></svg><img src="${img(lineImg(o.lines.find(l => l.kind !== 'simple') || o.lines[0]) || 'superduper')}" alt=""><span class="t" id="t-t"></span></div>`}
      <div class="track" id="t-track" role="list">${steps.map(s => `<span role="listitem"><i></i>${s[0]}<small></small></span>`).join('')}</div>
      <div class="trk-b">
        ${del ? `<div class="card row" style="padding:12px 14px"><span class="hbtn" style="background:var(--cream);box-shadow:none">${ic('moto')}</span><div class="grow"><b style="font:900 14px/1.2 Nunito;display:block">To ${esc(o.addr)}</b><small style="display:block;font:700 12px/1.3 Nunito;color:var(--mute)">From ${esc(st.n)} · hot bag, contact-free drop-off</small></div><a class="hbtn" href="tel:+1${digits(st.ph)}" aria-label="Call ${esc(st.n)}">${ic('phone')}</a></div>`
        : `<div class="glass">${ic('nav')}<div class="grow"><b>${esc(st.n)} · ${esc(st.a)}</b><small>Walk in and give the name “${esc(o.name)}”${o.pay === 'Pay at pickup' ? ' · pay at the counter' : ''}</small></div><a class="chip" href="${dirs}" target="_blank" rel="noopener">Directions</a></div>`}
        <details class="${del ? 'card' : 'glass'}" style="padding:12px 14px;display:block"><summary style="font:900 14px/1.2 Nunito;cursor:pointer">Your order · ${money(o.totals.total)}${o.phone ? ' · text to ' + esc(o.phone) : ''}</summary><div style="margin-top:8px;font:700 13px/1.5 Nunito">${o.lines.map(l => `<p>${l.qty} × ${esc(lineTitle(l))} <span style="opacity:.75">${esc(lineDesc(l))}</span></p>`).join('')}<p style="margin-top:6px">Paid with: ${esc(o.pay)}</p></div></details>
        <button class="btn line" type="button" data-act="savefav" data-id="${o.id}">${ic('heart')}${S.favs.some(f => f.from === o.id) ? 'Saved to favorites' : 'Save as a favorite'}</button>
        ${S.profile ? '' : `<button class="btn ${del ? 'line' : 'cream'}" type="button" data-act="account">${ic('star')}Save my details & earn points</button>`}
        <button class="skipper" type="button" data-act="skip" data-id="${o.id}">Preview: skip to the next step</button>
      </div></div>`;
    tick(o); timers.push(setInterval(() => tick(o), 1000));
  }
  let celebrated = {};
  function tick(o) {
    if (!$('#t-h')) return;
    const { p, left } = orderClock(o), del = o.mode === 'delivery', steps = del ? STEP_D : STEP_P, st = STORE[o.store];
    let k = 0; steps.forEach((s, i) => { if (p >= s[1]) k = i; });
    const done = p >= 1, mins = Math.ceil(left / 6e4);
    const sched = o.scheduled && p === 0;
    $('#t-h').textContent = sched ? 'Scheduled' : done ? (del ? 'Delivered' : 'Ready!') : steps[k][0] === 'Received' ? 'Order received' : steps[k][0];
    $('#t-s').innerHTML = sched ? `${del ? 'Arrives' : 'Ready'} ${fmtDay(o.ready)} at <b>${fmtT(o.ready)}</b> · we start it ${(st.prep + (del ? R.deliveryExtra : 0))} min before` : done ? (del ? 'Enjoy. Tell us how it was.' : `Head to ${esc(st.n)}, it’s on the counter.`) : `${del ? 'Arrives about' : 'Ready at'} <b>${fmtT(o.ready)}</b>${o.phone ? ' · we’ll text ' + esc(o.phone) : ''}`;
    const track = $('#t-track'); track.style.setProperty('--p', (k + (done ? 0 : Math.min(1, (p - steps[k][1]) / ((steps[k + 1] || [0, 1])[1] - steps[k][1])))) / (steps.length - 1));
    $$('span', track).forEach((s, i) => {
      s.className = i < k || done ? 'd' : i === k ? 'a' : ''; $('i', s).innerHTML = i < k || done ? ic('check') : '';
      $('small', s).textContent = fmtT(Math.round(orderClock(o).start + steps[i][1] * (o.ready - orderClock(o).start)));
    });
    if (!del) {
      const ring = $('#t-ring'); if (ring) ring.style.strokeDashoffset = 779 * (1 - p);
      $('#t-t').textContent = done ? 'Ready for pickup' : sched ? fmtT(o.ready) : mins <= 1 ? 'Any second now' : `${mins} min to go`;
      $('#oven').classList.toggle('done', done);
    } else {
      const path = $('#route'), rider = $('#rider'), box = $('#dmap');
      if (path && rider) {
        const q = Math.max(0, Math.min(1, (p - .62) / .38)), L = path.getTotalLength(), pt = path.getPointAtLength(q * L);
        rider.style.left = pt.x / 358 * 100 + '%'; rider.style.top = pt.y / 290 * 100 + '%';
        const dn = $('#route-done'); dn.style.strokeDasharray = `${q * L} ${L}`;
        rider.style.transform = q > .45 ? 'none' : 'none'; box.dataset.q = q.toFixed(2);
      }
    }
    if (done && !celebrated[o.id]) { celebrated[o.id] = 1; confetti(); }
  }
  function confetti() {
    if (reduce) return;
    const ks = ['pepperoni', 'mushrooms', 'green-peppers', 'black-olives', 'pineapple', 'onions'];
    for (let i = 0; i < 18; i++) {
      const e = new Image(); e.src = topImg(ks[i % ks.length]); e.className = 'confetti'; e.alt = '';
      e.style.left = (8 + Math.random() * 84) + 'vw'; e.style.top = '-40px'; document.body.append(e);
      e.animate([{ transform: `translateY(0) rotate(0deg)`, opacity: 1 }, { transform: `translateY(${70 + Math.random() * 30}vh) rotate(${360 + Math.random() * 360}deg)`, opacity: 0 }], { duration: 1600 + Math.random() * 900, delay: Math.random() * 300, easing: 'cubic-bezier(.3,.6,.5,1)' }).onfinish = () => e.remove();
    }
  }

  // ------------------------------------------------------------------ orders, more, search, account
  function vOrders() {
    const live = S.orders.filter(o => orderClock(o).p < 1);
    view.innerHTML = `<div class="vw"><div class="page-h"><h1 class="disp">Orders</h1></div>
      ${S.profile ? `<div class="pad">${ptsBar()}</div>` : `<div class="pad"><button class="reward-row" type="button" data-act="account">${ic('star')}<span class="grow">Sign in to keep your orders and favorites on every device, and earn points. Optional.</span></button></div>`}
      ${!S.orders.length && !S.favs.length ? `<div class="empty"><img src="${img('pepperoni')}" alt=""><h2>No orders yet</h2><p>After your first order you can reorder it here in one tap.</p><a class="btn" href="#menu">Start an order ${ic('right')}</a></div>` : ''}
      ${live.length ? `<div class="sec-h"><h2 style="font-size:24px">In progress</h2></div><div class="pad stack">${live.map(o => `<a class="card ocard" href="#order/${o.id}"><img src="${lsrc(o.lines[0])}" alt=""><span class="grow"><span class="live">Live</span><b>#${o.id} · ${o.mode === 'delivery' ? 'Delivery' : 'Pickup'} ${fmtT(o.ready)}</b><small>${esc(STORE[o.store].n)} · ${money(o.totals.total)}</small></span>${ic('right')}</a>`).join('')}</div>` : ''}
      ${S.orders.length ? `<div style="margin-top:6px">${usualHTML()}</div>` : ''}
      ${S.favs.length ? `<div class="sec-h"><h2 style="font-size:24px">Favorites</h2><small>One tap</small></div><div class="favs">${S.favs.map(favCard).join('')}</div>` : ''}
      ${S.orders.length ? `<div class="sec-h"><h2 style="font-size:24px">Recent</h2></div><div class="pad stack">${S.orders.map(o => `<div class="card ocard"><img src="${lsrc(o.lines[0])}" alt=""><span class="grow"><b>${esc(o.lines.map(shortName).join(', '))}</b><small>#${o.id} · ${fmtDay(o.placed)} · ${esc(STORE[o.store].n)} · ${money(o.totals.total)}</small></span><span class="row" style="gap:6px"><a class="chip" href="#order/${o.id}">Status</a><button class="chip on" type="button" data-act="reorder" data-id="${o.id}">Reorder</button></span></div>`).join('')}</div>` : ''}
    </div>`;
    fillBars();
  }
  function vMore() {
    const L = (h, i, t, ext) => `<a href="${h}">${ic(i)}<span class="grow">${t}</span>${ic('right', 'go')}</a>`;
    view.innerHTML = `<div class="vw"><div class="page-h"><h1 class="disp">More</h1></div>
      <div class="mgrid"><a class="bcard c1" href="catering.html"><img src="${img('wings')}" alt=""><b>Catering</b><small>Feed 5 to 50+</small></a><button class="bcard c3" type="button" data-act="account" style="text-align:left"><b>Rewards</b><small>${S.profile ? S.profile.points + ' points' : 'A point for every dollar'}</small></button></div>
      <div class="card mlist">${L('gift-cards.html', 'gift', 'Gift cards')}${L('locations.html', 'pin', 'Locations & hours')}${L('our-story.html', 'book', 'Our story')}${L('inside.html', 'film', 'Inside the kitchen')}${L('menu.html', 'slice', 'The full menu, story style')}${L('offers.html', 'spin', 'Spin for a deal')}${L('franchise.html', 'flag', 'Own a franchise')}${L('join-team.html', 'brief', 'Join our team')}${L('contact-us.html', 'chat', 'Contact us')}</div>
      <div class="card mlist">${S.profile ? `<button type="button" data-act="signout">${ic('user')}<span class="grow">Signed in as ${esc(S.profile.name)} · sign out</span></button>` : `<button type="button" data-act="account">${ic('user')}<span class="grow">Sign in or join (optional)</span>${ic('right', 'go')}</button>`}<button type="button" data-act="reset">${ic('spin')}<span class="grow">Start over (clears this browser’s preview data)</span></button></div>
      <p class="lede" style="text-align:center;margin-top:16px">Seven Birmingham-area kitchens · Handmade is happiness<br>Preview build for review: no orders are sent and no cards are charged.</p></div>`;
  }
  function vSearch() {
    view.innerHTML = `<div class="vw"><div class="page-h"><a class="hbtn" href="#menu" aria-label="Back">${ic('left')}</a><h1 class="disp">Search</h1></div><div class="srch"><input id="q" type="search" placeholder="Pizza, wings, salad…" aria-label="Search the menu" autocomplete="off"></div><div class="pad" id="q-res" style="margin-top:8px"></div></div>`;
    const q = $('#q'), res = $('#q-res');
    const draw = () => { const v = q.value.trim().toLowerCase(); const its = D.items.filter(i => !v || (i.n + ' ' + i.d + ' ' + i.sec).toLowerCase().includes(v)).slice(0, 30);
      res.innerHTML = its.map(i => `<div class="res"><button type="button" class="row grow" data-act="item" data-id="${i.id}" style="text-align:left">${i.img ? `<img src="${img(i.img)}" alt="" loading="lazy" fetchpriority="low" decoding="async">` : `<span class="mark">${i.mark}</span>`}<span class="grow"><b>${esc(i.n)}</b><small>${esc(i.sec)} · ${fromPrice(i)}</small></span></button>${i.id === 'byo' ? '' : `<button class="plus" type="button" data-act="quick" data-id="${i.id}" aria-label="Add ${esc(i.n)}">${ic('plus')}</button>`}</div>`).join('') || '<p class="note">Nothing matches. Try “wings” or “alfredo”.</p>'; };
    q.addEventListener('input', draw); draw(); setTimeout(() => q.focus(), 80);
  }
  function openAccount() {
    if (S.profile) { go('orders'); return; }
    const g = S.guest || {};
    openSheet(`${head('Sign in or join', 'Optional')}<div class="sh-body"><p class="it-d" style="margin-bottom:14px">Keep your favorites and earn a point for every dollar. ${R.reward} points = a free small cheese bread. You can always order as a guest.</p>
      <form id="acct" class="stack" novalidate><label class="field" id="a-name"><span>Your name</span><input name="name" autocomplete="name" value="${esc(g.name || '')}"></label><label class="field" id="a-phone"><span>Mobile</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(g.phone || '')}" placeholder="(205) 555-0142"></label>
      <p class="note">${ic('user')}<span>Preview: this saves a profile in this browser only. The live app would send a one-time code to your phone.</span></p></form></div>
      <div class="sh-foot"><button class="btn" type="button" data-act="acct-ok">Continue</button></div>`, { label: 'Sign in or join', focus: '#acct input' });
  }

  // ------------------------------------------------------------------ actions
  const A = {
    close: () => closeSheet(),
    go: el => go(el.dataset.to),
    start: () => { if (S.store) { document.documentElement.classList.add('has-store'); route(); return; } const n = nearest(); if (n && S.mode === 'pickup') { S.store = n; save(); route(); return; } openStore(); },
    store: el => openStore({ focusWhen: el.dataset.focus === 'when' }),
    mode: el => { S.mode = el.dataset.mode; save(); if (S.mode === 'delivery' && !S.addr) openStore({ mode: 'delivery' }); },
    'ss-mode': el => { SS.mode = el.dataset.mode; renderStore(); if (SS.mode === 'delivery') setTimeout(() => { const a = $('#ss-addr'); a && a.focus(); }, 50); },
    'ss-store': el => { SS.store = el.dataset.id; renderStore(); },
    'ss-when': el => { SS.later = false; SS.when = el.dataset.t === 'asap' ? null : +el.dataset.t; renderStore(); },
    'ss-later': () => { SS.later = true; const sl = [0, 1, 2, 3, 4, 5, 6].map(slotsFor); SS.day = sl.findIndex(l => l.length); renderStore(); },
    'ss-ok': () => confirmStore(),
    locate: () => locate(),
    search: () => go('search'),
    account: () => openAccount(),
    'acct-ok': () => {
      const f = $('#acct'), n = f.elements.name.value.trim(), p = digits(f.elements.phone.value);
      $$('.field', f).forEach(x => { x.classList.remove('bad'); const e = $('.err', x); e && e.remove(); });
      let bad = false; if (n.length < 2) { $('#a-name').classList.add('bad'); $('#a-name').insertAdjacentHTML('beforeend', '<span class="err">Add your name.</span>'); bad = true; }
      if (!(p.length === 10 || (p.length === 11 && p[0] === '1'))) { $('#a-phone').classList.add('bad'); $('#a-phone').insertAdjacentHTML('beforeend', '<span class="err">Enter a 10-digit US mobile number.</span>'); bad = true; }
      if (bad) return;
      S.profile = { name: n, phone: fmtPhone(f.elements.phone.value.trim()), points: 0 }; save(); closeSheet();
      toast({ t: `Welcome, ${n.split(' ')[0]}`, s: 'You’ll earn a point for every dollar from your next order.' });
      if (cur !== 'build') route(true);
    },
    signout: () => { S.profile = null; save(); route(true); },
    reset: () => { if (!confirm('Clear your bag, orders and favorites in this browser?')) return; localStorage.removeItem(KEY); S = fresh(); refresh(); go('menu'); },
    quick: el => {
      const it = ITEM[el.dataset.id]; if (it.id === 'byo') return openBuilder();
      const from = el.closest('.item, .addon, .res, .fav'), im = from && $('img', from);
      needStore(() => {
        const l = it.kind === 'simple' ? { kind: 'simple', id: it.id, cfg: simpleCfg(it), qty: 1 } : { kind: it.kind, id: it.id, cfg: pizzaCfg(it), qty: 1 };
        const before = clone(S.cart); addLine(l); fly(im); markAdded(it.id);
        const added = S.cart.find(x => sig(x) === sig(l));
        toast({ img: it.img, t: `Added: ${it.kind === 'simple' ? it.n : 'Large ' + it.n}`, s: lineDesc(l), acts: [['Customize', () => openItem(it.id, added && added.uid)], ['Undo', () => { S.cart = before; save(); if (cur === 'bag') route(true); }]] });
        if (cur === 'bag') route(true);
      });
    },
    item: el => openItem(el.dataset.id),
    build: () => openBuilder(),
    deal: el => { const d = DEAL[el.dataset.id], t = el.closest('.deal'); t && (t.classList.remove('punch'), void t.offsetWidth, t.classList.add('punch')); addDeal(d.id, t && $('img', t)); },
    'deal-open': el => openDeal(el.dataset.id),
    'deal-add': () => addDeal(DS.d.id),
    'is-size': el => { IS.cfg.size = +el.dataset.i; const cr = D.crusts.find(c => c.k === IS.cfg.crust); if (cr.only && !cr.only.includes(IS.cfg.size)) IS.cfg.crust = 'ny'; renderItem(); },
    'is-crust': el => { IS.cfg.crust = el.dataset.k; renderItem(); },
    'is-qty': el => { IS.qty = Math.max(1, Math.min(20, IS.qty + +el.dataset.d)); renderItem(); },
    'is-add': () => itemCommit(),
    'is-edit': () => openBuilder({ id: IS.it.id, cfg: IS.cfg, editUid: IS.editUid, qty: IS.qty, step: 4 }),
    'si-one': el => { SI.cfg.sel[el.dataset.g] = +el.dataset.i; renderSimple(); },
    'si-multi': el => { const a = SI.cfg.sel[el.dataset.g] = SI.cfg.sel[el.dataset.g] || []; const i = +el.dataset.i, at = a.indexOf(i); at >= 0 ? a.splice(at, 1) : a.push(i); a.sort((x, y) => x - y); renderSimple(); },
    'si-qty': el => { SI.qty = Math.max(1, Math.min(20, SI.qty + +el.dataset.d)); renderSimple(); },
    'si-add': () => simpleCommit(),
    'b-step': el => { B.step = +el.dataset.i; renderBuild(); },
    'b-next': () => { B.step = Math.min(4, B.step + 1); renderBuild(); const p = $('#b-panel'); p && p.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); },
    'b-size': el => { B.cfg.size = +el.dataset.i; const cr = D.crusts.find(c => c.k === B.cfg.crust); if (cr.only && !cr.only.includes(B.cfg.size)) { B.cfg.crust = 'ny'; toast({ t: 'Crust changed to New York style', s: `${cr.n} comes in ${cr.note}.`, ms: 2600 }); } renderBuild(); },
    'b-crust': el => { B.cfg.crust = el.dataset.k; renderBuild(); },
    'b-sauce': el => { B.cfg.sauce = el.dataset.v; renderBuild(); },
    'b-cheese': el => { B.cfg.cheese = el.dataset.v; renderBuild(); },
    'b-half': el => { const w = el.dataset.w; B.place = (B.step === 4 && B.place === w && w !== 'whole') ? 'whole' : w; if (B.step !== 4) B.step = 4; renderBuild(); },
    'b-top': el => {
      const k = el.dataset.k, v = B.cfg.tops[k], add = new Set();
      if (!v) { B.cfg.tops[k] = { w: B.place, x: 1 }; add.add(k); }
      else if (v.w !== B.place) { v.w = B.place; add.add(k); }
      else if (v.x === 1) { v.x = 2; add.add(k); }
      else delete B.cfg.tops[k];
      renderBuild(); drawTops(add);
      const t = $(`.tile[data-k="${k}"]`); t && t.focus({ preventScroll: true });
    },
    'b-add': () => buildCommit(),
    qty: el => { const l = S.cart.find(x => x.uid === el.dataset.uid); if (!l) return; l.qty += +el.dataset.d; if (l.qty < 1) S.cart = S.cart.filter(x => x !== l); save(); if (cur === 'bag') route(true); },
    remove: el => { const before = clone(S.cart); S.cart = S.cart.filter(x => x.uid !== el.dataset.uid); save(); if (cur === 'bag') route(true); toast({ t: 'Removed', acts: [['Undo', () => { S.cart = before; save(); if (cur === 'bag') route(true); }]], ms: 3500 }); },
    edit: el => { const l = S.cart.find(x => x.uid === el.dataset.uid); if (!l) return; if (l.kind === 'deal') openDeal(l.id, l.uid); else if (l.kind === 'fixed') toast({ t: l.n, s: 'Added from another page; remove it and add it again here to change it.' }); else openItem(l.id, l.uid); },
    code: () => { const v = ($('#code') || {}).value.trim().toUpperCase(); if (!v) { S.code = ''; save(); route(true); return; } if (D.codes[v]) { S.code = v; save(); route(true); toast({ t: `${v} applied`, s: D.codes[v].n }); } else toast({ t: 'That code isn’t valid', s: 'Try BOGOPIZZA, BOGOWINGS or BOGOPASTA.' }); },
    redeem: () => { addLine({ kind: 'simple', id: R.rewardItem, cfg: simpleCfg(ITEM[R.rewardItem]), qty: 1, free: true }); route(true); },
    checkout: () => { if (!S.store) return needStore(() => go('checkout')); go('checkout'); },
    'co-pay': el => { CO.pay = el.dataset.p; const f = $('#co'); const keep = f ? { name: f.elements.name.value, phone: f.elements.phone.value } : null; vCheckout(); if (keep) { $('#co').elements.name.value = keep.name; $('#co').elements.phone.value = keep.phone; } },
    wallet: el => place(el.dataset.w),
    place: () => place(null),
    skip: el => { const o = S.orders.find(x => String(x.id) === el.dataset.id); if (!o) return; const c = orderClock(o), steps = o.mode === 'delivery' ? STEP_D : STEP_P; const next = steps.find(s => s[1] > c.p + .001); const target = next ? c.start + next[1] * (o.ready - c.start) : o.ready; o.skip = (o.skip || 0) + Math.max(0, target - c.now) + 500; persist(); tick(o); },
    savefav: el => { const o = S.orders.find(x => String(x.id) === el.dataset.id); if (!o || S.favs.some(f => f.from === o.id)) return; const day = weekday(o.placed); S.favs.unshift({ id: uid(), from: o.id, name: `${day} ${wall(o.placed).h >= 16 ? 'night' : 'lunch'}`, lines: clone(o.lines).filter(l => !l.free) }); save(); el.innerHTML = ic('heart') + 'Saved to favorites'; toast({ t: 'Saved to favorites', s: 'Reorder it in one tap from Orders or the menu.' }); },
    fav: el => { const f = S.favs.find(x => x.id === el.dataset.id); if (!f) return; needStore(() => { f.lines.forEach(l => addLine({ ...clone(l), uid: undefined })); fly($('img', el.closest('.fav'))); toast({ t: `Added: ${f.name}`, s: f.lines.map(shortName).join(', '), acts: [['View bag', () => go('bag')]] }); }); },
    reorder: el => { const o = S.orders.find(x => String(x.id) === el.dataset.id); if (!o) return; needStore(() => { o.lines.filter(l => !l.free).forEach(l => addLine({ ...clone(l), uid: undefined })); toast({ t: 'Added to your bag', s: o.lines.map(shortName).join(', ') }); go('bag'); }); },
  };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
    const f = A[el.dataset.act]; if (!f) return;
    e.preventDefault(); f(el, e);
  });
  // links to #menu/<category> just scroll when the menu is already showing
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#menu/"]'); if (!a || cur !== 'menu' || !$('#home-rest')) return;
    e.preventDefault(); const s = $('#c-' + a.getAttribute('href').split('/')[1]); s && s.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  });

  // ------------------------------------------------------------------ logo animation: the 10 s brand film, played in about 2.3 s on the first visit
  // real seconds -> seconds on the film's timeline (monotone cubic, like the website intro)
  const WARP = [[0, .10], [.28, 1.10], [.50, 2.00], [.78, 3.10], [1.04, 4.10], [1.32, 5.20], [1.62, 6.30], [1.80, 7.00], [2.08, 8.00], [2.30, 8.50]];
  function pchip(P) {
    const n = P.length, xs = P.map(p => p[0]), ys = P.map(p => p[1]), h = [], d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) m[i] = 0; else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); } }
    return x => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++; const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1]; };
  }
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.append(s); });
  async function runIntro() {
    const wrap = $('#intro'), cv = $('#intro-canvas'), html = document.documentElement;
    if (!wrap || html.classList.contains('no-intro')) { wrap && wrap.remove(); return; }
    let done = false;
    const seen = () => { try { sessionStorage.setItem('sp:app-intro', '1'); } catch (e) { /* private mode */ } };
    const fade = () => { wrap.style.transition = 'opacity .3s'; wrap.style.opacity = 0; setTimeout(() => { wrap.remove(); html.classList.add('no-intro'); }, 320); };
    const skip = $('#intro-skip'); skip.tabIndex = 0;
    skip.addEventListener('click', () => { if (done) return; done = true; seen(); fade(); });
    const fit = () => window.FILM && FILM.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
    try {
      // ordering comes first: if the drawings are not here quickly (slow data), skip straight to the app
      await Promise.race([(async () => { await loadScript('js/film.js?v=21'); await FILM.init(cv, 'assets/', { ext: '.webp', logo: 'img/app/logo-900.webp' }); })(), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 1400))]);
    } catch (e) { if (!done) { done = true; seen(); fade(); } return; }
    if (done) return;
    fit(); addEventListener('resize', fit); wrap.classList.add('playing');
    const warp = pchip(WARP), END = WARP[WARP.length - 1][0];
    if (/[?&]intro=seek/.test(location.search)) { window.__intro = t => { fit(); FILM.draw(warp(t)); }; FILM.draw(warp(0)); return; }
    const t0 = performance.now();
    const loop = now => { if (done) return; const t = (now - t0) / 1000; FILM.draw(warp(Math.min(t, END))); if (t >= END) { done = true; seen(); removeEventListener('resize', fit); handOver(wrap, cv); return; } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  // the finished logo flies into the app header while its red oval floods the screen and opens onto the order screen
  function handOver(wrap, cv) {
    FILM.draw(8.5);
    const r = FILM.logoRect(), d = r.ovalR * 2 * .98, html = document.documentElement;
    const logo = new Image(); logo.src = 'assets/img/app/logo-900.webp'; logo.className = 'intro-logo'; logo.alt = '';
    Object.assign(logo.style, { width: r.w + 'px', height: r.h + 'px', transform: `translate(${r.x}px, ${r.y}px)` });
    const flood = document.createElement('div'); flood.className = 'intro-flood';
    flood.style.cssText = `left:${r.ovalX - d / 2}px;top:${r.ovalY - d / 2}px;width:${d}px;height:${d}px`;
    document.body.append(flood, logo);
    const far = Math.hypot(Math.max(r.ovalX, innerWidth - r.ovalX), Math.max(r.ovalY, innerHeight - r.ovalY));
    const go = () => {
      // the header shows the logo cropped to its artwork (289,69 to 1321,924 of the 1610 x 993 file)
      const tg = $('.ah-logo img').getBoundingClientRect(), s = tg.width / (1032 / 1610 * r.w);
      cv.style.opacity = 0; const sk = $('#intro-skip'); sk && sk.remove();
      flood.style.transition = 'transform .6s cubic-bezier(.6, 0, .2, 1)'; flood.style.transform = `scale(${far / (d / 2) * 1.08})`;
      logo.style.transition = 'transform .7s cubic-bezier(.6, 0, .2, 1) .04s';
      logo.style.transform = `translate(${tg.left - 289 / 1610 * r.w * s}px, ${tg.top - 69 / 993 * r.h * s}px) scale(${s})`;
      setTimeout(() => { wrap.remove(); html.classList.add('no-intro'); flood.style.transition = 'opacity .4s'; flood.style.opacity = 0; heroState(); }, 480);
      setTimeout(() => { logo.remove(); flood.remove(); }, 900);
    };
    logo.decode ? logo.decode().then(go, go) : go();
  }

  // ------------------------------------------------------------------ boot
  const qs = new URLSearchParams(location.search);
  if (qs.get('store') && STORE[qs.get('store')]) { S.store = qs.get('store'); S.mode = qs.get('mode') === 'delivery' ? 'delivery' : 'pickup'; persist(); history.replaceState(null, '', location.pathname + (location.hash || '')); }
  renderRail();
  addEventListener('resize', (() => { let w = isWide(); return () => { if (isWide() !== w) { w = isWide(); refresh(); } }; })());
  refresh(); route(); runIntro();
  // if the phone already allows location, quietly suggest the nearest store on the first screen
  if (!S.store && navigator.permissions && navigator.geolocation) navigator.permissions.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted') locate(); }).catch(() => {});
  window.__app = { get state() { return S; }, totals, unit, go, route, ready: true };
})();
