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
  const img = k => D.pic(k), imgL = k => D.pic(k, '-l'), topImg = k => D.TOP[k] && D.TOP[k].img ? D.pic(D.TOP[k].img) : `/assets/img/app/top/${k}.webp`;
  const ic = (n, c = '') => `<svg class="i ${c}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const clone = o => JSON.parse(JSON.stringify(o));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const crew = (fn, ...a) => { if (!D.set.chefs && fn !== 'hush' && fn !== 'make') return; try { if (window.Crew) window.Crew[fn](...a); } catch (e) { /* the chefs are only decoration */ } };
  const imgXL = k => D.pic(k, '-xl');
  const LIVE = !!(D.set && D.set.live);
  // T2: where this visit came from (an ad, a post, a search), kept for the visit and stored with the order
  const SRC = (() => { try { const q = new URLSearchParams(location.search), k = {}; ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'].forEach(x => { if (q.get(x)) k[x] = q.get(x).slice(0, 100); });
    if (Object.keys(k).length) { k.landing = location.pathname; sessionStorage.setItem('sp:src', JSON.stringify(k)); return k; }
    const was = JSON.parse(sessionStorage.getItem('sp:src') || 'null'); if (was) return was;
    const r = document.referrer && new URL(document.referrer); const k2 = { utm_source: r && r.host !== location.host ? r.host : '(direct)', landing: location.pathname }; sessionStorage.setItem('sp:src', JSON.stringify(k2)); return k2; } catch (e) { return { utm_source: '(unknown)' }; } })();   // B6: off (the default) = preview wording and test cards; on in the CMS = every preview line goes
  const ITEM = D.ITEM, TOP = D.TOP, STORE = D.STORE, DEAL = D.DEAL;   // these hold everything, also what is off the menu now (old orders still show it)
  const R = D.rules;
  // every screen has its own address under /order (old #menu style links still work and are turned into these)
  const P = h => { h = String(h || 'menu').replace(/^#/, ''); if (h === 'menu' || h === '') return '/order'; return '/order/' + h.replace(/^order\//, 'track/'); };
  const fromPath = (path = location.pathname) => { const p = path.replace(/\/+$/, ''); if (!p.startsWith('/order')) return ['menu']; const q = p.slice(6).split('/').filter(Boolean); if (!q.length) return ['menu']; if (q[0] === 'track') return ['order', q[1]]; return q; };
  const view = $('#view'), heroNode = null, sheet = $('#sheet'), scrim = $('#scrim'), toastEl = $('#toast');

  // ------------------------------------------------------------------ state
  const KEY = 'sp-app';
  const fresh = () => ({ v: 1, mode: 'pickup', store: null, addr: '', when: null, cart: [], orders: [], favs: [], profile: null, guest: {}, code: '', loc: null, seq: 1041, redeem: false });
  let S = fresh();
  // a bag saved by an older version (or edited by hand) must never break a screen: repair what can be repaired, drop the rest
  const okLine = l => { try {
    if (!l || typeof l !== 'object' || !(l.qty > 0)) return false;
    if (!l.uid) l.uid = uid();
    if (l.kind === 'fixed') return !!l.n && isFinite(l.unit);
    if (l.kind === 'deal') return !!DEAL[l.id] && !DEAL[l.id].off;
    const it = ITEM[l.id]; if (!it || it.off) return false;
    Object.keys((l.cfg && l.cfg.tops) || {}).forEach(k => { if (!TOP[k]) delete l.cfg.tops[k]; });
    if (l.kind === 'simple') { if (!l.cfg || !l.cfg.sel || typeof l.cfg.sel !== 'object') l.cfg = D.simpleCfg(it); return isFinite(D.unit(l)); }
    const c = l.cfg; if (!c || !D.sizes[c.size] || !D.crusts.some(x => x.k === c.crust)) return false;
    if (!c.tops || typeof c.tops !== 'object') c.tops = {};
    return isFinite(D.unit(l));
  } catch (e) { return false; } };
  let dropN = 0;   // dishes taken out of a saved bag because they left the menu
  const load = () => { try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); if (!Array.isArray(S.cart)) S.cart = []; { const n0 = S.cart.length; S.cart = S.cart.filter(okLine); dropN = n0 - S.cart.length; } if (!Array.isArray(S.orders)) S.orders = []; if (!Array.isArray(S.favs)) S.favs = []; } catch (e) { S = fresh(); } };
  load();
  // an old order or favourite may hold a dish that was removed from the menu since: it stays in the list, by name only
  const known = l => l.kind === 'fixed' || (l.kind === 'deal' ? !!DEAL[l.id] : !!ITEM[l.id] && (l.kind === 'simple' || (l.cfg && D.sizes[l.cfg.size] && D.crusts.some(x => x.k === l.cfg.crust) && Object.keys(l.cfg.tops || {}).every(k => TOP[k]))));
  const keepKnown = o => { o.lines = (o.lines || []).map(l => known(l) ? l : { kind: 'fixed', id: 'gone', n: 'No longer on the menu', unit: 0, img: '/assets/img/app/cheese.webp', qty: l.qty || 1, uid: l.uid || uid() }); };
  S.orders.forEach(keepKnown); (S.favs || []).forEach(keepKnown); if (S.store && (!STORE[S.store] || STORE[S.store].off)) S.store = null; if (S.store && S.mode === 'delivery' && STORE[S.store].delivery === false) S.mode = 'pickup';
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode: the app still works for this visit */ } };
  let BS = null, RECHECK = null, cartSig = JSON.stringify(S.cart), bagOld = 0;   // BS: the bag sheet is open (phones)
  const save = () => { const c = JSON.stringify(S.cart); if (c !== cartSig) { cartSig = c; S.bagAt = S.cart.length ? Date.now() : 0; bagOld = 0; dropN = 0; if (!S.cart.length) RECHECK = null; } persist(); refresh(); if (BS) paintBagSheet(); };
  addEventListener('storage', e => { if (e.key === KEY) { load(); refresh(); if (cur === 'bag') route(); } });
  if (S.when && S.when < Date.now()) S.when = null;
  if (S.store && !S.storeAt) S.storeAt = Date.now();
  if (S.store && Date.now() - S.storeAt > 90 * 864e5) { S.store = null; S.addr = ''; S.storeAt = 0; }
  if (S.cart.length && !S.bagAt) S.bagAt = Date.now();
  if (S.cart.length && Date.now() - S.bagAt > 7 * 864e5) { S.cart = []; S.code = ''; S.bagAt = 0; cartSig = '[]'; persist(); }
  bagOld = S.cart.length ? S.bagAt : 0;

  // ------------------------------------------------------------------ prices
  const { pizzaCfg, simpleCfg, choiceP, unit } = D;
  const rwGift = () => R.rewardOff > 0 ? `${money(R.rewardOff)} off your order` : `a free ${ITEM[R.rewardItem] ? ITEM[R.rewardItem].n.toLowerCase() : 'cheese bread'}`;
  // one code per order (the offers say they cannot be combined): every code is tried and the one that saves the most is used (C1, C3)
  const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
  const nearCode = v => { let best = null, bd = 99; for (const k of Object.keys(D.codes)) { const x = lev(v, k); if (x < bd) { bd = x; best = k; } } return best && bd <= Math.max(2, Math.floor(best.length / 4)) ? best : null; };
  function tryCode(k, sub) {
    const rule = D.codes[k]; let disc = 0, ok = false, msg = '', free = false;
    if (!rule) return { k, disc, ok, msg: 'isn’t a code we know', free, save: 0 };
    if (rule.kind === 'bogo') {
      const u = []; S.cart.forEach(l => { if (rule.test(l)) for (let i = 0; i < l.qty; i++) u.push(unit(l)); });
      u.sort((a, b) => b - a); for (let i = 1; i < u.length; i += 2) disc += u[i] * (rule.off ?? .5);
      disc = r2(disc); ok = disc > 0; msg = ok ? rule.n : `needs ${rule.need}`;
    } else if (rule.kind === 'free') {
      const l = S.cart.find(x => x.id === rule.item && !x.free);
      if (S.orders.length) msg = 'only works on your first website order';
      else if (!l) msg = `needs ${ITEM[rule.item] ? ITEM[rule.item].n.toLowerCase() : 'its dish'} in your bag`;
      else { disc = unit(l); ok = true; msg = rule.n; }
    } else if (rule.kind === 'percent' || rule.kind === 'amount') {
      if (sub < (rule.over || 0)) msg = `needs ${money(rule.over - sub)} more in your bag`;
      else { disc = Math.min(sub, r2(rule.kind === 'percent' ? sub * rule.amount / 100 : rule.amount)); ok = disc > 0; msg = rule.n; }
    } else if (rule.kind === 'delivery') {
      const over = rule.over ?? R.freeOver;
      if (S.mode !== 'delivery') msg = 'is for delivery orders';
      else if (sub < over) msg = `needs ${money(over - sub)} more for free delivery`;
      else if (R.fee > 0) { ok = true; free = true; msg = rule.n; }
      else msg = 'isn’t needed: delivery is already free';
    }
    return { k, disc, ok, msg, free, save: r2(disc + (free ? R.fee : 0)) };
  }
  function totals() {
    const sub = r2(S.cart.reduce((a, l) => a + unit(l) * l.qty, 0)), count = S.cart.reduce((a, l) => a + l.qty, 0);
    const tries = S.cart.length ? Object.keys(D.codes).filter(k => k === S.code || D.codes[k].auto !== false).map(k => tryCode(k, sub)) : [];
    const good = tries.filter(x => x.ok).sort((a, b) => b.save - a.save || (b.k === S.code) - (a.k === S.code));
    const use = good[0] || null, typed = S.code ? tries.find(x => x.k === S.code) || tryCode(S.code, sub) : null;
    const disc = use ? use.disc : 0;
    const rw = S.redeem && R.rewardOff > 0 && S.profile && S.profile.points >= R.reward ? Math.min(r2(sub - disc), R.rewardOff) : 0;
    const base = r2(sub - disc - rw);
    const fee = S.mode === 'delivery' && S.cart.length && !(use && use.free) ? R.fee : 0;
    const tip = S.cart.length && S.tip ? r2(S.tip.amt != null ? Math.max(0, +S.tip.amt || 0) : base * (+S.tip.p || 0) / 100) : 0;
    const tax = r2(base * R.tax);
    return { sub, disc, code: use ? use.k : '', dn: use ? D.codes[use.k].n : '', ok: !!use, save: use ? use.save : 0, auto: !!use && use.k !== S.code, typed, runner: good[1] || null,
      msg: typed && !typed.ok ? typed.msg : '', fee, feeSaved: use && use.free ? R.fee : 0, tax, rw, tip, total: r2(base + fee + tax + tip), count };
  }
  // T1: one event layer, read by whichever analytics tool is added (Google Tag Manager, GA4, Meta and others read window.dataLayer)
  function track(event, x = {}) {
    try { const t = totals(); (window.dataLayer = window.dataLayer || []).push({ event, store: S.store || null, mode: S.mode, device: innerWidth < 640 ? 'phone' : innerWidth < 1024 ? 'tablet' : 'desktop', source: SRC.utm_source || '(direct)', campaign: SRC.utm_campaign || null, bag_value: t.total, bag_items: t.count, ...x }); } catch (e) { /* tracking never stops an order */ }
  }
  let lastCode = null;
  // C4: every line of the bill, the same on every screen: subtotal, deal, rewards, delivery fee, tip, tax, total
  const sumRows = (t, o = {}) => `<div class="sum"><span>Subtotal</span><span class="money">${money(t.sub)}</span></div>`
    + (t.disc ? `<div class="sum g"><span>${esc(t.code || 'Deal')}</span><span class="money">−${money(t.disc)}</span></div>` : '')
    + (t.rw ? `<div class="sum g"><span>Rewards</span><span class="money">−${money(t.rw)}</span></div>` : '')
    + (S.mode === 'delivery' ? `<div class="sum${t.feeSaved ? ' g' : ''}"><span>Delivery fee</span><span class="money">${t.fee ? money(t.fee) : t.feeSaved ? `<s>${money(t.feeSaved)}</s>Free` : 'Free'}</span></div>` : '')
    + (t.tip ? `<div class="sum"><span>Tip</span><span class="money">${money(t.tip)}</span></div>` : o.tipLater ? `<div class="sum"><span>Tip</span><span>Choose at checkout</span></div>` : '')
    + `<div class="sum"><span>Estimated tax</span><span class="money">${money(t.tax)}</span></div><div class="sum t"><span>Total</span><span class="money">${money(t.total)}</span></div>`;

  // ------------------------------------------------------------------ sold out today, store closed for orders
  const out = x => D.soldOut(x, S.store || null);
  const outTxt = () => S.store && STORE[S.store] ? `Sold out today at ${STORE[S.store].n}` : 'Sold out today';
  const shutTxt = () => { if (!D.set.ordering) return D.set.pausedText || 'We are not taking online orders right now.'; const st = S.store && STORE[S.store]; return st && st.paused ? st.pausedText || `${st.n} is not taking online orders right now. Call ${st.ph}.` : ''; };
  const soldLines = () => S.cart.filter(l => l.kind !== 'fixed' && l.kind !== 'deal' && out(ITEM[l.id]));
  // checkout is only possible when the store takes orders and nothing in the bag is sold out
  function blocked() {
    const m = shutTxt(); if (m) { toast({ t: 'Online orders are paused', s: m, ms: 6000 }); return true; }
    const g = soldLines(); if (g.length) { toast({ t: `${ITEM[g[0].id].n} is sold out today`, s: 'Please take it out of your bag, or pick another store.', ms: 6000 }); if (cur !== 'bag') go('bag'); return true; }
    return false;
  }
  const noticeHTML = () => { const m = shutTxt(), n = D.set.noticeOn && D.set.notice; return `${m ? `<p class="notice shut">${ic('clock')}<span>${esc(m)}</span></p>` : stateNote()}${n ? (D.set.noticeLink ? `<a class="notice" href="${esc(D.set.noticeLink)}">${ic('tag')}<span>${esc(n)}</span>${ic('right')}</a>` : `<p class="notice">${ic('tag')}<span>${esc(n)}</span></p>`) : ''}`; };

  function stateNote() {
    const st = STORE[S.store]; if (!st) return '';
    if (!asapOK()) { const sch = S.when && S.when > Date.now(); return `<button class="notice closed" type="button" data-act="store">${ic('clock')}<span><b>${esc(st.n)} opens at ${opensLbl()}.</b> Order now for later: ${verb()} at ${fmtT(readyAt())}${fmtDay(readyAt()) === 'Today' ? '' : fmtDay(readyAt()) === 'Tomorrow' ? ' tomorrow' : ' ' + fmtDay(readyAt())}.</span><u>Time</u></button>`; }
    if (busyNow()) return `<button class="notice busy" type="button" data-act="store">${ic('clock')}<span><b>Busy right now.</b> ${S.mode === 'delivery' ? 'Arrives' : 'Ready'} in about ${prep()} minutes at ${esc(st.n)}.</span><u>Schedule</u></button>`;
    return '';
  }

  // ------------------------------------------------------------------ names and descriptions
  const sizeLabel = i => `${D.sizes[i].in} ${D.sizes[i].n}`;
  // a dish whose photo follows a choice (each wing flavour has its own photo once it is in D.flavImg)
  const flavKey = (id, cfg) => { const m = D.flavImg && D.flavImg[id], it = ITEM[id]; if (!m || !it || !it.groups || !cfg || !cfg.sel) return null; const g = it.groups.find(x => x.k === 'flav'); const f = g && g.ch[cfg.sel.flav || 0]; return (f && m[f.n]) || null; };
  const SAUCE_KEY = { 'Homemade red': 'red', Alfredo: 'alfredo', BBQ: 'bbq', Pesto: 'pesto', 'Mild Buffalo': 'buffalo', 'Tikka masala': 'tikka' };
  const builtKey = l => l.id === 'byo' && l.cfg && SAUCE_KEY[l.cfg.sauce] ? `base/${SAUCE_KEY[l.cfg.sauce]}-${(l.cfg.cheese || 'Regular').toLowerCase()}` : '';
  const lineImg = l => l.kind === 'fixed' ? null : l.kind === 'deal' ? (DEAL[l.id] || {}).img : (l.kind === 'simple' && flavKey(l.id, l.cfg)) || builtKey(l) || ITEM[l.id].img;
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
    if (!d || !d.parts) return '';
    return d.parts.map((p, i) => p.kind === 'spec' ? `Specialty: ${(ITEM[v[i]] || ITEM.superduper).n}` : p.kind === 'soda' ? `2-litre ${v[i] || 'Coca-Cola'}` : p.kind === 'flav' ? `Wings: ${v[i] || 'Mild Buffalo'}`
      : `${p.n.replace('Large p', 'P')}: ${(v[i] || ['']).filter(Boolean).join(' & ') || 'Cheese'}`).join(' · ') + (d.id === 'family' ? ' · Breadsticks' : '');
  }
  const sig = l => l.kind + '|' + l.id + '|' + JSON.stringify(l.cfg || {}) + (l.free ? '|f' : '') + (l.kind === 'fixed' ? l.n + l.unit : '');
  function addLine(l) {
    const k = sig(l), ex = S.cart.find(x => sig(x) === k && !x.free);
    if (ex && !l.free) ex.qty += l.qty || 1; else S.cart.push({ ...l, qty: l.qty || 1, uid: uid() });
    track('item_added', { item_id: l.id, item_kind: l.kind, qty: l.qty || 1, price: l.kind === 'fixed' ? l.unit : unit(l) });
    save(); return ex || S.cart[S.cart.length - 1];
  }
  // ------------------------------------------------------------------ combos: the add-ons that go with what was chosen
  let CB = null;   // the open sheet's add-ons: { ids: offered, sel: ticked }
  const pairsOf = id => { const P = D.pairs, it = ITEM[id]; if (P[id] && P[id].length) return P[id]; if (!it) return P._deal; if (it.cat === 'pizza' || it.cat === 'build') return P._pizza; return P['_' + ({ pastas: 'pasta', calzones: 'calzone', subs: 'sub', desserts: 'dessert', beverages: 'drink' })[D.mcat(it)]] || P._pizza; };
  const combosFor = (ids, n = 3) => { const out = []; for (const id of ids) for (const a of pairsOf(id)) if (ITEM[a] && !ITEM[a].off && !D.soldOut(ITEM[a], S.store) && !out.includes(a) && !ids.includes(a) && !S.cart.some(l => l.id === a)) out.push(a); return out.slice(0, n); };
  const sideName = id => D.side[id] || ITEM[id].n.toLowerCase();
  const sideShort = id => sideName(id).replace(/^(a|an|the) /, '').replace(/^./, c => c.toUpperCase());
  // add-ons with a choice to make (wings flavour, salad dressing, dip): the customer picks it, nothing is picked for them
  const needs = it => it && it.kind === 'simple' && it.groups ? it.groups.filter(g => g.one && g.k !== 'size' && g.ch.length > 1) : [];
  const sideLine = id => ({ kind: 'simple', id, cfg: { sel: { ...simpleCfg(ITEM[id]).sel, ...((CB && CB.pick && CB.pick[id]) || {}) } }, qty: 1 });
  const sidePrice = id => unit(sideLine(id));
  const comboSum = () => CB ? CB.sel.reduce((a, id) => a + sidePrice(id), 0) : 0;
  function comboRow() {
    if (!CB || !CB.ids.length) return '';
    const pk = CB.pick || {}, picks = CB.ids.filter(id => CB.sel.includes(id)).flatMap(id => needs(ITEM[id]).map(g => { const v = (pk[id] || {})[g.k], ask = CB.ask === id + '|' + g.k; return `<div class="cb-pick${ask ? ' ask' : ''}" data-id="${id}" data-g="${g.k}"><p class="k">${esc(sideShort(id))}: ${v == null ? `choose a ${esc(g.n.toLowerCase())}` : esc(g.n.toLowerCase())}</p><div class="chips" role="radiogroup" aria-label="${esc(ITEM[id].n)} ${esc(g.n)}">${g.ch.map((c, i) => `<button type="button" class="chip" role="radio" aria-checked="${v === i}" data-act="cb-pick" data-id="${id}" data-g="${g.k}" data-i="${i}">${esc(c.n)}</button>`).join('')}</div></div>`; })).join('');
    return `<div class="grp combo"><p class="k">Make it a combo <em>optional</em></p><div class="addons cmb" role="group" aria-label="Add-ons that go with it">${CB.ids.map(id => { const it = ITEM[id], on = CB.sel.includes(id); return `<button type="button" class="addon${on ? ' on' : ''}" data-act="combo" data-id="${id}" aria-pressed="${on}" aria-label="${esc(it.n)}, ${money(sidePrice(id))}"><img src="${img(it.img)}" alt="" decoding="async"><span class="tx"><b>${esc(sideShort(id))}</b><small>+${money(sidePrice(id))}</small></span><span class="plus${on ? ' done' : ''}">${ic(on ? 'check' : 'plus')}</span></button>`; }).join('')}</div>${picks}</div>`;
  }
  // tick or untick an add-on in the open sheet; the price on the Add button follows
  function toggleCombo(id, on) {
    if (!CB || !CB.ids.includes(id)) return;
    const was = CB.sel.includes(id), now = on == null ? !was : on;
    CB.sel = now ? [...new Set([...CB.sel, id])] : CB.sel.filter(x => x !== id); if (!now && CB.ask && CB.ask.startsWith(id + '|')) CB.ask = null;
    comboPaint();
    if (now && !was && !needs(ITEM[id]).length) crew('react', pick(['Great combo!', 'Now that’s a combo!', 'Perfect together!']), { ms: 1800 });
  }
  function comboPaint() { if (cur === 'build' && B && sheet.hidden) renderBuild(); else { const row = $('#cb-row', sheet); if (row) row.innerHTML = comboRow(); if (UP) renderUp(); else if (IS) renderItem(); else if (SI) renderSimple(); else if (DS) dealFoot(); } }
  // a ticked add-on still waiting for its choice: the choice is shown and the add waits for it
  function comboWaits() {
    if (!CB) return false; const pk = CB.pick || {};
    for (const id of CB.sel) for (const g of needs(ITEM[id])) if ((pk[id] || {})[g.k] == null) {
      CB.ask = id + '|' + g.k; comboPaint(); const el = document.querySelector(`.cb-pick[data-id="${id}"][data-g="${g.k}"]`); if (el) el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
      toast({ img: ITEM[id].img, t: `Choose a ${g.n.toLowerCase()}`, s: `for your ${sideName(id)}`, ms: 2600, top: true }); return true;
    }
    return false;
  }
  // the chef on an open sheet suggests the first add-on; tapping the bubble ticks it
  function comboSay() {
    const a = CB && CB.ids.find(x => !CB.sel.includes(x)); if (!a) return false;
    crew('react', `Add ${sideName(a)}? Great combo!`, { onTap: () => toggleCombo(a, true), ms: 4500 }); return true;
  }
  function addCombo() { const ids = CB ? [...CB.sel] : []; ids.forEach(id => { addLine(sideLine(id)); markAdded(id, true); }); return ids; }
  const comboName = (n, ids) => n + (ids.length === 1 ? ' + ' + ITEM[ids[0]].n : ids.length > 1 ? ` + ${ids.length} add-ons` : '');
  // one add-on straight into the bag (from the chef's bubble after a one-tap add)
  function addSide(id) {
    const it = ITEM[id]; if (!it) return; if (needs(it).length) return openItem(id);
    needStore(() => {
      const before = clone(S.cart); addLine(sideLine(id)); markAdded(id, true);
      toast({ img: it.img, t: `Added: ${it.n}`, s: 'Great combo!', acts: [['Undo', () => { S.cart = before; save(); if (cur === 'bag') route(true); }]] });
      setTimeout(() => crew('react', pick(['Great combo!', 'Now that’s a combo!', 'Perfect together!']), { ms: 2000 }), 380);
      if (cur === 'bag') route(true);
    });
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  // at checkout, once per order: a panel over half the screen with what goes with the bag, one tap to add it
  let UP = null; const UPK = 'sp:up';
  const upSeen = v => { try { if (v === 0) sessionStorage.removeItem(UPK); else if (v) sessionStorage.setItem(UPK, '1'); return !!sessionStorage.getItem(UPK); } catch (e) { return false; } };
  function offerCombo() {
    if (!D.set.checkoutCombo || upSeen() || !S.cart.length || !sheet.hidden) return;
    const ids = combosFor(S.cart.filter(l => l.kind !== 'fixed').map(l => l.id), 3); if (!ids.length) return;
    upSeen(1);
    const first = S.cart.find(l => l.kind === 'pizza' || l.kind === 'byo' || l.kind === 'deal') || S.cart[0];
    const name = first.kind === 'deal' ? DEAL[first.id].title : first.id === 'byo' ? 'pizza' : lineTitle(first);
    CB = { ids, sel: [] }; UP = { name };
    openSheet(`<div class="up-pics" id="up-pics"></div><div class="up-main"><p class="k">Before you pay</p><h2 class="disp">Make it a combo?</h2><p class="up-s">Goes great with your ${esc(name)}.</p><div id="cb-row">${comboRow()}</div><div class="up-acts"><button class="btn" type="button" data-act="up-add" id="up-add"></button><button class="up-no" type="button" data-act="close">No, thanks</button></div></div>`,
      { cls: 'up', label: 'Make it a combo', focus: '#up-add', onClose: () => { UP = null; CB = null; } });
    renderUp();
  }
  function renderUp() {
    const box = $('#up-pics'), btn = $('#up-add'); if (!UP || !box || !btn) return;
    const sel = CB.ids.filter(id => CB.sel.includes(id)), show = sel.length ? sel : CB.ids.slice(0, 1), key = show.join();
    if (box.dataset.key !== key) {
      box.dataset.key = key; box.dataset.n = show.length;
      box.innerHTML = show.map(id => `<figure><img src="${img(ITEM[id].img)}" data-want="${imgL(ITEM[id].img)}" alt="${esc(ITEM[id].n)}"></figure>`).join(''); $$('img', box).forEach(sharpen);
    }
    box.classList.toggle('off', !sel.length);
    btn.innerHTML = sel.length ? `<span>Add to order · ${money(comboSum())}</span>` : 'Continue to checkout';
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
  const prepOf = st => st.busy && st.busyMin > st.prep ? st.busyMin : st.prep;   // E2: "Busy right now" in the CMS = the longer time
  const busyNow = () => { const st = STORE[S.store]; return !!st && st.busy && st.busyMin > st.prep; };
  const prep = () => (STORE[S.store] ? prepOf(STORE[S.store]) : 18) + (S.mode === 'delivery' ? R.deliveryExtra : 0);
  // store clock: every time is Birmingham time (Central), whatever the viewer's own time zone is
  const TZ = 'America/Chicago';
  const tzFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'long' });
  const wall = t => { const p = Object.fromEntries(tzFmt.formatToParts(new Date(t)).map(x => [x.type, x.value])); return { y: +p.year, mo: +p.month - 1, d: +p.day, h: +p.hour % 24, mi: +p.minute, wd: p.weekday }; };
  const tzOff = t => { const w = wall(t); return Date.UTC(w.y, w.mo, w.d, w.h, w.mi) - Math.floor(t / 6e4) * 6e4; };
  const at = (y, mo, d, h, mi) => { const g = Date.UTC(y, mo, d, h, mi); return g - tzOff(g - tzOff(g)); };
  const openAt = t => { const w = wall(t), h = w.h + w.mi / 60, H = D.hours(S.store, t); return !!H && h >= H.open && h <= H.close - .5; };
  const asapOK = () => openAt(Date.now()) && openAt(Date.now() + prep() * 6e4);
  function slotsFor(day) {
    const t0 = Date.now() + day * 864e5, w = wall(t0), H = D.hours(S.store, t0); if (!H) return [];
    const clock = v => at(w.y, w.mo, w.d, Math.floor(v), Math.round(v % 1 * 60)), start = clock(H.open), end = clock(H.close) - 30 * 6e4;
    const min = Date.now() + (prep() + 10) * 6e4, out = [];
    for (let t = start; t <= end; t += 15 * 6e4) if (t >= min) out.push(t);
    return out;
  }
  // closed right now and no time picked: the earliest real slot after opening, never "7:01 AM" before the store opens
  const readyAt = () => S.when && S.when > Date.now() ? new Date(S.when) : asapOK() ? new Date(Date.now() + prep() * 6e4) : new Date(nextSlot() || Date.now() + prep() * 6e4);
  const nextSlot = () => { for (let d = 0; d < 7; d++) { const l = slotsFor(d); if (l.length) return l[0]; } return 0; };
  const fmtT = d => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: TZ });
  const weekday = d => wall(+new Date(d)).wd;
  function fmtDay(d) {
    const a = wall(Date.now()), b = wall(+new Date(d)), n = Math.round((Date.UTC(b.y, b.mo, b.d) - Date.UTC(a.y, a.mo, a.d)) / 864e5);
    return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : new Date(d).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: TZ });
  }
  const opensTxt = () => { const n = nextSlot(); return n ? `${fmtDay(n)} ${fmtT(n)}` : ''; };
  // E1: the store's opening time (not the first ready time): "Opens at 11:00 AM", "Opens tomorrow 11:00 AM"
  const opensAt = () => { for (let d = 0; d < 8; d++) { const t0 = Date.now() + d * 864e5, w = wall(t0), H = D.hours(S.store, t0); if (!H) continue; const o = at(w.y, w.mo, w.d, Math.floor(H.open), Math.round(H.open % 1 * 60)); if (o > Date.now()) return o; } return 0; };
  const opensLbl = () => { const o = opensAt(); if (!o) return ''; const d = fmtDay(o); return fmtT(o) + (d === 'Today' ? '' : d === 'Tomorrow' ? ' tomorrow' : ' ' + d); };
  const verb = () => S.mode === 'delivery' ? 'arrives' : 'ready';
  function whenTxt(short) {
    if (S.when && S.when > Date.now()) return `${fmtDay(S.when)} · ${fmtT(S.when)}`;
    if (!asapOK()) return short ? `Opens ${opensLbl()} · order for later` : `Closed now · opens ${opensLbl()}`;
    return short ? `${verb() === 'ready' ? 'Ready' : 'Arrives'} about ${fmtT(readyAt())}` : `ASAP · ${verb()} about ${fmtT(readyAt())}`;
  }
  const miles = (a, b) => { const R0 = 3958.8, t = x => x * Math.PI / 180, dl = t(b.lat - a.lat), dn = t(b.lon - a.lon); const h = Math.sin(dl / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dn / 2) ** 2; return 2 * R0 * Math.asin(Math.sqrt(h)); };
  const dist = st => S.loc ? miles(S.loc, st) : null;
  const sortedStores = () => S.loc ? [...D.stores].sort((a, b) => dist(a) - dist(b)) : D.stores;
  const nearest = () => S.loc ? sortedStores()[0].id : null;

  // ------------------------------------------------------------------ header, ticket, bag buttons, pane
  let shownTotal = 0;
  // an order already placed: its store, address and time are fixed. On its tracker the header shows that order, locked;
  // anywhere else the header is for the next order, and says so.
  const liveOrders = () => S.orders.filter(o => STORE[o.store] && orderClock(o).p < 1);
  const orderOnView = () => { if (cur !== 'order' && cur !== 'confirmed') return null; const id = fromPath()[1]; return S.orders.find(o => String(o.id) === String(id)) || null; };
  const orderWhere = o => o.mode === 'delivery' ? `Delivery to ${o.addr}` : `Pickup at Sanpeggio’s ${STORE[o.store].n}`;
  // the longest wording that fits the header at this width
  function fit(el, texts) {
    const key = el.clientWidth + '|' + texts.join('|'); if (el.__fit === key) return el.textContent;
    const rg = document.createRange();
    for (const t of texts) { el.textContent = t; rg.selectNodeContents(el); if (!el.clientWidth || rg.getBoundingClientRect().width <= el.getBoundingClientRect().width + .1) break; }
    el.__fit = key; return el.textContent;
  }
  function opPill() {
    const st = STORE[S.store], o = orderOnView(), b = $('#op'), next = !o && liveOrders().length;
    b.classList.toggle('locked', !!o);
    b.setAttribute('aria-label', o ? `Order SP ${o.id}: ${orderWhere(o)}. The store can’t be changed after ordering.` : next ? 'Change pickup or delivery, store and time for your next order' : 'Change pickup or delivery, store and time');
    const del = S.mode === 'delivery', names = x => [x.n, x.n.replace(/ South$/, '')];
    if (o) {
      const p = orderClock(o).p, day = fmtDay(o.ready) === 'Today' ? '' : fmtDay(o.ready) + ' ', t = day + fmtT(o.ready), od = o.mode === 'delivery', os = STORE[o.store];
      const a = fit($('#op-a'), od ? [`Order SP ${o.id} · Delivery`, 'Delivery'] : [`Order SP ${o.id} · ${os.n}`, `Pickup · ${os.n}`, ...names(os)]);
      const v = p >= 1 ? (od ? 'Delivered' : 'Ready since') : od ? 'Arrives about' : 'Ready about';
      fit($('#op-b'), /SP/.test(a) ? [`${v} ${t}`, `${v.split(' ')[0]} ${t}`, t] : [`Order SP ${o.id} · ${t}`, `SP ${o.id} · ${t}`, `SP ${o.id}`]);
    } else if (st) {
      const a = fit($('#op-a'), del ? [`${next ? 'Next delivery' : 'Delivery'} to ${S.addr || 'your address'}`, `Delivery · ${S.addr || 'add your address'}`] : [...(next ? [`Next pickup at ${st.n}`] : []), `Pickup at ${st.n}`, `Pickup · ${st.n}`, ...names(st)]);
      const w = whenTxt(true), t = S.when && S.when > Date.now() ? w : asapOK() ? fmtT(readyAt()) : opensTxt();
      const sch = S.when && S.when > Date.now(), ol = opensLbl(), rt = fmtT(readyAt());
      fit($('#op-b'), next && !/^Next/.test(a) ? [`Next order · ${t}`, 'Next order'] : !asapOK() && !sch ? [`Opens at ${ol} · order for later`, `Opens ${ol} · order for later`, `Opens ${ol} · order ahead`, `Opens ${ol}`, 'Order ahead'] : busyNow() && !sch ? [`Busy · ready about ${rt}`, `Busy · ready ${rt}`, `Ready about ${rt}`, rt] : [w, w.replace(/ about/, ''), t]);
    } else { fit($('#op-a'), ['Choose your store', 'Choose store']); fit($('#op-b'), ['7 kitchens around Birmingham', '7 kitchens']); }
    const ch = $('#op .op-ch'); if (ch) ch.textContent = o ? '' : st ? 'Change' : 'Choose';
    $('#op-ic').innerHTML = ic(o ? 'lock' : S.mode === 'delivery' ? 'moto' : 'box');
  }
  function refresh() {
    opPill();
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
    if (t.code !== lastCode) { if (t.code && lastCode !== null) track('deal_applied', { code: t.code, automatic: t.auto, saving: t.save }); lastCode = t.code; }
    btns.forEach(b => { b.classList.toggle('full', t.count > 0); const n = $('.bag-n', b); n.hidden = !t.count; n.textContent = t.count; b.setAttribute('aria-label', t.count ? `Bag, ${t.count} item${t.count > 1 ? 's' : ''}, ${money(t.sub)}` : 'Bag, empty'); });
    countTo(t.count ? t.sub : 0);
    renderPane(); renderAcct(); if (cur === 'menu') paintCards();
  }
  function bump() { if (reduce) return; $$('.tab-bag, .ah-bag').forEach(b => { b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }); }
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
    const pt = $('#ah-pts'); if (pt) { pt.hidden = !S.profile; if (S.profile) { $('span', pt).textContent = S.profile.points; pt.setAttribute('aria-label', `${S.profile.points} reward points${S.profile.points >= R.reward ? ', a reward is ready' : ''}`); pt.classList.toggle('ready', S.profile.points >= R.reward); } }
  }
  function renderRail() {
    const rail = $('#rail'); if (!rail) return;
    rail.innerHTML = `<p class="k">Menu</p>${D.cats.map(c => `<a class="cat" href="${P('menu/' + c.k)}" data-cat="${c.k}"><img src="${img(c.img)}" alt="" loading="lazy" fetchpriority="low" decoding="async">${c.n}</a>`).join('')}
      <a class="cat" href="${P('deals')}"><img src="${img('pepperoni')}" alt="" loading="lazy" fetchpriority="low" decoding="async">Deals</a>
      <a class="cat" href="/catering" data-ct><img src="/assets/img/app/spread-s.webp" alt="" loading="lazy" fetchpriority="low" decoding="async">Catering</a>
      <div class="rail-foot"><a href="/catering">Catering</a> · <a href="/gift-cards">Gift cards</a> · <a href="/locations">Locations</a><br><a href="/our-story">Our story</a> · <a href="/franchise">Franchise</a> · <a href="/join-team">Careers</a> · <a href="/contact-us">Contact</a></div>`;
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
    toastEl.classList.toggle('top', !!o.top || ['bag', 'checkout'].includes(cur)); toastEl.classList.add('on'); toastT = setTimeout(hideToast, o.ms || 4200);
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
  let sheetDone = null, lastFocus = null, histOn = false, skipPop = false;
  addEventListener('popstate', () => { if (skipPop) { skipPop = false; return; } if (histOn) { histOn = false; closeSheet('pop'); } });
  function openSheet(html, o = {}) {
    lastFocus = document.activeElement; hideToast(); hideNote(); sheet.className = 'sheet' + (o.full ? ' full' : '') + (o.cls ? ' ' + o.cls : '');
    if (o.full && !histOn) { try { history.pushState({ sheet: 1 }, ''); histOn = true; } catch (e) { /* the sheet works without it */ } }
    sheet.innerHTML = `<div class="grab" aria-hidden="true"></div>${html}`;
    sheet.setAttribute('aria-label', o.label || 'Details');
    sheet.hidden = false; scrim.hidden = false; sheetDone = o.onClose || null;
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add('sheet-open')));
    document.body.style.overflow = 'hidden';
    setTimeout(() => { const f = o.focus ? $(o.focus, sheet) : $('.sh-x', sheet); f && f.focus({ preventScroll: true }); }, 60);
  }
  function closeSheet(how) {
    if (sheet.hidden || !document.body.classList.contains('sheet-open') && how === 'pop') return;
    if (histOn) { histOn = false; if (how === 'nav') { try { history.replaceState(null, ''); } catch (e) { /* */ } } else if (how !== 'pop') { skipPop = true; history.back(); } }
    crew('hush');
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
    SS = { first: !!o.first && !S.store, mode: S.mode, store: S.store || nearest(), addr: S.addr, when: S.when && S.when > Date.now() ? S.when : null, q: '', day: 0, later: !!(S.when && S.when > Date.now()), then: o.then || null, msg: o.msg || '' };
    if (o.mode) SS.mode = o.mode;
    openSheet(`${head(o.first && !S.store ? 'Choose your store' : 'Where & when?', o.first && !S.store ? 'Welcome to Sanpeggio’s' : '')}<div class="sh-body" id="ss"></div><div class="sh-foot"><button class="btn" type="button" data-act="ss-ok" id="ss-ok"></button></div>`, { label: 'Choose pickup or delivery, store and time', focus: o.focusWhen ? '#ss-when' : '.sh-x', onClose: () => { SS = null; if (LMAP) { try { LMAP.map.remove(); } catch (e) { /* */ } LMAP = null; } } });
    renderStore(); if (o.focusWhen) setTimeout(() => { const w = $('#ss-when'); w && w.scrollIntoView({ block: 'center' }); }, 80);
  }
  function storePrep(st) { return prepOf(st) + (SS.mode === 'delivery' ? R.deliveryExtra : 0); }
  // the store map: real Birmingham streets (Leaflet + OpenStreetMap tiles, warmed to the brand), loaded only when this sheet opens.
  // Red pins are the seven stores; tap one to choose it; choosing from the list flies the map there. A production site would use a keyed map service.
  const LEAF = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
  let LMAP = null;
  const loadCSS = href => new Promise(res => { if (document.querySelector(`link[href="${href}"]`)) return res(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = l.onerror = res; document.head.append(l); });
  const pinIcon = (st, sel) => L.divIcon({ className: 'lpin' + (sel ? ' sel' : ''), html: `<i></i>${sel ? `<b>${esc(st.n)}</b>` : ''}`, iconSize: [36, 44], iconAnchor: [18, 42] });
  async function mountMap() {
    const slot = $('#smap-slot'); if (!slot) return;
    if (LMAP) { slot.replaceWith(LMAP.el); LMAP.map.invalidateSize(); syncMap(); return; }
    if (mountMap.busy) return; mountMap.busy = true;
    try { await Promise.all([loadCSS(LEAF + 'leaflet.min.css'), window.L ? null : loadScript(LEAF + 'leaflet.min.js')]); } catch (e) { mountMap.busy = false; return; }   // offline: the drawn map stays
    mountMap.busy = false;
    const slot2 = $('#smap-slot'); if (!SS || !slot2 || !window.L) return;
    const el = document.createElement('div'); el.className = 'smap real'; el.setAttribute('aria-label', 'Map of the seven Sanpeggio’s stores');
    slot2.replaceWith(el);
    const map = L.map(el, { zoomControl: true, scrollWheelZoom: false, attributionControl: true, zoomSnap: .5 });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'osm-warm', attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
    map.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener">Leaflet</a>');
    map.on('click', () => map.scrollWheelZoom.enable());
    const markers = {};
    D.stores.forEach(st => {
      const m = L.marker([st.lat, st.lon], { icon: pinIcon(st, st.id === SS.store), title: st.n, riseOnHover: true, keyboard: true }).addTo(map);
      m.on('click', () => { if (!SS) return; SS.store = st.id; renderStore(); });
      markers[st.id] = m;
    });
    LMAP = { el, map, markers, me: null, sel: null };
    syncMap(true);
  }
  function syncMap(first) {
    if (!LMAP || !SS) return;
    const { map, markers } = LMAP, q = SS.q.trim().toLowerCase();
    D.stores.forEach(st => { const m = markers[st.id], hit = !q || (st.n + ' ' + st.a + ' ' + st.c).toLowerCase().includes(q); m.setIcon(pinIcon(st, st.id === SS.store)); m.setOpacity(hit ? 1 : .35); m.setZIndexOffset(st.id === SS.store ? 1000 : 0); });
    if (S.loc) { if (!LMAP.me) LMAP.me = L.marker([S.loc.lat, S.loc.lon], { icon: L.divIcon({ className: 'lme', html: '<i></i>', iconSize: [18, 18], iconAnchor: [9, 9] }), interactive: false, keyboard: false }).addTo(map); else LMAP.me.setLatLng([S.loc.lat, S.loc.lon]); }
    const sel = STORE[SS.store], hits = D.stores.filter(st => !q || (st.n + ' ' + st.a + ' ' + st.c).toLowerCase().includes(q));
    if (first || LMAP.q !== q) {
      const pts = (hits.length ? hits : D.stores).map(st => [st.lat, st.lon]); if (S.loc && !q) pts.push([S.loc.lat, S.loc.lon]);
      if (first && sel && !q) map.setView([sel.lat, sel.lon], 12); else map.fitBounds(pts, { padding: [36, 36], maxZoom: 13, animate: !first });
    } else if (sel && LMAP.sel !== SS.store) map.flyTo([sel.lat, sel.lon], Math.max(map.getZoom(), 12.5), { duration: reduce ? 0 : .8 });
    LMAP.sel = SS.store; LMAP.q = q;
  }
  function renderStore() {
    const box = $('#ss'); if (!box || !SS) return;
    const q = SS.q.trim().toLowerCase();
    const list = sortedStores().filter(s => SS.mode !== 'delivery' || s.delivery !== false).filter(s => !q || (s.n + ' ' + s.a + ' ' + s.c).toLowerCase().includes(q));
    const la = D.stores.map(s => s.lat), lo = D.stores.map(s => s.lon), mx = [Math.min(...lo), Math.max(...lo)], my = [Math.min(...la), Math.max(...la)];
    const P = (lat, lon) => [8 + (lon - mx[0]) / (mx[1] - mx[0]) * 84, 30 + (my[1] - lat) / (my[1] - my[0]) * 62];
    const pins = D.stores.map((s, i) => { const [x, y] = P(s.lat, s.lon); return `<button type="button" class="mpin${s.id === SS.store ? ' sel' : ''}" style="left:${x}%;top:${y}%;--d:${i * 50}ms" data-act="ss-store" data-id="${s.id}" aria-label="${esc(s.n)}"><i></i>${s.id === SS.store ? `<b>${esc(s.n)}</b>` : ''}</button>`; }).join('');
    let me = ''; if (S.loc) { const [x, y] = P(S.loc.lat, S.loc.lon); if (x > -5 && x < 105 && y > -5 && y < 105) me = `<span class="me" style="left:${Math.min(96, Math.max(4, x))}%;top:${Math.min(94, Math.max(6, y))}%"></span>`; }
    const as = (id, fn) => { const sv = S.mode, ss = S.store; S.mode = SS.mode; S.store = id; const r = fn(); S.mode = sv; S.store = ss; return r; };
    const sOK = as(SS.store, () => ({ ok: asapOK(), sl: [0, 1, 2, 3, 4, 5, 6].map(slotsFor) }));
    const stat = s => { const x = as(s.id, () => ({ ok: asapOK(), first: nextSlot() })); return s.paused ? ['shut', 'Not taking online orders right now'] : x.ok ? ['ok', `${SS.mode === 'delivery' ? 'Delivery' : 'Ready'} in ~${storePrep(s)} min`] : ['shut', `Closed now · opens ${x.first ? (fmtDay(x.first) === 'Today' ? '' : fmtDay(x.first) === 'Tomorrow' ? 'tomorrow ' : fmtDay(x.first) + ' ') + fmtT(x.first) : 'soon'}`]; };
    // closed right now: pick the first time the store can have it ready, so "Order ahead" works in one tap
    if (!sOK.ok && !SS.when && !SS.later) { if (sOK.sl[0][0]) SS.when = sOK.sl[0][0]; else { const d = sOK.sl.findIndex(l => l.length); if (d > 0) { SS.later = true; SS.day = d; SS.when = sOK.sl[d][0]; } } }
    const first = sOK.sl[0][0] || (sOK.sl.find(l => l.length) || [])[0];
    const today = sOK.sl[0].slice(0, 5);
    const days = sOK.sl.map((l, i) => l.length ? `<option value="${i}"${i === SS.day ? ' selected' : ''}>${fmtDay(Date.now() + i * 864e5)}</option>` : '').join('');
    const daySlots = sOK.sl[SS.day] || [];
    box.innerHTML = `
      ${SS.msg ? `<p class="note" style="margin-bottom:12px">${ic('store')}<span>${esc(SS.msg)}</span></p>` : ''}${SS.first && !S.loc ? `<button class="btn line near-btn" type="button" data-act="locate">${ic('loc')}Use my location to find the nearest store</button><p class="lede near-or">or type your ZIP code below. Prices, deals and ready times are set by each store.</p>` : SS.first && S.loc ? `<p class="lede near-or">${S.locFrom === 'zip' ? `Nearest to ${esc(S.locZip)}` : 'Nearest to you'} is at the top. Prices, deals and ready times are set by each store.</p>` : ''}
      <div class="seg" role="radiogroup" aria-label="Pickup or delivery" style="--at:${SS.mode === 'delivery' ? 1 : 0}"><button type="button" role="radio" aria-checked="${SS.mode === 'pickup'}" data-act="ss-mode" data-mode="pickup">${ic('box')}Pickup</button><button type="button" role="radio" aria-checked="${SS.mode === 'delivery'}" data-act="ss-mode" data-mode="delivery">${ic('moto')}Delivery</button></div>
      ${SS.mode === 'delivery' ? `<label class="field" style="margin-top:12px"><span>Deliver to</span><input id="ss-addr" autocomplete="street-address" placeholder="House number, street, city" value="${esc(SS.addr)}"></label>${SS.err ? `<p class="addr-err" role="alert">${esc(SS.err)}${SS.errPick ? ' <button type="button" class="link" data-act="ss-mode" data-mode="pickup">Pick up instead</button>' : ''}</p>` : ''}` : ''}
      <div class="search-row"><input id="ss-q" type="search" placeholder="City, ZIP or store" aria-label="Find a store by city, ZIP or name" value="${esc(SS.q)}"><button class="locate" type="button" data-act="locate" aria-label="Use my location">${ic('loc')}</button></div>
      <div class="smap" id="smap-slot" aria-hidden="false"><svg viewBox="0 0 360 180" preserveAspectRatio="none" aria-hidden="true"><path d="M-10 40 C 80 70, 150 60, 200 110 S 300 150, 370 130" stroke="#fff" stroke-width="9" fill="none"/><path d="M40 -10 C 70 60, 120 120, 110 200" stroke="#fff" stroke-width="7" fill="none"/><path d="M230 -10 C 220 60, 260 120, 250 200" stroke="#fff" stroke-width="7" fill="none"/><path d="M-10 150 C 90 130, 180 170, 370 60" stroke="#fff" stroke-width="5" fill="none" opacity=".8"/></svg>${pins}${me}</div>
      <p class="k" style="margin:16px 0 8px">${SS.mode === 'delivery' ? 'Delivering from' : 'Pick up from'}</p>
      <div class="stores" role="radiogroup" aria-label="Stores">${list.map(s => { const d = dist(s); return `<button type="button" class="store" role="radio" aria-checked="${s.id === SS.store}" data-act="ss-store" data-id="${s.id}"><span class="radio"></span><span class="grow"><b>${esc(s.n)}${S.loc && s.id === nearest() ? ' <em class="near-tag">Nearest</em>' : ''}${s.busy && s.busyMin > s.prep ? ' <em class="near-tag busy-tag">Busy</em>' : ''}</b><small>${esc(s.a)}, ${esc(s.c.split(',')[0])}</small><small class="${stat(s)[0]}">${stat(s)[1]}</small></span>${d != null ? `<span class="mi">${d.toFixed(1)} mi</span>` : ''}</button>`; }).join('') || '<p class="note">No store matches that. Try a city such as Hoover, Pelham or Birmingham.</p>'}</div>
      <p class="k" id="ss-when" style="margin:18px 0 8px">When</p>
      <div class="slots" role="radiogroup" aria-label="Time">
        <button type="button" class="chip" role="radio" aria-checked="${!SS.later && !SS.when && sOK.ok}" data-act="ss-when" data-t="asap" ${sOK.ok ? '' : 'disabled'}>ASAP${sOK.ok ? '' : ' · closed'}</button>
        ${today.map(t => `<button type="button" class="chip" role="radio" aria-checked="${SS.when === t && !SS.later}" data-act="ss-when" data-t="${t}">${fmtT(t)}</button>`).join('')}
        <button type="button" class="chip" role="radio" aria-checked="${SS.later}" data-act="ss-later">Later…</button>
      </div>
      ${SS.later ? `<div class="two" style="margin-top:10px"><label class="field"><span>Day</span><select id="ss-day">${days}</select></label><label class="field"><span>Time</span><select id="ss-time">${daySlots.map(t => `<option value="${t}"${t === SS.when ? ' selected' : ''}>${fmtT(t)}</option>`).join('')}</select></label></div><p class="lede" style="padding:8px 0 0;margin:0">Order up to 7 days ahead.</p>` : ''}
      <p class="lede" style="padding:12px 0 0;margin:0">Times are Birmingham time.${LIVE ? '' : ' Hours and prep times are sample values in this preview; the live app uses each store’s real ones.'}</p>`;
    const st = STORE[SS.store], ok = $('#ss-ok');
    const needAddr = SS.mode === 'delivery' && !SS.addr.trim();
    ok.disabled = !st || st.paused || needAddr || (!sOK.ok && !SS.when);
    ok.innerHTML = !st ? 'Choose a store' : needAddr ? 'Add your delivery address' : !sOK.ok && SS.when ? `Order ahead from ${esc(st.n)} ${ic('right')}` : `${SS.mode === 'delivery' ? 'Deliver from' : 'Order from'} ${esc(st.n)} ${ic('right')}`;
    const qi = $('#ss-q'); qi.addEventListener('input', () => { SS.q = qi.value; const z = SS.q.trim(); if (/^\d{5}$/.test(z)) { const c = (window.SP_ZIPS || {})[z]; if (c) { S.loc = { lat: c[0], lon: c[1] }; S.locFrom = 'zip'; S.locZip = z; persist(); SS.q = ''; SS.store = nearest(); renderStore(); refresh(); const n = $('#ss-q'); n && n.blur(); return; } } const pos = qi.selectionStart; renderStore(); const n = $('#ss-q'); n.focus(); n.setSelectionRange(pos, pos); });
    const ai = $('#ss-addr'); if (ai) ai.addEventListener('input', () => { SS.addr = ai.value; if (SS.err) { SS.err = ''; const e = $('.addr-err'); if (e) e.remove(); } const okb = $('#ss-ok'); const need = !SS.addr.trim(); okb.disabled = !STORE[SS.store] || need; okb.innerHTML = need ? 'Add your delivery address' : `Deliver from ${esc(STORE[SS.store] ? STORE[SS.store].n : '')} ${ic('right')}`; });
    const dsel = $('#ss-day'); if (dsel) dsel.addEventListener('change', () => { SS.day = +dsel.value; const l = sOK.sl[SS.day]; SS.when = (asapOK() ? l[Math.min(l.length - 1, 24)] : l[0]) || null; renderStore(); });
    const tsel = $('#ss-time'); if (tsel) { if (!SS.when || !daySlots.includes(SS.when)) SS.when = (asapOK() ? daySlots[Math.min(daySlots.length - 1, 24)] : daySlots[0]) || null; tsel.value = SS.when; tsel.addEventListener('change', () => { SS.when = +tsel.value; renderStore(); }); }
    // S1: on a first visit the drawn map shows at once; the live street map loads on the first touch, so the menu is not kept waiting
    if (SS.first && !LMAP) { const up = () => { sheet.removeEventListener('pointerdown', up); sheet.removeEventListener('keydown', up); mountMap(); }; sheet.addEventListener('pointerdown', up); sheet.addEventListener('keydown', up); } else mountMap();
  }
  // a delivery address is looked up first: there has to be such an address, inside the delivery distance of a kitchen;
  // the nearest kitchen that delivers is the one that cooks it
  async function checkAddr() {
    const q = SS.addr.trim(), okb = $('#ss-ok'); if (okb) { okb.disabled = true; okb.innerHTML = 'Checking the address…'; }
    let r; try { r = await (await fetch('/api/geo?q=' + encodeURIComponent(q))).json(); } catch (e) { r = { ok: false, down: true }; }
    if (!SS || SS.mode !== 'delivery' || SS.addr.trim() !== q) return;
    if (r.down) return confirmStore(true);   // the address finder is not answering: the order is not held up
    if (!r.ok) { SS.err = 'We could not find that address. Add the house number, the street and the city.'; SS.errPick = false; renderStore(); return; }
    const max = R.deliveryMiles || 5, near = D.stores.filter(x => x.delivery !== false && !x.paused && x.lat).map(x => ({ x, d: miles(r, x) })).sort((a, b) => a.d - b.d)[0];
    if (!near || near.d > max) { SS.err = near ? `${r.address} is ${near.d.toFixed(1)} miles from our nearest kitchen (${near.x.n}). We deliver up to ${max} miles.` : 'None of our kitchens delivers there.'; SS.errPick = true; renderStore(); return; }
    SS.addr = r.address; SS.store = near.x.id; SS.miles = near.d; S.loc = { lat: +r.lat.toFixed(3), lon: +r.lon.toFixed(3) }; confirmStore(true);
  }
  function confirmStore(checked) {
    if (!SS || !STORE[SS.store]) return;
    if (SS.mode === 'delivery' && checked !== true) return checkAddr();
    const first = !S.store, was = S.store;
    S.mode = SS.mode; S.store = SS.store; S.addr = SS.addr.trim(); S.when = SS.when; S.storeAt = Date.now();
    if (!S.when && !asapOK()) S.when = nextSlot() || null;
    track('store_confirmed', { first, how: S.locFrom || 'list', switched: !!(was && was !== S.store) });
    const then = SS.then; if (was && was !== S.store && S.cart.length) RECHECK = { from: was, fromN: STORE[was] ? STORE[was].n : '', to: S.store }; persist(); closeSheet(); refresh();
    const lv = liveOrders()[0]; toast({ t: `${lv ? 'Next order: ' : ''}${S.mode === 'delivery' ? 'delivery from' : 'pickup at'} ${STORE[S.store].n}${S.mode === 'delivery' && SS.miles != null ? `, ${SS.miles.toFixed(1)} mi away` : ''}`.replace(/^./, c => c.toUpperCase()), s: lv ? `Order SP ${lv.id} stays at ${STORE[lv.store].n}.` : S.mode === 'delivery' ? `To ${S.addr}` : whenTxt(), ms: lv ? 3600 : 3200 });
    if (RECHECK && RECHECK.to === S.store && RECHECK.from === was) { const sold = soldLines(); setTimeout(() => toast({ t: `Your bag is checked for ${STORE[S.store].n}`, s: sold.length ? `${sold.map(l => ITEM[l.id].n).join(', ')} ${sold.length > 1 ? 'are' : 'is'} sold out there today.` : `All ${S.cart.reduce((a, l) => a + l.qty, 0)} items are available, same prices.`, acts: cur === 'bag' ? [] : [['View bag', openBag]], ms: 5200 }), 450); }
    if (cur === 'menu' && first) { route(); scrollTo({ top: 0 }); }
    else if (cur === 'menu' || cur === 'bag' || cur === 'checkout') route(true);
    if (then) setTimeout(then, 350);
  }
  function needStore(fn, msg) { if (S.store) return fn(); openStore({ then: fn, msg: msg || 'Pick your store first, so prices, deals and ready times are right for it.' }); }
  function locate(cb) {
    const b = $('.locate'); if (!navigator.geolocation) { toast({ t: 'Location isn’t available', s: 'Search by city or ZIP instead.' }); return; }
    b && b.classList.add('busy');
    navigator.geolocation.getCurrentPosition(p => {
      S.loc = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3) }; S.locFrom = 'gps'; persist();
      if (SS) { SS.store = nearest(); renderStore(); } refresh(); cb && cb();
    }, () => { b && b.classList.remove('busy'); toast({ t: 'Location is off', s: 'Search by city, ZIP or store name instead.' }); }, { timeout: 9000, maximumAge: 6e5 });
  }

  // ------------------------------------------------------------------ item sheets
  function sharpen(el) { const big = el && el.dataset.want; if (!big || el.getAttribute('src') === big) return; const im = new Image(); im.onload = () => { if (el.dataset.want === big && document.contains(el)) el.src = big; }; im.src = big; }
  const RING = [.36, .63, .86, 1];
  let IS = null;
  function openItem(id, editUid) {
    if (!editUid) track('item_viewed', { item_id: id });
    const it = ITEM[id]; const l = editUid ? S.cart.find(x => x.uid === editUid) : null; if (it) railOn(D.mcat(it));
    CB = l || it.id === 'byo' ? null : { ids: combosFor([id]), sel: [] };
    if (!l) setTimeout(() => { if (document.body.classList.contains('sheet-open') && !comboSay()) crew('choose', id, it.n); }, it.id === 'byo' ? 600 : 520);   // after the sheet has slid up, so the chef stands on it; not if it was closed already
    if (it.id === 'byo') return openBuilder({ id, cfg: l && l.cfg, editUid, qty: l && l.qty });
    if (it.kind === 'simple') return openSimple(it, l);
    IS = { it, cfg: l ? clone(l.cfg) : pizzaCfg(it), qty: l ? l.qty : 1, editUid: l ? l.uid : null };
    openSheet(`${head(esc(it.n), it.sec.replace('Pizzas', 'Pizza'))}<div class="sh-pic" id="is-pic"></div><div class="sh-body" id="is"></div><div class="sh-dock" id="cb-row">${comboRow()}</div><div class="sh-foot" id="is-foot"></div>`, { full: true, label: it.n, onClose: () => { IS = null; CB = null; } });
    renderItem(true);
  }
  function renderItem(first) {
    const { it, cfg } = IS, box = $('#is'); if (!box) return;
    const sz = cfg.size, l = { kind: it.kind, id: it.id, cfg };
    const tops = Object.keys(cfg.tops);
    const rings = [3, 2, 1, 0].map(i => `<button type="button" class="rg${i === sz ? ' on' : i < sz ? ' in' : ''}" style="width:${RING[i] * 100}%;height:${RING[i] * 100}%" data-act="is-size" data-i="${i}" aria-label="${sizeLabel(i)}"><span>${D.sizes[i].in}${i === sz ? ' ' + D.sizes[i].n.toUpperCase() : ''}</span></button>`).join('');
    const pic = $('#is-pic'), pz = $('.rings img', pic);
    if (first || !pz) {
      pic.innerHTML = `<div class="rings" style="--rk:${Math.max(RING[sz], .63)}">${rings}<img src="${img(it.img)}" data-want="${imgL(it.img)}" alt="${esc(it.n)}" style="width:${RING[sz] * 92}%;height:${RING[sz] * 92}%"></div><button class="zoom-btn" type="button" data-act="zoom" data-k="${it.img}" data-n="${esc(it.n)}">${ic('search')}Zoom</button>`;
      sharpen($('.rings img', pic));
      box.innerHTML = `<p class="it-d">${esc(it.d)}</p>
        <div class="grp"><p class="k">Size</p><div class="picks four" role="radiogroup" aria-label="Size" id="is-sizes"></div></div>
        <div class="grp"><p class="k">Crust</p><div class="picks three" role="radiogroup" aria-label="Crust" id="is-crust"></div></div>
        <button class="tops-row" type="button" data-act="is-edit"><span class="stack-imgs">${tops.slice(0, 4).map(k => `<img src="${topImg(k)}" alt="">`).join('') || `<img src="${topImg('pepperoni')}" alt="">`}</span><span class="grow"><b style="font: 700 14px/1.15 var(--sans);display:block">${tops.length ? `${tops.length} topping${tops.length > 1 ? 's' : ''} on it` : it.id === 'cheese' ? 'Cheese pizza' : 'No extra toppings'}</b><small style="display:block;font: 500 12px/1.3 var(--sans);color:var(--mute)">Remove, add or go half-and-half</small></span><span class="link">Edit</span></button>`;
    } else {
      $$('.rg', pic).forEach(r => r.remove()); $('.rings', pic).insertAdjacentHTML('afterbegin', rings); $('.rings', pic).style.setProperty('--rk', Math.max(RING[sz], .63));
      pz.style.width = pz.style.height = RING[sz] * 92 + '%'; pz.style.rotate = (sz * 40) + 'deg';
    }
    $('#is-sizes').innerHTML = D.sizes.map((s, i) => `<button type="button" class="pk" role="radio" aria-checked="${i === sz}" data-act="is-size" data-i="${i}"><b>${s.in}</b><span>${s.n}</span><small>${money(unit({ ...l, cfg: { ...cfg, size: i, crust: 'ny' } }))}</small></button>`).join('');
    $('#is-crust').innerHTML = D.crusts.map(c => { const okc = !c.only || c.only.includes(sz); return `<button type="button" class="pk" role="radio" aria-checked="${cfg.crust === c.k}" data-act="is-crust" data-k="${c.k}"${okc ? '' : ' data-off="1"'}><span>${c.n}</span><small>${!okc ? c.note.split(',')[0].replace(/”/g, ' inch').replace(/ & /, ' and ') + ' only. Tap to switch size.' : c.add ? '+' + money(c.add) : 'Included'}</small></button>`; }).join('');
    $('#is-foot').innerHTML = `<div class="qty"><button type="button" data-act="is-qty" data-d="-1" aria-label="One less">${ic('minus')}</button><b>${IS.qty}</b><button type="button" data-act="is-qty" data-d="1" aria-label="One more">${ic('plus')}</button></div><button class="btn" type="button" data-act="is-add">${IS.editUid ? 'Update' : 'Add to bag'} · ${money(unit(l) * IS.qty + comboSum())}</button>`; soldFoot('#is-foot', it);
  }
  function itemCommit() {
    if (!IS.editUid && comboWaits()) return;
    const { it, cfg, qty, editUid } = IS; const l = { kind: it.kind, id: it.id, cfg: clone(cfg), qty };
    const from = $('.rings img', sheet) || $('.it-ph img', sheet);
    needStore(() => {
      if (out(it)) { toast({ img: it.img, t: it.n, s: outTxt() }); return; }
      if (editUid) { const i = S.cart.findIndex(x => x.uid === editUid); if (i >= 0) S.cart[i] = { ...l, uid: editUid }; save(); toast({ img: it.img, t: 'Updated', s: lineDesc(l) }); }
      else { addLine(l); var extra = addCombo(); fly(from); toast({ img: it.img, t: `Added: ${comboName((qty > 1 ? qty + ' × ' : '') + it.n, extra)}`, s: extra.length ? 'Great combo! ' + lineDesc(l) : lineDesc(l), acts: [['View bag', openBag]] }); }
      closeSheet(); markAdded(it.id); if (cur === 'bag') route(true);
      if (!editUid) setTimeout(() => extra && extra.length ? crew('react', 'Great combo! It’s all in your bag.') : crew('added', it.id, it.n), 420);
    });
  }
  // sold out today: the Add button says so and does nothing
  function soldFoot(sel, it) { if (!out(it)) return; const b = $(sel + ' .btn'); if (b) { b.disabled = true; b.textContent = outTxt(); } }
  let SI = null;
  function openSimple(it, l) {
    if (!l) track('item_viewed', { item_id: it.id });
    SI = { it, cfg: l ? clone(l.cfg) : simpleCfg(it), qty: l ? l.qty : 1, editUid: l ? l.uid : null, need: new Set(l ? [] : needs(it).map(g => g.k)) };
    openSheet(`${head(esc(it.n), it.sec)}<div class="sh-pic" id="si-pic"></div><div class="sh-body" id="si"></div><div class="sh-dock" id="cb-row">${comboRow()}</div><div class="sh-foot" id="si-foot"></div>`, { full: true, label: it.n, onClose: () => { SI = null; CB = null; } });
    renderSimple();
    // every flavour's photo, fetched quietly once the sheet is up, so switching flavour is instant
    const fl = D.flavImg && D.flavImg[it.id]; if (fl) setTimeout(() => Object.values(fl).forEach(k => { const im = new Image(); im.src = imgL(k); }), 400);
  }
  function renderSimple() {
    const { it, cfg } = SI, si = cfg.sel.size || 0, box = $('#si'); if (!box) return;
    const pic = flavKey(it.id, cfg) || it.img, want = imgL(pic);
    // a new flavour: keep the photo on screen until the new one has loaded, then swap (never an empty plate)
    const picEl = $('#si-pic'), prev = $('.it-ph img', picEl), same = prev && prev.dataset.want === want, was = prev && prev.complete && prev.naturalWidth ? prev.getAttribute('src') : null, swap = was && !same;
    if (!prev || swap) picEl.innerHTML = `<div class="it-ph">${it.img ? `<img src="${swap ? was : img(pic)}" data-want="${want}" alt="${esc(it.n)}">` : `<span class="mark" aria-hidden="true">${it.mark}</span>`}</div>${it.img ? `<button class="zoom-btn" type="button" data-act="zoom" data-k="${pic}" data-n="${esc(it.n)}">${ic('search')}Zoom</button>` : ''}`;
    box.innerHTML = `<p class="it-d">${esc(it.d)}</p>
      ${it.groups.map(g => {
        if (g.one && g.ch.length < 2 && !g.ch[0].p) return '';
        if (g.one && g.ch.length < 2) return '';
        if (g.one) return `<div class="grp" data-g="${g.k}"><p class="k">${esc(g.n)}${SI.need.has(g.k) ? ' <em class="req">choose one</em>' : ''}</p><div class="chips" role="radiogroup" aria-label="${esc(g.n)}">${g.ch.map((c, i) => `<button type="button" class="chip" role="radio" aria-checked="${!SI.need.has(g.k) && (cfg.sel[g.k] || 0) === i}" data-act="si-one" data-g="${g.k}" data-i="${i}">${esc(c.n)}${c.p ? `<small>${money(choiceP(c, si))}</small>` : ''}</button>`).join('')}</div></div>`;
        return `<div class="grp"><p class="k">${esc(g.n)} <em>optional</em></p>${g.ch.map((c, i) => `<button type="button" class="opt" role="checkbox" aria-checked="${(cfg.sel[g.k] || []).includes(i)}" data-act="si-multi" data-g="${g.k}" data-i="${i}"><span class="box">${ic('check')}</span>${esc(c.n)}<em>+${money(choiceP(c, si))}</em></button>`).join('')}</div>`;
      }).join('')}`;
    if (!prev || swap) sharpen($('.it-ph img', picEl));
    const l = { kind: 'simple', id: it.id, cfg };
    $('#si-foot').innerHTML = `<div class="qty"><button type="button" data-act="si-qty" data-d="-1" aria-label="One less">${ic('minus')}</button><b>${SI.qty}</b><button type="button" data-act="si-qty" data-d="1" aria-label="One more">${ic('plus')}</button></div><button class="btn" type="button" data-act="si-add">${SI.need.size ? `Choose a ${esc(it.groups.find(g => SI.need.has(g.k)).n.toLowerCase())}` : `${SI.editUid ? 'Update' : 'Add to bag'} · ${money(unit(l) * SI.qty + comboSum())}`}</button>`; soldFoot('#si-foot', it);
  }
  function simpleCommit() {
    if (SI.need && SI.need.size) { const k = [...SI.need][0], g = SI.it.groups.find(x => x.k === k), el = document.querySelector(`#si .grp[data-g="${k}"]`); if (el) { el.classList.remove('ask'); void el.offsetWidth; el.classList.add('ask'); el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); } toast({ img: SI.it.img, t: `Choose a ${g.n.toLowerCase()}`, s: SI.it.n, ms: 2400, top: true }); return; }
    if (!SI.editUid && comboWaits()) return;
    const { it, cfg, qty, editUid } = SI, l = { kind: 'simple', id: it.id, cfg: clone(cfg), qty }, from = $('.it-ph img', sheet);
    needStore(() => {
      if (out(it)) { toast({ img: it.img, t: it.n, s: outTxt() }); return; }
      if (editUid) { const i = S.cart.findIndex(x => x.uid === editUid); if (i >= 0) S.cart[i] = { ...l, uid: editUid, free: S.cart[i].free }; save(); }
      else { addLine(l); var extra = addCombo(); fly(from); toast({ img: flavKey(it.id, cfg) || it.img, t: `Added: ${comboName((qty > 1 ? qty + ' × ' : '') + it.n, extra)}`, s: extra.length ? 'Great combo! ' + lineDesc(l) : lineDesc(l), acts: [['View bag', openBag]] }); }
      closeSheet(); markAdded(it.id); if (cur === 'bag') route(true);
      if (!editUid) setTimeout(() => extra && extra.length ? crew('react', 'Great combo! It’s all in your bag.') : crew('added', it.id, it.n), 420);
    });
  }
  // deals: the ads from sanpeggiopizza.com/offers, each with a one-tap action
  let DS = null;
  const SODAS = ['Coca-Cola', 'Diet Coke', 'Coca-Cola Zero Sugar', 'Sprite', 'Pibb Extra', 'Minute Maid Lemonade'];
  const topOpts = sel => `<option value="">Cheese</option>${D.tops.filter(t => t.byo).map(t => `<option value="${t.n}"${t.n === sel ? ' selected' : ''}>${t.n}</option>`).join('')}`;
  const DEF = { family: ['superduper', ['Pepperoni'], 'Coca-Cola'], duo: [['Pepperoni', 'Sausage'], ['Pepperoni', 'Mushrooms']] };
  const dealCfg = id => { const d = DEAL[id] || {}, def = DEF[id], ps = d.parts || []; return { p: ps.map((p, i) => def && def[i] != null ? clone(def[i]) : p.kind === 'spec' ? (D.items.find(x => x.kind === 'pizza') || {}).id : p.kind === 'soda' ? SODAS[0] : p.kind === 'flav' ? FLAVS()[0] : ['Pepperoni']) }; };
  const FLAVS = () => { const g = ITEM.wings && ITEM.wings.groups.find(x => x.k === 'flav'); return g ? g.ch.map(x => x.n) : ['Mild Buffalo']; };
  const adSrc = (d, big) => !d.ad ? img(d.img) : d.ad.startsWith('u:') ? D.pic(d.ad, big ? '-l' : '') : `/assets/img/ads/${d.ad}${big ? '' : '-s'}.webp`;
  const dealAct = d => d.dine ? 'Details' : d.code ? 'Use code' : 'Add deal';
  function openDeal(id, editUid, promo) {
    if (!editUid) track('item_viewed', { item_id: id, item_kind: 'deal' });
    const d = DEAL[id], l = editUid ? S.cart.find(x => x.uid === editUid) : null;
    DS = { d, cfg: l ? clone(l.cfg) : dealCfg(id), editUid };
    CB = !editUid && !d.code && !d.dine && !promo ? { ids: combosFor([id]), sel: [] } : null;
    const field = (p, i) => {
      if (p.kind === 'spec') return `<div class="grp"><label class="field"><span>${esc(p.n)}</span><select data-dp="${i}">${D.items.filter(x => x.kind === 'pizza').map(x => `<option value="${x.id}"${x.id === DS.cfg.p[i] ? ' selected' : ''}>${esc(x.n)}</option>`).join('')}</select></label></div>`;
      if (p.kind === 'soda') return `<div class="grp"><label class="field"><span>${esc(p.n)}</span><select data-dp="${i}">${SODAS.map(f => `<option${f === DS.cfg.p[i] ? ' selected' : ''}>${f}</option>`).join('')}</select></label></div>`;
      if (p.kind === 'flav') return `<div class="grp"><label class="field"><span>${esc(p.n)}</span><select data-dp="${i}">${FLAVS().map(f => `<option${f === DS.cfg.p[i] ? ' selected' : ''}>${esc(f)}</option>`).join('')}</select></label></div>`;
      return `<div class="grp"><p class="k">${esc(p.n)} · ${p.kind === 'top2' ? 'two toppings' : 'one topping'}</p><div class="two">${[0, ...(p.kind === 'top2' ? [1] : [])].map(j => `<label class="field"><span class="sr">Topping ${j + 1}</span><select data-dp="${i}" data-j="${j}">${topOpts((DS.cfg.p[i] || [])[j])}</select></label>`).join('')}</div></div>`;
    };
    const foot = d.dine ? `<a class="btn line" href="/locations">Find a store</a><button class="btn" type="button" data-act="close">Got it</button>`
      : d.code ? `${promo ? '<button class="btn line" type="button" data-act="close">Not now</button>' : ''}<button class="btn" type="button" data-act="deal-add">Use code ${esc(d.code)}</button>`
      : `${promo ? '<button class="btn line" type="button" data-act="close">Not now</button>' : ''}<button class="btn" type="button" data-act="deal-add" id="ds-add">${editUid ? 'Update deal' : 'Add deal'} · ${money(d.price)}</button>`;
    openSheet(`${head(esc(d.title), promo ? 'Today’s offer' : d.dine ? 'Dine-in offer' : d.code ? 'Online offer · code ' + d.code : 'Online deal · ' + money(d.price) + (d.was ? ' (was ' + money(d.was) + ')' : ''))}${promo ? '' : `<div class="sh-pic ad"><img class="ad-big" src="${adSrc(d)}" data-want="${adSrc(d, true)}" alt="${esc(d.title)}. ${esc(d.line)}"></div>`}<div class="sh-body">${promo ? `<img class="ad-big" src="${adSrc(d, true)}" alt="${esc(d.title)}. ${esc(d.line)}">` : ''}<p class="it-d">${esc(d.line)}</p>
      ${d.parts && !promo ? d.parts.map(field).join('') : ''}
      ${d.code && d.adds ? `<p class="note" style="margin-top:12px">${ic('tag')}<span>Adds ${d.adds[1] > 1 ? d.adds[1] + ' × ' : ''}${esc(ITEM[d.adds[0]].n)} and the code to your bag. Change them in the bag any time.</span></p>` : ''}
      ${d.dine ? `<p class="note" style="margin-top:12px">${ic('store')}<span>Dine-in only, so it isn’t ordered online. Show this at the counter.</span></p>` : ''}
      </div>${promo ? '' : `<div class="sh-dock" id="cb-row">${comboRow()}</div>`}<div class="sh-foot">${foot}</div>`, { full: !promo, label: d.title, onClose: () => { DS = null; CB = null; } });
    sharpen($('.sh-pic .ad-big', sheet));
    if (CB) setTimeout(() => { if (document.body.classList.contains('sheet-open') && DS && DS.d.id === id) comboSay(); }, 520);
    $$('[data-dp]', sheet).forEach(s => s.addEventListener('change', () => { const i = +s.dataset.dp; if (s.dataset.j == null) DS.cfg.p[i] = s.value; else { const a = DS.cfg.p[i] = [...(DS.cfg.p[i] || [])]; a[+s.dataset.j] = s.value; } }));
  }
  function dealFoot() { const b = $('#ds-add', sheet); if (b && DS) b.textContent = `${DS.editUid ? 'Update deal' : 'Add deal'} · ${money(DS.d.price + comboSum())}`; }
  function addDeal(id, from) {
    const d = DEAL[id];
    if (d.dine) { openDeal(id); return; }
    needStore(() => {
      if (d.code) {
        if (d.adds) {
          const [iid, n, sel] = d.adds, it = ITEM[iid], rule = D.codes[d.code];
          const have = S.cart.filter(l => rule.kind === 'bogo' ? rule.test(l) : l.id === iid).reduce((a, l) => a + l.qty, 0);
          if (have < n) addLine(it.kind === 'simple' ? { kind: 'simple', id: iid, cfg: { sel: { ...simpleCfg(it).sel, ...(sel || {}) } }, qty: n - have } : { kind: it.kind, id: iid, cfg: pizzaCfg(it), qty: n - have });
        }
        S.code = d.code; save(); closeSheet(); fly(from); setTimeout(() => crew('deal', id), 420);
        const t = totals();
        const on = t.code === d.code;
        toast({ img: d.img, t: on ? `${d.code} applied` : `${d.code} is saved on your bag`, s: on ? `${d.title} · you save ${money(t.save)}` : t.typed && !t.typed.ok ? `It ${t.typed.msg}.` : `${t.code} saves you more, so we kept it`, acts: (D.codes[d.code] || {}).kind === 'delivery' && S.mode !== 'delivery' ? [['Switch to delivery', () => openStore({ mode: 'delivery' })]] : [['View bag', openBag]] });
        if (cur === 'bag') route(true);
        return;
      }
      if (DS && DS.d.id === id && !DS.editUid && comboWaits()) return;
      const l = { kind: 'deal', id, cfg: DS && DS.d.id === id ? clone(DS.cfg) : dealCfg(id), qty: 1 };
      if (DS && DS.editUid) { const i = S.cart.findIndex(x => x.uid === DS.editUid); S.cart[i] = { ...l, uid: DS.editUid }; save(); closeSheet(); if (cur === 'bag') route(true); return; }
      addLine(l); const dl = S.cart[S.cart.length - 1]; const extra = DS && DS.d.id === id ? addCombo() : []; fly(from || $('.ad-big', sheet)); closeSheet();
      setTimeout(() => extra.length ? crew('react', 'Great combo! It’s all in your bag.') : crew('deal', id), 420);
      toast({ img: d.img, t: `Added: ${comboName(d.title, extra)}`, s: dealDesc(l), acts: [['Customize', () => openDeal(id, dl.uid)]] });
      if (cur === 'bag') route(true);
    });
  }
  // now and then, a current offer greets you when the app opens (at most once a day, never over checkout or a deep link)
  function maybePromo() {
    const force = /[?&]promo/.test(location.search);
    if (!force && !/[?&]catering/.test(location.search) && (cur !== 'menu' || /[?&]nointro/.test(location.search))) return;
    const w = wall(Date.now()), day = `${w.y}-${w.mo}-${w.d}`;
    const ctForce = /[?&]catering/.test(location.search);
    if (ctForce || (D.set.popCatering && !force && mem('sp:cater-day') !== day && !liveOrders().length)) {
      if (!sheet.hidden || $('#intro')) { setTimeout(maybePromo, 1500); return; }
      const im = new Image(); im.src = SPREAD; const open = () => { if (!sheet.hidden || (cur !== 'menu' && !ctForce)) return; mem('sp:cater-day', day); openCater(); }; im.decode().then(open, open); return;
    }
    let last = '', n = 0; try { last = localStorage.getItem('sp:promo-day') || ''; n = +localStorage.getItem('sp:promo-n') || 0; } catch (e) { /* */ }
    if (!force && last === day) return;
    if (!sheet.hidden || $('#intro')) { setTimeout(maybePromo, 1500); return; }
    if (!D.set.popDeal && !force) return;
    const pool = D.deals.filter(d => d.ad && (!d.dine || ((d.days || [1, 2, 3, 4]).includes(D.wday()) && w.h < 14))); if (!pool.length) return;
    const d = pool[n % pool.length];
    try { localStorage.setItem('sp:promo-day', day); localStorage.setItem('sp:promo-n', n + 1); } catch (e) { /* */ }
    openDeal(d.id, null, true); sheet.classList.add('promo');
  }

  // ------------------------------------------------------------------ catering: the card, the pop-up, the notification and the dot on More
  const SPREAD = D.cater.photo ? `${D.cater.photo}?w=1100&fit=max&auto=format` : '/assets/img/app/spread.webp';
  const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* private window */ } return null; };
  const today = () => { const w = wall(Date.now()); return `${w.y}-${w.mo}-${w.d}`; };
  const ctTiers = () => `<ul class="ct-t">${D.catering.map(t => `<li><b>${t.n}</b><small>${t.r}</small><strong>${t.p}</strong></li>`).join('')}</ul>`;
  const ctPic = lazy => `<span class="ct-pic"><img src="${SPREAD}" alt="" width="1100" height="683"${lazy ? ' loading="lazy" fetchpriority="low"' : ''} decoding="async"></span>`;
  const ctCard = lazy => `<div class="ctw"><a class="ctc" href="/catering" data-ct aria-label="Catering: feed 5 to 50 and more. See the catering menu">${ctPic(lazy)}<span class="ctc-b"><span class="k">${esc(D.cater.kicker)}</span><h2 class="disp">Catering</h2><span class="ctc-s">${esc(D.cater.line)}</span>${ctTiers()}<span class="ctc-n">${esc(D.cater.note)}</span><span class="btn">See the catering menu</span></span></a></div>`;
  function openCater() {
    openSheet(`${head('Catering', D.cater.popTitle)}<div class="sh-body">${ctPic()}<p class="it-d">${esc(D.cater.line)}</p>${ctTiers()}<p class="ctc-n">${esc(D.cater.note)}</p></div>
      <div class="sh-foot"><button class="btn line" type="button" data-act="close">Not now</button><a class="btn" href="/catering#cmenu" data-ct>See the menu</a></div>`, { label: 'Catering', cls: 'promo cater' });
  }
  // the notification: once a day, after half a minute on the menu or as soon as the bag is party size; never over a sheet, a toast or checkout
  let noteT, noteSeen, noteN = 0, noteEl = null;
  const partySize = () => S.cart.reduce((n, l) => n + (ITEM[l.id] && (ITEM[l.id].kind === 'pizza' || ITEM[l.id].kind === 'byo') ? l.qty : 0), 0) >= 4;
  function hideNote() { clearTimeout(noteT); clearTimeout(noteSeen); if (noteEl) { const e = noteEl; noteEl = null; e.classList.remove('on'); setTimeout(() => e.remove(), 450); } }
  function showNote() {
    hideNote(); noteSeen = setTimeout(() => mem('sp:cater-note', today()), 3000);   // read, not just glimpsed behind a dish that opened
    const e = noteEl = document.createElement('aside'); e.className = 'cnote'; e.setAttribute('role', 'status'); e.setAttribute('aria-label', 'Catering');
    e.innerHTML = `<img src="/assets/img/app/spread-s.webp" alt="" width="62" height="41"><span class="grow"><small>Catering</small><b>${partySize() ? 'Feeding a crowd?' : esc(D.cater.popTitle)}</b><span>14” pizzas from ${esc(D.catering.map(t => t.p).sort((a, b) => parseFloat(a.slice(1)) - parseFloat(b.slice(1)))[0] || '')}, wings by the 50.</span></span><a href="/catering#cmenu" data-ct>See menu</a><button type="button" aria-label="Close">${ic('x')}</button>`;
    document.body.append(e); e.querySelector('button').addEventListener('click', () => { mem('sp:cater-note', today()); hideNote(); });
    const arm = () => { clearTimeout(noteT); noteT = setTimeout(hideNote, 12000); };
    e.addEventListener('pointerenter', () => clearTimeout(noteT)); e.addEventListener('pointerleave', arm); e.addEventListener('focusin', () => clearTimeout(noteT)); e.addEventListener('focusout', arm);
    requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('on'))); arm();
  }
  const noteOff = /[?&]nointro/.test(location.search) && !/[?&]note/.test(location.search);
  if (false) setInterval(() => {   // B2: the catering notification does not appear by itself any more
    if (noteEl || document.hidden || !['menu', 'deals', 'bag'].includes(cur) || !sheet.hidden || $('#intro') || toastEl.classList.contains('on') || mem('sp:cater-note') === today() || liveOrders().length) return;
    if (++noteN >= 30 || (noteN > 2 && partySize())) showNote();
  }, 1000);
  // the dot on More: there until catering has been seen that day
  function renderDot() {
    const on = D.set.dotCatering && mem('sp:cater-dot') !== today();
    $$('.nav-dot').forEach(d => { d.hidden = !on; const a = d.parentElement; if (on) a.setAttribute('aria-label', 'More, 1 notification: catering'); else a.removeAttribute('aria-label'); });
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-ct]')) { mem('sp:cater-dot', today()); mem('sp:cater-note', today()); mem('sp:cater-day', today()); renderDot(); hideNote(); } });

  // ------------------------------------------------------------------ builder
  const STEPS = ['Size', 'Crust', 'Sauce', 'Cheese', 'Toppings'];
  const PZ = [150, 196, 228, 258];
  let B = null;
  function openBuilder(o = {}) {
    if (!o.editUid) track('item_viewed', { item_id: 'byo' });
    const it = ITEM[o.id || 'byo'];
    B = { id: it.id, cfg: o.cfg ? clone(o.cfg) : pizzaCfg(it), editUid: o.editUid || null, qty: o.qty || 1, step: o.step ?? (it.kind === 'pizza' ? 4 : 0), place: 'whole', cb: o.editUid ? null : { ids: combosFor([it.id]), sel: o.sel || [] } };
    closeSheet('nav'); go('build');
  }
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  // Where a topping's pieces go. Each topping is spread evenly over the whole cheese (or its half), out to the crust, leaving
  // as much room as it can to the toppings already there. Once placed, pieces stay where they are.
  const CHEESE_R = 40.5;   // cheese radius, % of the picture's width
  const TOP_W = { pepperoni: 15, ham: 11, bacon: 12.5, chicken: 11.5, meatballs: 12, sausage: 11.5, beef: 11.5, mushrooms: 13, onions: 14, 'green-peppers': 14, 'banana-peppers': 12, jalapenos: 11, 'black-olives': 8.5, 'green-olives': 8.5, 'sun-dried-tomatoes': 11, tomatoes: 14, spinach: 12, pineapple: 11.5, 'hot-peppers': 13 };
  const topW = k => TOP_W[k] || 12;
  function layout(k, v, taken) {
    let seed = hash(k + v.w) % 2147483646 + 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 5; i++) rnd();
    const w = topW(k), kinds = Object.keys(B.cfg.tops).length, half = v.w !== 'whole', side = v.w === 'left' ? -1 : 1;
    const N = Math.round((w < 10 ? 18 : 15) * (kinds > 8 ? .67 : kinds > 4 ? .8 : 1) * (v.x > 1 ? 1.5 : 1) * (half ? .5 : 1));
    const R1 = CHEESE_R - w * .42, gap = w * .4, pts = [];
    const keep = p => {   // inside the cheese, and on its own side of the cut
      if (half && side * (p[0] - 50) < gap) p[0] = 50 + side * gap;
      const dx = p[0] - 50, dy = p[1] - 50, r = Math.hypot(dx, dy);
      if (r > R1) { p[0] = 50 + dx * R1 / r; p[1] = 50 + dy * R1 / r; if (half && side * (p[0] - 50) < gap) { p[0] = 50 + side * gap; p[1] = 50 + Math.sign(dy || 1) * Math.sqrt(R1 * R1 - gap * gap); } }
    };
    // start on a spiral, then let the pieces push apart until they fill the cheese; other toppings push too, more gently
    const a0 = rnd() * Math.PI * 2, G = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) { const p = half ? [50 + side * (gap + rnd() * (R1 - gap)), 50 + (rnd() - .5) * 1.8 * R1] : [50 + R1 * Math.sqrt((i + .5) / N) * Math.cos(a0 + i * G), 50 + R1 * Math.sqrt((i + .5) / N) * Math.sin(a0 + i * G)]; keep(p); pts.push(p); }
    const own = R1 * Math.sqrt((half ? 2.15 : 4.5) / N);
    for (let t = 0; t < 90; t++) {
      const f = .5 * (1 - t / 110);
      pts.forEach((p, i) => {
        let mx = 0, my = 0;
        const push = (q, reach, k2) => { const dx = p[0] - q[0], dy = p[1] - q[1], d = Math.hypot(dx, dy) || .01; if (d < reach) { mx += dx / d * (reach - d) * k2; my += dy / d * (reach - d) * k2; } };
        pts.forEach((q, j) => { if (j !== i) push(q, own, .5); });
        taken.forEach(q => push(q, (w + q[3]) * .46, .3));
        p[0] += mx * f; p[1] += my * f; keep(p);
      });
    }
    return pts.map(([x, y]) => [x + (rnd() - .5) * 1.4, y + (rnd() - .5) * 1.4, Math.round(rnd() * 360), w]);
  }
  function piecesFor(k, v) {
    const key = k + '|' + v.w + '|' + v.x; B.spots = B.spots || {};
    if (!B.spots[k] || B.spots[k].key !== key) {
      const taken = []; Object.entries(B.spots).forEach(([o, s]) => { if (o !== k && B.cfg.tops[o]) taken.push(...s.pts); });
      B.spots[k] = { key, pts: layout(k, v, taken) };
    }
    return B.spots[k].pts;
  }
  function drawTops(animateKeys) {
    const pz = $('#bpz'); if (!pz) return;
    $$('.tp', pz).forEach(e => e.remove());
    Object.keys(B.spots || {}).forEach(k => { if (!B.cfg.tops[k]) delete B.spots[k]; });
    const all = [];
    Object.entries(B.cfg.tops).forEach(([k, v]) => piecesFor(k, v).forEach(([x, y, r, w], i) => all.push({ k, x, y, r, w, i, z: -w + (hash(k + i) % 100) / 22 })));
    all.sort((p, q) => p.z - q.z);   // wide flat toppings underneath, small ones on top, mixed together
    const frag = document.createDocumentFragment();
    all.forEach(({ k, x, y, r, w, i }) => {
      const e = new Image(); e.src = pieceImg(k, i); e.alt = ''; e.className = 'tp' + (animateKeys && animateKeys.has(k) && !reduce ? ' drop' : ''); e.dataset.k = k;
      e.style.cssText = `left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;width:${w}%;rotate:${r}deg;--r0:${r + 90}deg;--dl:${i * 35}ms`; frag.append(e);
    });
    pz.insertBefore(frag, $('.split', pz));
  }
  // toppings photographed as several different pieces; the rest have one
  const PIECES = { sausage: 6, beef: 6, bacon: 6, chicken: 6, ham: 6, meatballs: 6, onions: 6, pineapple: 6 };
  const pieceImg = (k, i) => PIECES[k] ? topImg(`${k}-${1 + i % PIECES[k]}`) : topImg(k);
  // the pizza under the toppings: one photo per sauce and cheese level
  const baseKey = c => `${SAUCE_KEY[c.sauce] || 'red'}-${(c.cheese || 'Regular').toLowerCase()}`;
  const baseImg = c => `/assets/img/app/base/${baseKey(B && B.step === 2 ? { ...c, cheese: 'None' } : c)}.webp`;   // on the sauce step, the sauce before the cheese goes on
  const baseAlt = c => `Your pizza: ${c.sauce.toLowerCase()} sauce, ${c.cheese === 'None' ? 'no' : c.cheese.toLowerCase()} cheese`;
  function drawBase(now) {
    const box = $('#bpz .bases'); if (!box) return;
    const src = baseImg(B.cfg), top = box.lastElementChild; if (box.dataset.want === src) return;
    box.dataset.want = src; if (top && top.dataset.src === src && box.children.length === 1) return;
    const e = new Image(); e.className = 'base'; e.alt = baseAlt(B.cfg); e.dataset.src = src; e.decoding = 'async';
    const put = () => {
      if (!B || baseImg(B.cfg) !== src || !document.contains(box)) return;   // another sauce was picked while this one loaded
      const old = [...box.children]; box.append(e);
      if (now || reduce) { old.forEach(x => x.remove()); return; }
      e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' }).onfinish = () => old.forEach(x => x.remove());
    };
    e.onload = put; e.onerror = () => { e.onerror = null; e.src = '/assets/img/app/pie.webp'; };
    e.src = src;
  }
  // the other sauces (or cheese levels) are fetched while the customer reads the step, so a tap shows the new pizza at once
  const warmed = new Set();
  function warmBases() {
    const c = B.cfg, list = B.step === 1 || B.step === 2 ? D.sauces.map(s => ({ ...c, sauce: s })) : B.step === 3 ? D.cheeses.map(q => ({ ...c, cheese: q })) : [];
    list.filter(x => x.sauce !== 'Tikka masala' || c.sauce === 'Tikka masala').map(x => B.step === 1 ? `/assets/img/app/base/${baseKey({ ...x, cheese: 'None' })}.webp` : baseImg(x)).forEach(u => { if (!warmed.has(u)) { warmed.add(u); const i = new Image(); i.fetchPriority = 'low'; i.src = u; } });
  }
  function vBuild() {
    if (!B) B = { id: 'byo', cfg: pizzaCfg(ITEM.byo), editUid: null, qty: 1, step: 0, place: 'whole', cb: { ids: combosFor(['byo']), sel: [] } };
    const it = ITEM[B.id];
    view.innerHTML = `<div class="vw bld" id="bld"><div class="page-h bld-h"><a class="hbtn" href="${P('menu')}" aria-label="Back to the menu">${ic('left')}</a><h1 class="disp" style="font-size:30px">${it.id === 'byo' ? 'Build Your Own Pizza' : esc(it.n)}</h1></div><div class="bld-top">
        <div class="steps" role="tablist" aria-label="Build steps" id="b-steps"></div>
        <div class="bpz" id="bpz" data-place="${B.place}" style="--pz:${PZ[B.cfg.size]}px"><span class="hl"></span><span class="bases"></span><span class="split"></span><button type="button" class="half l" data-act="b-half" data-w="left" aria-label="Put toppings on the left half"></button><button type="button" class="half r" data-act="b-half" data-w="right" aria-label="Put toppings on the right half"></button></div>
      </div>
      <div class="bld-panel" id="b-panel"></div>
      <div class="bld-foot" id="b-foot"></div></div>`;
    drawBase(true); renderBuild(); drawTops(new Set(Object.keys(B.cfg.tops)));
  }
  function renderBuild() {
    const it = ITEM[B.id], c = B.cfg, l = { kind: it.kind, id: it.id, cfg: c }; CB = B.cb; railOn(D.mcat(it));
    requestAnimationFrame(() => { const st = $('#b-steps'), on = st && $('.on', st); if (on) st.scrollTo({ left: Math.max(0, on.offsetLeft - 16), behavior: reduce ? 'auto' : 'smooth' }); });
    $('#b-steps').innerHTML = STEPS.map((s, i) => `<button type="button" role="tab" aria-selected="${i === B.step}" class="${i === B.step ? 'on' : i < B.step ? 'done' : ''}" data-act="b-step" data-i="${i}">${i < B.step ? ic('check') : ''}${s}</button>`).join('');
    const pz = $('#bpz'); pz.style.setProperty('--pz', PZ[c.size] + 'px'); pz.dataset.place = B.step === 4 ? B.place : 'whole'; $('#bld').dataset.step = B.step; drawBase(); warmBases();
    const P = $('#b-panel'); let h = '';
    if (B.step === 0) h = `<h2>Size</h2><p>Watch the pizza grow. Prices for a cheese pizza${it.kind === 'pizza' ? ' as the chef makes it' : ''}.</p><div class="sizes" role="radiogroup" aria-label="Size">${D.sizes.map((s, i) => `<button type="button" class="sz" role="radio" aria-checked="${c.size === i}" data-act="b-size" data-i="${i}"><i style="width:${12 + i * 7}px;height:${12 + i * 7}px"></i><b>${s.in}</b><small>${s.n}</small><em>${money(unit({ ...l, cfg: { ...c, size: i, crust: 'ny', cheese: 'Regular', tops: it.kind === 'pizza' ? Object.fromEntries(it.tops.map(k => [k, { w: 'whole', x: 1 }])) : {} } }))}</em></button>`).join('')}</div>`;
    if (B.step === 1) h = `<h2>Crust</h2><p>Hand-tossed New York-style dough, made in every store.</p>${D.crusts.map(cr => { const okc = !cr.only || cr.only.includes(c.size); return `<button type="button" class="opt" role="radio" aria-checked="${c.crust === cr.k}" data-act="b-crust" data-k="${cr.k}"${okc ? '' : ' data-off="1"'}><span class="box">${ic('check')}</span>${cr.n}${cr.note ? ` <small style="color:var(--mute);font-weight:700">(${okc ? cr.note : cr.note.split(',')[0].replace(/”/g, ' inch').replace(/ & /, ' and ') + ' only. Tap to switch size.'})</small>` : ''}<em>${cr.add ? '+' + money(cr.add) : 'Included'}</em></button>`; }).join('')}`;
    if (B.step === 2) h = `<h2>Sauce</h2><p>Our homemade red, or something different. The cheese goes on next.</p><div class="chips" role="radiogroup" aria-label="Sauce">${D.sauces.filter(s => s !== 'Tikka masala' || it.sauce === 'Tikka masala').map(s => `<button type="button" class="chip" role="radio" aria-checked="${c.sauce === s}" data-act="b-sauce" data-v="${s}">${s}</button>`).join('')}</div>`;
    if (B.step === 3) h = `<h2>Cheese</h2><p>A melty medley, as much as you like.</p><div class="chips" role="radiogroup" aria-label="Cheese">${D.cheeses.map(s => `<button type="button" class="chip" role="radio" aria-checked="${c.cheese === s}" data-act="b-cheese" data-v="${s}">${s}${s === 'Extra' ? `<small>+${money(D.byo.xcheese[c.size])}</small>` : ''}</button>`).join('')}</div>`;
    if (B.step === 4) {
      const pre = new Set(it.kind === 'pizza' ? it.tops : []);
      h = `<h2>Toppings</h2><div class="seg" role="radiogroup" aria-label="Where the next topping goes" style="--n:3;--at:${['left', 'whole', 'right'].indexOf(B.place)};margin-bottom:8px">${['left', 'whole', 'right'].map(w => `<button type="button" role="radio" aria-checked="${B.place === w}" data-act="b-half" data-w="${w}">${w === 'whole' ? 'Whole' : w[0].toUpperCase() + w.slice(1) + ' half'}</button>`).join('')}</div>
        <p class="b-help"><span class="lg">Tap a side of the pizza, or choose above. </span>Tap a topping again for <b style="color:var(--ink)">extra</b>, a third time to take it off<span class="lg">. ${money(D.byo.top[c.size])} each on a ${D.sizes[c.size].in}</span>.</p>
        <div class="tiles">${D.tops.filter(t => t.byo || pre.has(t.k)).map(t => { const v = c.tops[t.k], so = out(t) && !v; return `<button type="button" class="tile${v ? ' on' : ''}${pre.has(t.k) ? ' preset' : ''}${so ? ' sold' : ''}"${so ? ' disabled' : ''} data-act="b-top" data-k="${t.k}" aria-pressed="${!!v}" aria-label="${esc(t.n)}${v ? `, on the ${v.w === 'whole' ? 'whole pizza' : v.w + ' half'}${v.x > 1 ? ', extra' : ''}` : ''}">${v ? `<span class="where">${v.w.toUpperCase()}${v.x > 1 ? ' ×2' : ''}</span>` : ''}<img src="${topImg(t.k)}" alt="" loading="lazy" fetchpriority="low" decoding="async">${esc(t.n)}<small>${pre.has(t.k) ? 'On this pizza' : '+' + money(D.byo.top[c.size])}</small></button>`; }).join('')}</div>`;
    }
    P.innerHTML = h + (B.step === 4 && comboRow() ? `<div class="bf-combo b-inline" id="cb-row">${comboRow()}</div>` : '');
    const price = unit(l) * B.qty + comboSum(), last = B.step === 4;
    const extra = lineDesc(l).split(' · ').slice(2).join(' · ') || (it.kind === 'pizza' ? it.n : 'Cheese pizza');
    $('#b-foot').innerHTML = `<div class="bf-row"><div class="bf-sum"><span class="price money">${money(price)}</span><small title="${esc(extra)}">${D.sizes[c.size].in} · ${comboSum() ? `+ ${CB.sel.length} add-on${CB.sel.length > 1 ? 's' : ''}` : esc(extra)}</small></div>
      <div class="btns">${last ? '' : `<button class="btn line" type="button" data-act="b-add" aria-label="Add to bag now, ${money(price)}">Add</button>`}<button class="btn" type="button" data-act="${last ? 'b-add' : 'b-next'}">${last ? `${B.editUid ? 'Update bag' : 'Add to bag'}` : `Next: ${STEPS[B.step + 1]} ${ic('right')}`}</button></div></div>`;
  }
  function buildCommit() {
    const it = ITEM[B.id], l = { kind: it.kind, id: it.id, cfg: clone(B.cfg), qty: B.qty };
    needStore(() => {
      if (B.editUid) { const i = S.cart.findIndex(x => x.uid === B.editUid); if (i >= 0) S.cart[i] = { ...l, uid: B.editUid }; save(); toast({ img: it.img, t: 'Updated in your bag', s: lineDesc(l) }); B = null; go('bag'); return; }
      CB = B.cb; if (comboWaits()) return; fly($('#bpz .base')); const ex = addCombo(); addLine(l);
      toast({ img: lineImg(l), t: `Added: ${comboName(it.id === 'byo' ? 'your pizza' : it.n, ex)}`, s: lineDesc(l), acts: innerWidth < 640 ? [['View bag', openBag]] : [['View bag', openBag], ['Build another', () => openBuilder()]], ms: 6500 });
      const next = ex.length ? null : combosFor([l.id])[0]; B = null; CB = null;
      setTimeout(() => go('menu'), 650);
      // once the menu is back, the chef offers the add-on that goes with it (one tap puts it in the bag)
      setTimeout(() => { if (cur === 'menu' && sheet.hidden) ex.length ? crew('react', 'Great combo! It’s all in your bag.') : next ? crew('react', `In the bag! Add ${sideName(next)}? Great combo!`, { onTap: () => addSide(next), ms: 5200 }) : crew('added', 'byo', 'Your pizza'); }, 1350);
    });
  }

  // ------------------------------------------------------------------ views
  let cur = '', timers = [], spy = null;
  const R_ = { menu: vHome, deals: vDeals, bag: vBag, checkout: vCheckout, order: vOrder, confirmed: vConfirmed, orders: vOrders, more: vMore, build: vBuild, search: vSearch };
  function go(h) { const u = P(h); if (location.pathname !== u || location.hash) history.pushState(null, '', u); route(); }
  function route(keepScroll) {
    timers.forEach(clearInterval); timers = []; if (spy) { spy.disconnect(); spy = null; }
    const [name, arg] = fromPath();
    const prev = cur; cur = R_[name] ? name : 'menu';
    document.body.dataset.view = cur;
    if (!sheet.hidden) closeSheet('nav');
    if (!['menu', 'deals', 'bag'].includes(cur)) hideNote();
    crew('hush');
    if (Date.now() - toastAt > 900) hideToast();
    const y = scrollY;
    const run = () => { R_[cur](arg); opPill(); if (prev && prev !== cur && ['order', 'confirmed'].some(x => x === prev || x === cur)) refresh(); $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === cur)); fxObserve(); heroState(); };
    if (document.startViewTransition && !reduce && prev && prev !== cur) document.startViewTransition(run); else run();
    if (keepScroll) scrollTo({ top: y }); else if (!(cur === 'menu' && arg)) scrollTo({ top: 0 });
    if (prev && prev !== cur) view.focus({ preventScroll: true });
  }
  addEventListener('popstate', () => route());
  document.addEventListener('click', e => { const a = e.target.closest('#tab-bag'); if (!a || isWide() || ['bag', 'checkout'].includes(cur) || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); e.stopPropagation(); openBag(); }, true);
  // an old style link (#menu, #bag, #order/1042) becomes the screen's address
  const fromHash = () => { const h = location.hash.slice(1); if (!h || !/^(menu|deals|bag|checkout|order|orders|more|build|search)\b/.test(h)) return false; history.replaceState(null, '', P(h) + location.search); return true; };
  addEventListener('hashchange', () => { if (fromHash()) route(); });
  // links to the app's own screens change the address without loading the page again
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/order"]'); if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    const u = new URL(a.href, location.href); if (u.origin !== location.origin) return;
    const [n, x] = fromPath(u.pathname);
    if (n === 'menu' && x && cur === 'menu' && $('#home-rest')) { e.preventDefault(); const sct = $('#c-' + x); sct && sct.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); history.replaceState(null, '', u.pathname); return; }
    e.preventDefault(); if (location.pathname !== u.pathname) history.pushState(null, '', u.pathname); route();
  });
  const fxIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); fxIO.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' }) : null;
  const fxObserve = () => $$('.fx:not(.in)').forEach(el => fxIO ? fxIO.observe(el) : el.classList.add('in'));
  function heroState() { document.body.classList.remove('on-hero'); }
  addEventListener('scroll', heroState, { passive: true });

  function card(it, i) {
    if (it.id === 'byo') return `<article class="item wide fx" data-id="byo"><button class="item-hit" type="button" data-act="build" aria-label="Build your own pizza"></button><div class="grow"><p class="k">Half-and-half welcome</p><h3>Build Your Own Pizza</h3><p class="meta">Your size, crust, sauce, cheese and 18 toppings.</p><div class="pr"><span class="price">from ${money(D.byo.base[0])}</span><button class="btn cream sm" type="button" data-act="build" aria-label="Start building your pizza">Start ${ic('right')}</button></div></div><div class="ph"><img src="${img('byo')}" alt="A pizza with pepperoni and sausage on one half, mushrooms, peppers and olives on the other" decoding="async" width="480" height="480"></div></article>`;
    return `<article class="item fx${it.small ? ' small' : ''}${out(it) ? ' sold' : ''}" style="--d:${(i % 3) * 60}ms" data-id="${it.id}">
      <button class="item-hit" type="button" data-act="item" data-id="${it.id}" aria-label="${esc(it.n)}: see sizes and options"></button>
      ${out(it) ? '<span class="badge so">Sold out today</span>' : it.tag ? `<span class="badge">${esc(it.tag)}</span>` : ''}
      ${heartBtn(it)}
      <div class="ph${it.flat ? ' flat' : ''}">${it.img ? `<img src="${img(it.img)}" alt="${esc(it.n)}" loading="lazy" fetchpriority="low" decoding="async" width="360" height="360">` : `<span class="mark" aria-hidden="true">${it.mark}</span>`}</div>
      <h3>${esc(it.n)}</h3><p class="meta${it.kind !== 'simple' ? ' tops' : ''}">${esc(it.kind !== 'simple' ? it.d : metaTxt(it))}</p>
      <div class="pr"><span class="price">${fromPrice(it)}</span>${addCtl(it)}</div></article>`;
  }
  // R7: favourites: a heart on each dish (the large, as it comes) and on anything in the bag (a custom pizza too); they sit above the menu
  const favOf = k => S.favs.find(f => f.sig === k);
  const heartBtn = it => { if (it.id === 'byo' || needs(it).length) return ''; const on = !!favOf(sig(quickLine(it))); return `<button class="heart${on ? ' on' : ''}" type="button" data-act="heart" data-id="${it.id}" aria-pressed="${on}" aria-label="${on ? 'Remove ' + esc(it.n) + ' from' : 'Save ' + esc(it.n) + ' to'} favorites">${ic('heart')}</button>`; };
  const favRow = () => S.favs.length ? `<div class="sec-h" style="padding-top:18px"><h2 style="font-size:24px">Your favorites</h2><small>One tap</small></div><div class="favs">${S.favs.map(favCard).join('')}</div>` : '';
  function toggleFav(l, name) {
    const k = sig(l), had = favOf(k), before = clone(S.favs);
    if (had) S.favs = S.favs.filter(f => f !== had);
    else S.favs.unshift({ id: uid(), sig: k, item: l.id, name: name || lineTitle(l), desc: lineDesc(l), lines: [{ ...clone(l), uid: undefined, qty: 1 }] });
    save(); paintFavs();
    toast({ img: lineImg(l), t: had ? 'Removed from favorites' : 'Saved to favorites', s: had ? '' : 'It’s at the top of the menu and in Orders.', acts: [['Undo', () => { S.favs = before; save(); paintFavs(); }]], top: !!BS });
  }
  function paintFavs() {
    $$('.item .heart[data-id]').forEach(b => { const it = ITEM[b.dataset.id]; if (it) b.outerHTML = heartBtn(it); });
    const row = $('#fav-row'); if (row) row.innerHTML = favRow();
    if (BS) paintBagSheet(); else if (sheet.hidden && (cur === 'bag' || cur === 'orders')) route(true);
  }
  // the add button of a card: + (44 px), or once the dish is in the bag, a stepper: − 2 +
  const quickLine = it => it.kind === 'simple' ? { kind: 'simple', id: it.id, cfg: simpleCfg(it), qty: 1 } : { kind: it.kind, id: it.id, cfg: pizzaCfg(it), qty: 1 };
  const quickQty = it => { if (it.id === 'byo' || needs(it).length) return 0; const k = sig(quickLine(it)); return S.cart.filter(l => !l.free && sig(l) === k).reduce((a, l) => a + l.qty, 0); };
  function addCtl(it) {
    const what = it.kind === 'simple' ? it.n : 'a large ' + it.n;
    if (out(it)) return '';
    const n = quickQty(it);
    if (!n) return `<button class="plus" type="button" data-act="quick" data-id="${it.id}" aria-label="Add ${esc(what)} to your bag">${ic('plus')}</button>`;
    return `<span class="qstep" role="group" aria-label="${esc(it.n)} in your bag"><button type="button" data-act="q-dec" data-id="${it.id}" aria-label="One less ${esc(it.n)}">${ic(n > 1 ? 'minus' : 'trash')}</button><b aria-live="polite">${n}</b><button type="button" data-act="quick" data-id="${it.id}" aria-label="One more ${esc(it.n)}">${ic('plus')}</button></span>`;
  }
  function paintCards() { $$('.item[data-id] .pr').forEach(pr => { const it = ITEM[pr.closest('.item').dataset.id]; if (!it || it.id === 'byo') return; const c = pr.querySelector('.plus, .qstep'), html = addCtl(it); if (!c) { if (html) pr.insertAdjacentHTML('beforeend', html); return; } if (c.outerHTML !== html) c.outerHTML = html; }); }
  function adCard(d, i) {
    return `<article class="adcard fx" style="--d:${(i % 4) * 60}ms" data-id="${d.id}"><button class="ad-hit" type="button" data-act="deal-open" data-id="${d.id}" aria-label="${esc(d.title)}: see the offer"></button><img src="${adSrc(d)}" alt="${esc(d.title)}. ${esc(d.line)}" width="360" height="450" ${i < 2 ? 'fetchpriority="high"' : 'loading="lazy" fetchpriority="low"'} decoding="async"><div class="ad-foot"><span class="ad-tag">${esc(d.tag)}</span><button class="chip add" type="button" data-act="deal" data-id="${d.id}">${dealAct(d)}</button></div></article>`;
  }
  function dealTicket(d, i, big) {
    const act = d.id === 'free' ? 'Switch' : 'Add deal';
    return `<div class="deal ${d.tone}${big ? '' : ' fx'}" style="--d:${i * 70}ms${big ? ';width:auto' : ''}"><span class="tag">${esc(d.id === 'bogo' ? 'Code ' + d.code : d.id === 'free' ? 'Delivery' : 'Online only · ' + d.small)}</span><span class="big">${esc(d.big)}${d.id !== 'double' ? ` <small>${esc(d.small)}</small>` : ''}</span><p>${esc(d.line)}</p>${d.img ? `<img src="${img(d.img)}" alt="" loading="lazy" fetchpriority="low" decoding="async">` : ''}<button class="chip add" type="button" data-act="deal" data-id="${d.id}">${act}</button>${d.parts ? `<button class="sr" type="button" data-act="deal-open" data-id="${d.id}">Customize ${esc(d.title)}</button>` : ''}</div>`;
  }
  // R5 on phones: the header keeps the store and ready time readable, so the points sit at the top of the menu
  const ptsStrip = () => { const p = S.profile.points; return `<button class="pts-strip" type="button" data-act="go" data-to="orders"><img class="rw-ic" src="/assets/img/app/rewards-coin.webp" alt="" width="34" height="34"><span class="grow"><b>${p} points</b> · ${p >= R.reward ? `${rwGift().replace(/^./, x => x.toUpperCase())} is ready to use` : `${R.reward - p} more for ${rwGift()}`}</span>${ic('right')}</button>`; };
  function ptsBar() {
    if (!S.profile) return '';
    const p = S.profile.points, k = Math.min(1, p / R.reward);
    return `<div class="pts"><img class="rw-ic" src="/assets/img/app/rewards-coin.webp" alt="" width="40" height="40"><div class="grow"><b>${p} / ${R.reward} points</b><div class="bar-p"><i data-w="${k * 100}%"></i></div></div><small>${p >= R.reward ? `${rwGift().replace(/^./, x => x.toUpperCase())}, ready in your bag` : `${R.reward - p} more = ${rwGift()}`}</small></div>`;
  }
  const fillBars = () => setTimeout(() => $$('.bar-p i[data-w]').forEach(i => { i.style.width = i.dataset.w; }), 60);
  // R1: a returning customer's last order, one tap back into the bag and on to checkout
  function reorderCard() {
    const o = S.orders.find(x => x.lines && x.lines.some(l => l.kind !== 'fixed')); if (!o || !S.store) return '';
    const lines = o.lines.filter(l => !l.free && l.kind !== 'fixed'), first = lines[0];
    const sz = first.kind === 'pizza' || first.kind === 'byo' ? (D.sizes[first.cfg.size] || {}).n || '' : '', nm = shortName(first), what = (sz && !nm.startsWith(sz) ? sz + ' ' : '') + nm + (lines.length > 1 ? ` + ${lines.length - 1} more` : '');
    const sub = lines.reduce((a, l) => a + unit(l) * l.qty, 0), st = STORE[S.store];
    return `<section class="reorder fx" aria-label="Your usual"><img src="${img(lineImg(first) || 'cheese')}" alt="" width="72" height="72"><div class="grow"><p class="k">Your usual</p><b>${esc(what)}</b><small>${S.mode === 'delivery' ? 'Delivery' : 'Pickup at ' + esc(st.n)} · ${money(sub)} before tax</small></div><button class="btn sm" type="button" data-act="reorder" data-id="${o.id}" data-go="checkout">Reorder</button></section>`;
  }
  // M10: meat free, spicy, gluten-free crust available; narrows the menu in place
  const SPICY = /\bhot\b|spicy|jalape|buffalo|habanero|tikka|nashville|cajun|chil(i|li)|banana pepper/i;
  const dietOf = it => { const txt = (it.n + ' ' + it.d + ' ' + (it.tops || []).join(' ') + ' ' + (it.groups || []).flatMap(g => g.ch.map(c => c.n)).join(' ')).toLowerCase(); return { meatfree: !MEAT.test(txt), spicy: SPICY.test(txt) || !!(it.tag && /spicy|hot/i.test(it.tag)), gf: it.kind === 'pizza' || it.kind === 'byo' }; };
  let DIET = '';
  const dietRow = () => `<div class="diet" role="group" aria-label="Show only"><span class="k">Show only</span>${[['meatfree', 'Meat free'], ['spicy', 'Spicy'], ['gf', 'Gluten-free crust']].map(([k, n]) => `<button type="button" class="chip" aria-pressed="${DIET === k}" data-act="diet" data-k="${k}">${n}</button>`).join('')}</div>`;
  function applyDiet() {
    $$('.diet .chip').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === DIET));
    $$('.msec').forEach(sec => { let shown = 0; $$('.item[data-id]', sec).forEach(el => { const it = ITEM[el.dataset.id], on = !DIET || (it && dietOf(it)[DIET]); el.hidden = !on; if (on) shown++; }); $$('.sub-h', sec).forEach(h => { const g = h.nextElementSibling; h.hidden = g && ![...g.children].some(c => !c.hidden); }); sec.hidden = !shown; });
    const n = $('.diet-n'); if (n) n.remove(); if (DIET) { const k = $$('.msec .item[data-id]').filter(e => !e.hidden).length; $('.diet').insertAdjacentHTML('beforeend', `<span class="diet-n" role="status">${k} dish${k === 1 ? '' : 'es'}</span>`); }
  }
  function usualHTML() {
    const o = S.orders[0]; if (!o) return '';
    const lines = o.lines.filter(l => !l.free), n = lines.reduce((a, l) => a + l.qty, 0);
    const title = shortName(lines[0]) + (lines.length > 1 ? ` + ${lines.length - 1} more` : '');
    const sub = lines.reduce((a, l) => a + unit(l) * l.qty, 0);
    const imgs = lines.map(lineImg).filter(Boolean);
    return `<div class="usual fx"><p class="k">Your usual · ${fmtDay(o.placed) === 'Today' ? 'ordered today' : 'last ordered ' + weekday(o.placed)}</p><h2 class="disp">${esc(title)}</h2><p>${n} item${n > 1 ? 's' : ''} · ${esc(lines.slice(1).map(shortName).join(', ') || 'same as last time')}</p>${imgs[0] ? `<img class="u1" src="${img(imgs[0])}" alt="">` : ''}${imgs[1] && imgs[1] !== imgs[0] ? `<img class="u2" src="${img(imgs[1])}" alt="">` : ''}<button class="btn cream" type="button" data-act="reorder" data-id="${o.id}" data-go="checkout">Reorder · ${money(sub)}</button><button class="link u-chg" type="button" data-act="reorder" data-id="${o.id}" data-go="bag">Reorder with changes</button></div>`;
  }
  const shortName = l => l.kind === 'deal' ? DEAL[l.id].title : (l.kind === 'pizza' || l.kind === 'byo') ? `${D.sizes[l.cfg.size].n} ${ITEM[l.id].id === 'byo' ? 'build-your-own' : ITEM[l.id].n}` : lineTitle(l);
  function vHome(arg) {
    view.innerHTML = '';
    const rest = document.createElement('div'); rest.className = 'home'; rest.id = 'home-rest';
    const greet = S.store && (S.orders.length || S.profile);
    const build = `<section class="msec byo-sec" id="c-build" data-cat="build" aria-label="Build your own pizza">${card(ITEM.byo, 0)}</section>`;
    const secs = D.cats.filter(c => c.k !== 'build').map(c => {
      const its = D.items.filter(i => D.mcat(i) === c.k); if (!its.length) return '';
      const subs = [...new Set(its.map(i => i.sec))];
      const body = subs.map(s => `${subs.length > 1 ? `<p class="sub-h">${esc(s)}</p>` : ''}<div class="grid">${its.filter(i => i.sec === s).map(card).join('')}</div>`).join('');
      return `<section class="msec" id="c-${c.k}" data-cat="${c.k}" aria-label="${esc(c.n)}"><div class="sec-h"><h2>${esc(c.n)}</h2></div><p class="sec-d">${esc(c.d)}</p>${its.some(i => i.cat === 'pizza') ? '<p class="sec-n">Tap + to add a 14 inch Large. Tap the pizza for other sizes.</p>' : ''}${body}</section>`;
    }).join('');
    rest.innerHTML = `${noticeHTML()}${S.profile ? ptsStrip() : ''}${reorderCard()}<div id="fav-row">${S.store ? favRow() : ''}</div>
      <div class="sec-h"><h2>Online deals</h2><a class="link" href="${P('deals')}">See all</a></div>
      <div class="strip ads">${D.deals.map(adCard).join('')}</div>
      ${build}
      ${dietRow()}
      <nav class="cats" id="cats" aria-label="Menu categories">${D.cats.map((c, i) => `<a class="cat${i ? '' : ' on'}" href="${P('menu/' + c.k)}" data-cat="${c.k}"><img src="${img(c.img)}" alt="" loading="lazy" fetchpriority="low" decoding="async">${esc(c.n)}</a>`).join('')}</nav>
      ${secs}
      <section class="brand fx" aria-label="More from Sanpeggio’s"><p class="k" style="margin-bottom:10px">Handmade is happiness</p>${ctCard(true)}<div class="brand-grid">
        <a class="bcard c2" href="/our-story"><img src="${img('superduper')}" alt="" loading="lazy" fetchpriority="low" decoding="async"><b>Our story</b><small>Since 2000, in Chelsea</small></a>
        <a class="bcard c3" href="/inside"><img src="${img('pepperoni')}" alt="" loading="lazy" fetchpriority="low" decoding="async"><b>Inside the kitchen</b><small>How every pie is made</small></a>
        <a class="bcard c4" href="/franchise"><img src="${img('cheese')}" alt="" loading="lazy" fetchpriority="low" decoding="async"><b>Franchise</b><small>Open a Sanpeggio’s</small></a></div></section>
      <footer class="foot"><nav aria-label="Footer"><a href="/locations">Locations</a><a href="/gift-cards">Gift cards</a><a href="/loyalty">Rewards</a><a href="/join-team">Careers</a><a href="/contact-us">Contact</a><a href="/menu">Full menu</a></nav><p>© 2026 Sanpeggio’s Pizza${LIVE ? '' : ' · Preview build: orders are not sent to a store and no card is charged.'}</p></footer>`;
    view.append(rest); fillBars(); if (DIET) applyDiet();
    // categories follow the scroll
    const chips = $$('#cats .cat, #rail .cat[data-cat]');
    spy = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; const k = e.target.dataset.cat;
      chips.forEach(c => c.classList.toggle('on', c.dataset.cat === k));
      const on = $(`#cats .cat[data-cat="${k}"]`), bar = $('#cats'); if (on && bar) bar.scrollTo({ left: on.offsetLeft - 16, behavior: reduce ? 'auto' : 'smooth' });
    }), { rootMargin: '-45% 0px -50% 0px' });
    $$('.msec').forEach(s => spy.observe(s));
    if (arg) requestAnimationFrame(() => { const s = $('#c-' + ({ pizza: 'favorites', pasta: 'pastas', sweets: 'desserts', drinks: 'beverages' }[arg] || arg)); s && s.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
    S.cart.forEach(l => markAdded(l.id, true));
  }
  function railOn(k) { $$('#rail .cat[data-cat]').forEach(a => a.classList.toggle('on', a.dataset.cat === k)); }
  function markAdded(id, quiet) {
    const el = $(`.item[data-id="${id}"]`); if (!el) return;
    el.classList.add('added'); const p = $('.plus', el); if (!p || p.classList.contains('go')) return;
    if (quiet) return;
    p.classList.add('done'); p.innerHTML = ic('check'); setTimeout(() => { p.classList.remove('done'); p.innerHTML = ic('plus'); }, 1400);
  }
  function favCard(f) {
    const tot = f.lines.reduce((a, l) => a + unit(l) * l.qty, 0);
    return `<div class="card fav"><img src="${lsrc(f.lines[0])}" alt=""><b>${esc(f.name)}</b><small>${esc(f.desc || f.lines.map(shortName).join(', '))}</small><div class="row"><span class="price">${money(tot)}</span><button class="plus" type="button" data-act="fav" data-id="${f.id}" aria-label="Add ${esc(f.name)} to your bag">${ic('plus')}</button></div></div>`;
  }

  function vDeals() {
    view.innerHTML = `<div class="vw"><div class="page-h"><h1 class="disp">Deals</h1></div><p class="lede">This week’s offers from Sanpeggio’s. Tap one and it builds itself in your bag.</p>
      ${S.profile ? `<div class="pad">${ptsBar()}</div>` : `<div class="pad"><button class="reward-row" type="button" data-act="account"><img class="rw-ic" src="/assets/img/app/rewards-coin.webp" alt="" width="40" height="40"><span class="grow">Earn a point for every dollar. ${R.reward} points = ${rwGift()}. <u>Join free</u></span></button></div>`}
      <div class="adgrid" style="margin-top:14px">${D.deals.map(adCard).join('')}</div>
      <div class="pad stack" style="margin-top:14px">
        <a class="card row" href="/offers" style="padding:14px"><img src="${img('superduper')}" alt="" style="width:58px;rotate:30deg"><span class="grow"><b style="font: 700 15px/1.15 var(--sans);display:block">Spin for a deal</b><small style="display:block;font: 500 12.5px/1.3 var(--sans);color:var(--mute)">Spin the pizza on our offers page for this week’s codes</small></span><span class="chip on">${ic('spin')}Spin</span></a>
        <p class="note">${ic('tag')}<span>One code per order, as on sanpeggiopizza.com: BOGOPIZZA, BOGOWINGS, BOGOPASTA, FREEDEL50 and FREEBRDSTKS. Your bag uses the one that saves you the most by itself, or type one in.</span></p></div></div>`;
    fillBars();
  }

  // C2: what is one step away, only when it would beat the deal already on: free delivery, a second dish at half price
  function bagHints(t) {
    const out = [], dk = Object.keys(D.codes).find(k => D.codes[k].kind === 'delivery' && D.codes[k].auto !== false);
    if (S.mode === 'delivery' && dk && R.fee > t.save && t.code !== dk) { const over = D.codes[dk].over ?? R.freeOver; if (t.sub < over) out.push(`<div class="free hint"><span class="hint-t">${ic('moto')}<span>Add <b>${money(over - t.sub)}</b> more for free delivery</span></span><div class="bar-p"><i data-w="${Math.min(100, t.sub / over * 100).toFixed(1)}%"></i></div></div>`); }
    for (const k of Object.keys(D.codes)) {
      const r = D.codes[k]; if (r.kind !== 'bogo' || r.auto === false || t.code === k) continue;
      const ls = S.cart.filter(l => r.test(l)), n = ls.reduce((a, l) => a + l.qty, 0); if (n % 2 !== 1) continue;
      const gain = Math.min(...ls.map(l => unit(l))) * (r.off ?? .5); if (gain <= t.save) continue;
      out.push(`<button class="reward-row hint" type="button" data-act="bogo-more" data-uid="${ls[ls.length - 1].uid}">${ic('tag')}<span class="grow">Add ${esc(r.need)} and get it ${Math.round((r.off ?? .5) * 100)}% off</span><span class="link">Add another</span></button>`);
    }
    return out.slice(0, 2).join('\n');
  }
  // C8: a bag from an earlier day says so
  const bagDay = () => { if (!bagOld) return ''; const a = wall(Date.now()), b = wall(bagOld), n = Math.round((Date.UTC(a.y, a.mo, a.d) - Date.UTC(b.y, b.mo, b.d)) / 864e5); return n < 1 ? '' : n === 1 ? 'yesterday' : new Date(bagOld).toLocaleDateString('en-US', { weekday: 'long', timeZone: TZ }); };
  function oldNote() {
    const day = bagDay(); if (!day && !dropN) return '';
    return `<p class="note bag-old">${ic('clock')}<span>${day ? `Your bag from ${day} is still here. We checked it against today’s menu and prices.` : ''}${dropN ? `${day ? ' ' : ''}We took out ${dropN} dish${dropN > 1 ? 'es' : ''} that ${dropN > 1 ? 'are' : 'is'} no longer on the menu.` : ''}</span></p>`;
  }
  // E3: something sold out today: a close swap in one tap, or take it out
  const subFor = it => { const p0 = unit(quickLine(it)); return D.items.filter(x => x.id !== it.id && x.id !== 'byo' && !x.off && !out(x) && !needs(x).length && (x.sec === it.sec || D.mcat(x) === D.mcat(it))).sort((a, b) => (a.sec === it.sec ? 0 : 1) - (b.sec === it.sec ? 0 : 1) || Math.abs(unit(quickLine(a)) - p0) - Math.abs(unit(quickLine(b)) - p0))[0] || null; };
  function soldRows() {
    const st = STORE[S.store]; if (!st) return '';
    return soldLines().map(l => { const it = ITEM[l.id], sub = subFor(it); return `<div class="sold-row" role="alert">${ic('clock')}<span class="grow"><b>${esc(it.n)} is sold out today at ${esc(st.n)}</b><small>${sub ? `Swap it for ${esc(sub.n)}, ${money(unit({ ...quickLine(sub), cfg: swapCfg(l, sub) }))}, or take it out.` : 'Please take it out to check out.'}</small><span class="sold-acts">${sub ? `<button class="btn sm" type="button" data-act="swap" data-uid="${l.uid}" data-id="${sub.id}">Swap</button>` : ''}<button class="btn sm line" type="button" data-act="remove" data-uid="${l.uid}">Take it out</button></span></span></div>`; }).join('');
  }
  const swapCfg = (l, it) => { const q = quickLine(it); if ((l.kind === 'pizza' || l.kind === 'byo') && (it.kind === 'pizza' || it.kind === 'byo') && l.cfg && D.sizes[l.cfg.size]) return { ...q.cfg, size: l.cfg.size }; return q.cfg; };
  // E7: after a store switch the bag is checked against the new store, and says what it found
  // RECHECK (declared with the bag state at the top): the store the bag was moved from
  function recheckNote(t) {
    if (!RECHECK || RECHECK.to !== S.store || !S.cart.length) return '';
    const st = STORE[S.store], sold = soldLines(), n = t.count;
    const row = (ok, txt) => `<li class="${ok ? 'ok' : 'no'}">${ic(ok ? 'check' : 'x')}<span>${txt}</span></li>`;
    return `<div class="recheck" role="status"><p class="k">Checked for ${esc(st.n)}</p><ul>${row(!sold.length, sold.length ? `${sold.length} of ${n} item${n > 1 ? 's' : ''} sold out here today` : `All ${n} item${n > 1 ? 's are' : ' is'} available`)}${row(true, 'Same prices as ' + esc(RECHECK.fromN))}${row(true, t.code ? `${esc(t.code)} applies: you save ${money(t.save)}` : 'No deal changes')}${row(true, `${S.mode === 'delivery' ? 'Arrives' : 'Ready'} ${asapOK() && !(S.when && S.when > Date.now()) ? 'about' : 'at'} ${fmtT(readyAt())}`)}</ul></div>`;
  }
  const comboOff = () => { try { return !!sessionStorage.getItem('sp:no-combo'); } catch (e) { return false; } };
  function bagBody(pane, sh) {
    const t = totals();
    if (!S.cart.length) return pane ? `<div class="empty" style="padding:20px 0"><img src="${img('cheese')}" alt="" style="width:120px"><p>Your bag is empty. Tap + on anything to add it.</p></div>${S.store && cur !== 'order' && !sh ? promise() : ''}`
      : `<div class="empty"><img src="${img('cheese')}" alt=""><h2>Your bag is empty</h2><p>Tap + on any pizza and it lands here, with the total always on screen.</p><a class="btn" href="${P('menu')}">Browse the menu ${ic('right')}</a></div>`;
    const sugg = comboOff() ? [] : [...new Set([...combosFor(S.cart.map(l => l.id), 3), ...D.addons.filter(id => !S.cart.some(l => l.id === id))])].slice(0, 3);   // C7: three at most, and they can be waved away
    const canRedeem = S.profile && S.profile.points >= R.reward && !S.cart.some(l => l.free) && !t.rw;
    return `${promise()}${oldNote()}${recheckNote(t)}
      <div class="lines">${S.cart.map(l => `<div class="line" data-uid="${l.uid}">${lineMark(l) ? `<span class="mark">${lineMark(l)}</span>` : `<img src="${lsrc(l)}" alt="">`}<div class="grow"><b>${esc(lineTitle(l))}</b><span class="ds">${esc(lineDesc(l))}</span><span class="acts">${l.free ? '' : `<button class="link" type="button" data-act="edit" data-uid="${l.uid}">Edit</button>`}<button class="link" type="button" data-act="remove" data-uid="${l.uid}" style="color:var(--mute)">Remove</button>${l.free || l.kind === 'fixed' || l.kind === 'deal' ? '' : `<button class="link l-fav${favOf(sig({ ...l, qty: 1, uid: undefined })) ? ' on' : ''}" type="button" data-act="fav-line" data-uid="${l.uid}" aria-label="Save ${esc(lineTitle(l))} to favorites">${ic('heart')}${favOf(sig({ ...l, qty: 1, uid: undefined })) ? 'Saved' : 'Save'}</button>`}</span></div><div class="r"><span class="price money" style="font-size:19px">${l.free ? 'Free' : money(unit(l) * l.qty)}</span>${l.free ? '' : `<span class="mini-q"><button type="button" data-act="qty" data-uid="${l.uid}" data-d="-1" aria-label="One less ${esc(lineTitle(l))}">${ic(l.qty > 1 ? 'minus' : 'trash')}</button><b>${l.qty}</b><button type="button" data-act="qty" data-uid="${l.uid}" data-d="1" aria-label="One more ${esc(lineTitle(l))}">${ic('plus')}</button></span>`}</div></div>`).join('')}</div>
      ${soldRows()}
      ${bagHints(t)}
      ${canRedeem ? `<button class="reward-row" type="button" data-act="redeem"><img class="rw-ic" src="/assets/img/app/rewards-coin.webp" alt="" width="40" height="40"><span class="grow">Use ${R.reward} points: ${rwGift()}</span><span class="link">Add</span></button>` : ''}
      ${sugg.length ? `<div class="k-row"><p class="k">Make it a combo · tap + to add</p><button class="link" type="button" data-act="combo-no">No thanks</button></div><div class="addons">${sugg.map(id => { const it = ITEM[id]; return `<div class="addon"><img src="${img(it.img)}" alt="" loading="lazy" fetchpriority="low" decoding="async"><b>${esc(it.n)}</b><small>${fromPrice(it).replace('from ', '')}</small><button class="plus" type="button" data-act="quick" data-id="${id}" aria-label="Add ${esc(it.n)}">${ic('plus')}</button></div>`; }).join('')}</div>` : ''}
      <div class="code"><input id="code" placeholder="Deal or promo code" aria-label="Deal or promo code" value="${esc(S.code)}" autocapitalize="characters"><button class="btn dark sm" type="button" data-act="code">${S.code ? 'Change' : 'Apply'}</button></div>
      ${S.code && t.typed && !t.typed.ok ? `<p class="code-bad">${esc(S.code)} ${esc(t.typed.msg)}.${t.code ? ` We used ${esc(t.code)} instead: you save ${money(t.save)}.` : ''}</p>` : ''}
      ${t.code ? `<div class="deal-on" role="status">${ic('check')}<span class="grow"><b>${esc(t.code)} applied, you save ${money(t.save)}</b><small>${esc(t.dn)}${t.auto ? '. We added it for you.' : ''}</small></span></div>${t.runner ? `<p class="code-why">${esc(t.code)} saves more than ${esc(t.runner.k)} (${money(t.runner.save)}), so we used ${esc(t.code)}. Codes can’t be combined.</p>` : ''}` : ''}
      <div>${sumRows(t, { tipLater: S.mode === 'delivery' })}</div>
      ${pane && !sh ? `<button class="btn" type="button" data-act="checkout">Checkout · ${money(t.total)}</button>` : ''}`;
  }
  // C5: on phones the bag opens over the menu with Checkout pinned at the bottom (bag, then checkout: two taps)
  function openBag() {
    if (isWide() || ['bag', 'checkout', 'order'].includes(cur)) { go('bag'); return; }
    if (!sheet.hidden) closeSheet();
    BS = true;
    openSheet(`${head('Your bag')}<div class="sh-body"><div class="stack" id="bag-sh"></div></div><div class="sh-foot" id="bag-sf"></div>`, { cls: 'bagsh', label: 'Your bag', onClose: () => { BS = null; } });
    paintBagSheet();
  }
  function paintBagSheet() {
    const b = $('#bag-sh'), f = $('#bag-sf'); if (!BS || !b || !f) return;
    const t = totals(), box = b.parentNode, y = box.scrollTop, h = $('.sh-head h2', sheet);
    if (h) h.innerHTML = `Your bag${t.count ? ` <small class="bs-n">${t.count} item${t.count > 1 ? 's' : ''}</small>` : ''}`;
    b.innerHTML = bagBody(true, true); box.scrollTop = y;
    f.innerHTML = S.cart.length ? `<button class="btn" type="button" data-act="checkout">Checkout · ${money(t.total)} ${ic('right')}</button>` : `<button class="btn line" type="button" data-act="close">Keep browsing</button>`;
    fillBars();
  }
  function promise() {
    const st = STORE[S.store]; if (!st) return `<button class="promise" type="button" data-act="store" style="background:var(--ink)"><span class="clk">${ic('store')}</span><span class="grow"><b>Choose pickup or delivery</b><small>So prices and ready times match your store</small></span><span class="ch">CHOOSE</span></button>`;
    const r = readyAt(), sch = (S.when && S.when > Date.now()) || !asapOK(), nx = liveOrders().length;
    return `<button class="promise" type="button" data-act="store"><span class="clk">${fmtT(r).replace(/ ?[AP]M/, '')}<small>${fmtT(r).slice(-2)}</small></span><span class="grow"><b>${S.mode === 'delivery' ? (nx ? 'Next order arrives' : 'Arrives') : nx ? 'Next order ready' : 'Ready for pickup'} ${sch ? fmtDay(r).toLowerCase() === 'today' ? 'at ' + fmtT(r) : fmtDay(r) + ' ' + fmtT(r) : 'about ' + fmtT(r)}</b><small>${!asapOK() && !(S.when && S.when > Date.now()) ? `Opens ${esc(opensLbl())} · ` : busyNow() && !(S.when && S.when > Date.now()) ? 'Busy right now · ' : ''}${S.mode === 'delivery' ? `To ${esc(S.addr)} · from ${esc(st.n)}` : `${esc(st.n)} · ${esc(st.a)}`} · we’ll text you</small></span><span class="ch">CHANGE</span></button>`;
  }
  function vBag() {
    const t = totals();
    view.innerHTML = `<div class="vw"><div class="page-h"><a class="hbtn" href="${P('menu')}" aria-label="Back to the menu">${ic('left')}</a><h1 class="disp">Your bag</h1>${t.count ? `<span class="k">${t.count} item${t.count > 1 ? 's' : ''}</span>` : ''}</div>
      <div class="pad stack" id="bag-b">${bagBody(false)}</div>
      ${S.cart.length ? `<div class="foot-bar"><button class="btn" type="button" data-act="checkout">Checkout · ${money(t.total)} ${ic('right')}</button></div>` : ''}</div>`;
    fillBars();
  }

  // ------------------------------------------------------------------ checkout
  const digits = s => String(s || '').replace(/\D/g, '');
  const fmtPhone = s => { const d = digits(s).replace(/^1(?=\d{10}$)/, ''); return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : s; };
  const luhn = n => { let s = 0, alt = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return s % 10 === 0; };
  let CO = { pay: 'card' };
  // K1: only the wallet this device has: Apple Pay on iPhone, iPad and Safari on a Mac; Google Pay on Android and Chrome
  const WALLETS = (() => { try { const ua = navigator.userAgent; if ('ApplePaySession' in window || /iPhone|iPad|iPod/.test(ua)) return ['Apple Pay']; return window.PaymentRequest && /Chrome|Chromium|Android|Edg\//.test(ua) ? ['Google Pay'] : []; } catch (e) { return []; } })();
  // K10: pay at the counter only where the store allows it, and only up to the store's limit
  const payAtOK = (t = totals()) => { const st = STORE[S.store]; return !!st && S.mode === 'pickup' && !st.cardOnly && !(st.payMax > 0 && t.total > st.payMax); };
  const cardOn = () => CO.pay === 'card' || !payAtOK();
  // K6: delivery tips 15 / 18 / 20 % or another amount; pickup tips folded away; nothing chosen until the customer chooses
  function tipBlock(t) {
    const del = S.mode === 'delivery', base = r2(t.sub - t.disc - t.rw), c = S.tip || null, other = !!c && c.amt != null;
    const chips = [15, 18, 20].map(p => { const on = !!c && c.p === p; return `<button type="button" class="tip-c${on ? ' on' : ''}" data-act="tip" data-p="${p}" aria-pressed="${on}"><b>${p}%</b><small>${money(r2(base * p / 100))}</small></button>`; }).join('')
      + `<button type="button" class="tip-c${other ? ' on' : ''}" data-act="tip" data-p="other" aria-pressed="${other}"><b>Other</b><small>${other && c.amt ? money(c.amt) : 'Amount'}</small></button>`;
    const inner = `<div class="tips" role="group" aria-label="Tip">${chips}</div>${other ? `<label class="field tip-amt"><span>Tip amount, $</span><input name="tipamt" inputmode="decimal" autocomplete="off" enterkeyhint="done" value="${c.amt ? c.amt : ''}" placeholder="5.00"></label>` : ''}${c ? `<button class="link tip-no" type="button" data-act="tip" data-p="none">No tip</button>` : ''}`;
    return del ? `<div class="tip-box" id="co-tip"><p class="k">Tip your driver <em>optional</em></p>${inner}</div>`
      : `<details class="tip-box" id="co-tip"${c ? ' open' : ''}><summary><span class="k">Add a tip for the kitchen</span><em>optional</em>${ic('down')}</summary>${inner}</details>`;
  }
  // K7: a note for the kitchen; for delivery, how to hand it over
  function noteBlock() {
    const del = S.mode === 'delivery', d = S.drop || 'hand';
    const field = `<label class="field"><span>${del ? 'Gate code, apartment, where to leave it' : 'Anything the kitchen should know'}</span><textarea name="note" rows="2" maxlength="140" placeholder="Optional">${esc(S.note || '')}</textarea></label>`;
    return del ? `<div class="tip-box" id="co-note"><p class="k">Drop-off</p><div class="tips two" role="radiogroup" aria-label="Drop-off">${[['hand', 'Hand it to me'], ['door', 'Leave it at the door']].map(([k, n]) => `<button type="button" class="tip-c${d === k ? ' on' : ''}" role="radio" aria-checked="${d === k}" data-act="drop" data-d="${k}"><b>${n}</b></button>`).join('')}</div>${field}</div>`
      : `<details class="tip-box" id="co-note"${S.note ? ' open' : ''}><summary><span class="k">Notes for the kitchen</span><em>optional</em>${ic('down')}</summary>${field}</details>`;
  }
  function rwRow(t) {
    const p = S.profile.points, earn = Math.floor(t.sub - t.disc), coin = '<img class="rw-ic" src="/assets/img/app/rewards-coin.webp" alt="" width="40" height="40">';
    if (p >= R.reward && R.rewardOff > 0) return `<button class="reward-row rw-tog" type="button" role="switch" aria-checked="${!!S.redeem}" data-act="redeem-tog">${coin}<span class="grow"><b>Use ${R.reward} of your ${p} points</b><small>${rwGift()} · this order still earns ${earn}</small></span><span class="sw" aria-hidden="true"><i></i></span></button>`;
    return `<p class="reward-row">${coin}<span class="grow">You have <b>${p} points</b>. This order earns <b>${earn}</b>${p < R.reward && p + earn >= R.reward ? `, enough for ${rwGift()} next time` : ''}.</span></p>`;
  }
  function vCheckout() {
    if (!S.cart.length) { go('bag'); return; }
    const t = totals(), g = S.profile || S.guest || {}, st = STORE[S.store], payOK = payAtOK(t);
    track('checkout_started');
    if (!payOK) CO.pay = 'card';
    const over = st && S.mode === 'pickup' && !st.cardOnly && st.payMax > 0 && t.total > st.payMax;
    view.innerHTML = `<div class="vw"><div class="page-h"><a class="hbtn" href="${P('bag')}" aria-label="Back to the bag">${ic('left')}</a><h1 class="disp">Checkout</h1><span class="k ok">1 page</span></div>
      <form class="pad stack" id="co" novalidate>
        ${promise()}
        ${WALLETS.length ? `<p class="k" style="margin-top:6px">Fastest: one tap</p>${WALLETS.includes('Apple Pay') ? `<button class="apay" type="button" data-act="wallet" data-w="Apple Pay" aria-label="Pay with Apple Pay"><svg width="18" height="22" viewBox="0 0 17 21" fill="#fff" aria-hidden="true"><path d="M14.1 11.1c0-2.5 2-3.7 2.1-3.8-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9C3.8 5.4 2.2 6.4 1.3 8c-1.9 3.2-.5 8 1.3 10.6.9 1.3 2 2.7 3.3 2.7 1.3-.1 1.8-.9 3.4-.9s2 .9 3.4.8c1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-2.9 1.4-3-.1 0-2.7-1-2.8-4.1zM11.6 3.6c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z"/></svg>Pay</button>` : ''}${WALLETS.includes('Google Pay') ? `<button class="gpay" type="button" data-act="wallet" data-w="Google Pay" aria-label="Pay with Google Pay"><svg width="22" height="22" viewBox="0 0 48 48" aria-hidden="true"><path fill="#4285F4" d="M45 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2.1 5-4.4 6.6v5.5h7.1c4.2-3.9 6.5-9.6 6.5-16.1z"/><path fill="#34A853" d="M24 46c5.9 0 10.9-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.6-3.9-12.3-9.1H4.4v5.7C8 41.1 15.4 46 24 46z"/><path fill="#FBBC05" d="M11.7 28.1c-.4-1.3-.7-2.7-.7-4.1s.3-2.8.7-4.1v-5.7H4.4C2.9 17.1 2 20.5 2 24s.9 6.9 2.4 9.8l7.3-5.7z"/><path fill="#EA4335" d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.4 2 8 6.9 4.4 14.2l7.3 5.7c1.7-5.2 6.6-9.1 12.3-9.1z"/></svg>Pay</button>` : ''}<p class="or">or pay as a guest</p>` : `<p class="k" style="margin-top:6px">Pay as a guest · no account needed</p>`}
        <div class="decline" id="co-decline" role="alert" hidden></div>
        <label class="field" id="f-name"><span>Name for the order</span><input name="name" autocomplete="name" autocapitalize="words" enterkeyhint="next" value="${esc(g.name || '')}" required></label>
        <label class="field" id="f-phone"><span>Mobile · for the “ready” text</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="next" value="${esc(g.phone || '')}" placeholder="(205) 555-0142" required></label>
        ${S.mode === 'delivery' ? `<div class="field" id="f-addr"><span>Deliver to</span><button type="button" class="addr-row" data-act="store">${esc(S.addr || 'Add your address')}<b class="link">Change</b></button></div>` : ''}
        ${noteBlock()}
        ${payOK ? `<div class="seg" role="radiogroup" aria-label="How to pay" style="--at:${cardOn() ? 0 : 1}"><button type="button" role="radio" aria-checked="${cardOn()}" data-act="co-pay" data-p="card">${ic('card')}Card</button><button type="button" role="radio" aria-checked="${!cardOn()}" data-act="co-pay" data-p="store">${ic('store')}Pay at pickup</button></div>` : `<p class="k" style="margin-top:4px">Pay by card</p>`}
        ${over ? `<p class="note">${ic('store')}<span>Pay at pickup is for orders up to ${money(st.payMax)} at ${esc(st.n)}. Please pay by card for this one.</span></p>` : ''}
        ${cardOn() ? `<label class="field" id="f-card"><span>Card number</span><input name="card" inputmode="numeric" autocomplete="cc-number" enterkeyhint="next" placeholder="1234 1234 1234 1234"></label>
        <div class="two"><label class="field" id="f-exp"><span>Expiry</span><input name="exp" inputmode="numeric" autocomplete="cc-exp" enterkeyhint="next" placeholder="MM/YY"></label><label class="field" id="f-cvc"><span>CVC</span><input name="cvc" inputmode="numeric" autocomplete="cc-csc" enterkeyhint="done" placeholder="123"></label></div>
        ${LIVE ? '' : `<p class="note">${ic('card')}<span>Preview: nothing is charged and card details are never saved. Use 4242 4242 4242 4242 to try it, or 4000 0000 0000 0002 to see a declined card.</span></p>`}` : `<p class="note">${ic('store')}<span>Pay at the counter when you pick it up at ${esc(st.n)}.</span></p>`}
        ${tipBlock(t)}
        ${S.profile ? rwRow(t) : `<button class="reward-row" type="button" data-act="account"><img class="rw-ic" src="/assets/img/app/rewards-coin.webp" alt="" width="40" height="40"><span class="grow">Earn <b>${Math.floor(t.sub - t.disc)} points</b> on this order. <u>Sign in or join</u> (optional)</span></button>`}
        <div id="co-sum">${sumRows(t)}</div>
      </form>
      <div class="foot-bar"><button class="btn" type="button" data-act="place" id="co-place">Place order · ${money(t.total)}</button><p style="text-align:center;font: 500 11.5px/1.3 var(--sans);color:var(--mute);margin-top:9px">No account needed${LIVE ? '' : ' · Preview build: no order is sent to the store'}</p></div></div>`;
    const f = $('#co');
    f.addEventListener('input', e => {
      const fl = e.target.closest('.field'); if (fl) { fl.classList.remove('bad'); const er = $('.err', fl); er && er.remove(); }
      if (e.target.name === 'exp') { let v = digits(e.target.value).slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2); e.target.value = v; }
      if (e.target.name === 'card') { e.target.value = digits(e.target.value).slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 '); const d = $('#co-decline'); if (d) d.hidden = true; }
      if (e.target.name === 'tipamt') { S.tip = { amt: Math.min(500, Math.max(0, r2(parseFloat(e.target.value.replace(/[^\d.]/g, '')) || 0))) }; persist(); coSum(); }
      if (e.target.name === 'note') { S.note = e.target.value.slice(0, 140); persist(); }
    });
    // K3: a field says what is wrong as soon as you leave it, not only when you press Place order
    f.addEventListener('focusout', e => { const n = e.target.name; if (!CHECK[n] || !e.target.value.trim()) return; markField(n, CHECK[n](e.target.value.trim())); });
    afterSplash(() => { if (cur === 'checkout') offerCombo(); }, reduce ? 60 : 520);
    timers.push(setInterval(() => { const pr = $('#co .promise'); if (!pr) return; const tmp = document.createElement('div'); tmp.innerHTML = promise(); const nb = tmp.firstElementChild; if (nb && pr.textContent !== nb.textContent) { nb.classList.add('updated'); nb.setAttribute('aria-live', 'polite'); pr.replaceWith(nb); } }, 15000));
  }
  // the bill and the Place order button follow the tip without redrawing the form
  function coSum() { const t = totals(), sm = $('#co-sum'), b = $('#co-place'); if (sm) sm.innerHTML = sumRows(t); if (b && !b.disabled) b.textContent = `Place order · ${money(t.total)}`; const o = $('#co-tip .tip-c[data-p="other"] small'); if (o && S.tip && S.tip.amt != null) o.textContent = S.tip.amt ? money(S.tip.amt) : 'Amount'; renderPane(); }
  function coTip(focus) { const box = $('#co-tip'); if (box) box.outerHTML = tipBlock(totals()); coSum(); if (focus) { const i = $('#co input[name="tipamt"]'); i && i.focus(); } }
  const CHECK = {
    name: v => v.length < 2 ? 'Add a name so the store knows whose order it is.' : '',
    phone: v => { const d = digits(v); return d.length === 10 || (d.length === 11 && d[0] === '1') ? '' : 'Enter a 10-digit US mobile number.'; },
    card: v => { const c = digits(v); return c.length < 13 || !luhn(c) ? 'That card number doesn’t look right. Check the digits.' : ''; },
    exp: v => { const m = v.match(/^(\d{2})\/(\d{2})$/), now = new Date(); return !m || +m[1] < 1 || +m[1] > 12 || new Date(2000 + +m[2], +m[1]) <= now ? 'Use MM/YY, and a date in the future.' : ''; },
    cvc: v => /^\d{3,4}$/.test(v) ? '' : 'The 3 or 4 digits on the back of the card.',
  };
  const FIELD = { name: 'f-name', phone: 'f-phone', card: 'f-card', exp: 'f-exp', cvc: 'f-cvc' };
  function markField(n, msg) { const fl = $('#' + FIELD[n]); if (!fl) return; fl.classList.toggle('bad', !!msg); fl.classList.toggle('ok', !msg); const e = $('.err', fl); e && e.remove(); if (msg) fl.insertAdjacentHTML('beforeend', `<span class="err">${msg}</span>`); const i = $('input', fl); if (i) i.setAttribute('aria-invalid', !!msg); }
  function validate(wallet) {
    const f = $('#co'), v = n => (f.elements[n] ? f.elements[n].value.trim() : ''), bad = [];
    $$('.field.bad', f).forEach(x => { x.classList.remove('bad'); const e = $('.err', x); e && e.remove(); });
    const err = (id, m) => { const fl = $('#' + id); if (!fl) return; fl.classList.add('bad'); fl.insertAdjacentHTML('beforeend', `<span class="err">${m}</span>`); bad.push(fl); };
    if (!wallet) {
      ['name', 'phone'].forEach(n => { const m = CHECK[n](v(n)); if (m) err(FIELD[n], m); });
      if (S.mode === 'delivery' && !S.addr) err('f-addr', 'Add the address for delivery.');
      if (cardOn()) ['card', 'exp', 'cvc'].forEach(n => { const m = CHECK[n](v(n)); if (m) err(FIELD[n], m); });
    }
    if (bad.length) { bad[0].scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); const i = $('input, button', bad[0]); i && i.focus({ preventScroll: true }); return null; }
    return { name: v('name') || (S.profile && S.profile.name) || 'Guest', phone: fmtPhone(v('phone') || (S.profile && S.profile.phone) || ''), addr: S.addr };
  }
  // "Is this your order?": the order once more, exactly as the store will get it, before anything is sent or charged
  const HOLD = 10000;   // after that, a few seconds to cancel before the ticket reaches the kitchen
  let REV = null;
  function review(wallet) {
    if (!S.store) return needStore(() => go('checkout'));
    if (blocked()) return;
    const who = validate(wallet); if (!who) return;
    const t = totals(), st = STORE[S.store], del = S.mode === 'delivery', r = readyAt(), sch = (S.when && S.when > Date.now()) || !asapOK();
    const f = $('#co'), card = f && f.elements.card ? digits(f.elements.card.value).slice(-4) : '';
    const pay = wallet || (!cardOn() ? 'Pay at the counter' : card ? 'Card ending ' + card : 'Card');
    const addr = del ? (who.addr || S.addr) : `${st.a}, ${st.c.split(',')[0]}`;
    const row = (i, b, sm) => `<div class="rv-row">${ic(i)}<span class="grow"><b>${b}</b>${sm ? `<small>${sm}</small>` : ''}</span></div>`;
    REV = { wallet, who };
    openSheet(`${head('Is this your order?', 'Check it before we send it')}<div class="sh-body rv">
      <div class="rv-box">
        ${row(del ? 'moto' : 'store', del ? 'Delivery to ' + esc(addr) : 'Pickup at Sanpeggio’s ' + esc(st.n), del ? 'From Sanpeggio’s ' + esc(st.n) : esc(addr))}
        ${row('clock', `${del ? 'Arrives' : 'Ready'} ${sch ? (fmtDay(r).toLowerCase() === 'today' ? 'today at ' : fmtDay(r) + ' at ') : 'about '}${fmtT(r)}`, sch ? 'Scheduled' : 'As soon as possible')}
        ${row('user', esc(who.name), who.phone ? esc(who.phone) + ' · we’ll text you when it’s ' + (del ? 'on its way' : 'ready') : '')}
        ${del ? row('edit', S.drop === 'door' ? 'Leave it at the door' : 'Hand it to me', S.note ? esc(S.note) : '') : S.note ? row('edit', 'Note for the kitchen', esc(S.note)) : ''}
        ${row('card', esc(pay), LIVE ? '' : 'Preview: nothing is charged')}
      </div>
      <p class="k" style="margin-top:16px">Your order · ${t.count} item${t.count > 1 ? 's' : ''}</p>
      <div class="rv-lines">${S.cart.map(l => `<div class="rv-line"><b class="q">${l.qty}×</b><span class="grow"><b>${esc(lineTitle(l))}</b><small>${esc(lineDesc(l))}</small></span><span class="money">${l.free ? 'Free' : money(unit(l) * l.qty)}</span></div>`).join('')}</div>
      <div class="rv-sum">${sumRows(t)}</div>
      <p class="note" style="margin-top:12px">${ic('check')}<span>After you place it you have ${HOLD / 1000} seconds to cancel, before it reaches the kitchen.</span></p>
    </div><div class="sh-foot"><button class="btn line rv-edit" type="button" data-act="close">Edit</button><button class="btn" type="button" data-act="confirm"><span>${wallet ? `<span class="rv-yes">Pay with </span>${esc(wallet)}` : '<span class="rv-yes">Yes, </span>place order'} · ${money(t.total)}</span></button></div>`, { label: 'Check your order', onClose: () => {} });
  }
  let PLACING = false;
  const DECLINE = { '4000000000000002': 'Your card was declined.', '4000000000009995': 'Your bank says there isn’t enough on this card.', '4000000000000069': 'This card has expired.' };
  function place(wallet, who) {
    if (PLACING) return;
    if (!S.store) return needStore(() => go('checkout'));
    if (blocked()) return;
    who = who || validate(wallet); if (!who) return;
    if (S.mode === 'delivery' && who.addr) S.addr = who.addr;
    // E6: no connection: nothing is sent, the order stays, and it says so
    if (!navigator.onLine) { track('order_failed', { reason: 'offline' }); closeSheet(); netBar(); coAlert('x', 'No connection, so nothing was sent or charged.', 'Your order and details are still here. Try again when you have a signal.', '<button class="btn sm" type="button" data-act="place">Try again</button>'); return; }
    if (!S.when && !asapOK()) S.when = nextSlot() || null;   // E1: closed now = the first slot after opening
    PLACING = true; track('payment_attempted', { method: wallet || (cardOn() ? 'card' : 'pay_at_pickup') });
    const st = STORE[S.store], f = $('#co'), card = !wallet && cardOn() && f && f.elements.card ? digits(f.elements.card.value) : '';
    // K5: one tap only: the buttons lock and say where the order is going
    const busy = `<span class="spin" aria-hidden="true"></span><span>${wallet ? `Paying with ${esc(wallet)}…` : `Sending to ${esc(st.n)}…`}</span>`;
    $$('[data-act="place"], [data-act="wallet"], [data-act="confirm"], .rv-edit, .sh-x').forEach(b => { b.disabled = true; });
    [$('[data-act="confirm"]', sheet), $('#co-place')].forEach(b => { if (b) { b.classList.add('busy'); b.innerHTML = busy; b.setAttribute('aria-busy', 'true'); } });
    setTimeout(() => {
      // K4: a declined card keeps the order and the details, and says what to do next
      if (!LIVE && DECLINE[card]) { PLACING = false; closeSheet(); declined(DECLINE[card]); return; }
      // E5: the store system did not take the order (preview: card 4000 0000 0000 0119 shows it)
      if (!LIVE && card === '4000000000000119') { PLACING = false; closeSheet(); failed(); return; }
      const t = totals(), ready = readyAt().getTime(), id = ++S.seq;
      const o = { id, placed: Date.now(), hold: Date.now() + HOLD, code: t.code, when: S.when, ready, mode: S.mode, store: S.store, addr: S.addr, lines: clone(S.cart), totals: t, name: who.name, phone: who.phone, pay: wallet || (!cardOn() ? 'Pay at pickup' : 'Card'), src: SRC, note: S.note || '', drop: S.mode === 'delivery' ? (S.drop || 'hand') : '', skip: 0, scheduled: !!(S.when && S.when > Date.now()) };
      track('order_confirmed', { order_id: 'SP' + id, value: t.total, code: t.code || null, tip: t.tip, items: t.count, scheduled: o.scheduled, pay: o.pay });
      S.orders.unshift(o); S.orders = S.orders.slice(0, 20);
      if (S.profile) { S.profile.points += Math.floor(t.sub - t.disc); if (S.cart.some(l => l.free) || t.rw) S.profile.points -= R.reward; } S.redeem = false;
      S.guest = { name: who.name, phone: who.phone }; S.cart = []; upSeen(0); S.code = ''; S.tip = null; S.note = ''; S.when = null; persist(); PLACING = false; refresh(); go('confirmed/' + id);
    }, wallet ? 1400 : 1100);
  }
  function coReset() { const b = $('#co-place'); if (b) { b.disabled = false; b.classList.remove('busy'); b.removeAttribute('aria-busy'); b.textContent = `Place order · ${money(totals().total)}`; } $$('#co [data-act="wallet"]').forEach(x => { x.disabled = false; }); }
  function coAlert(icon, title, body, acts) {
    coReset(); const box = $('#co-decline'); if (!box) return;
    box.hidden = false; box.innerHTML = `${ic(icon)}<span class="grow"><b>${esc(title)}</b><small>${esc(body)}</small>${acts ? `<span class="fail-acts">${acts}</span>` : ''}</span>`;
    box.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }
  function failed() {
    track('order_failed', { reason: 'store_did_not_accept' });
    const st = STORE[S.store], alt = D.stores.filter(x => x.id !== S.store && !x.off && !x.paused && (S.mode !== 'delivery' || x.delivery !== false)).sort((a, b) => miles(st, a) - miles(st, b))[0];
    coAlert('store', 'We could not send your order. Nothing was charged.', `Call ${st.n} at ${st.ph} and we will take it now, or try again.${alt ? ` You can also send it to ${alt.n}, ${miles(st, alt).toFixed(1)} mi away.` : ''}`,
      `<a class="btn sm" href="tel:+1${digits(st.ph)}">Call ${esc(st.n)}</a><button class="btn sm line" type="button" data-act="place">Try again</button>${alt ? `<button class="btn sm line" type="button" data-act="switch-store" data-id="${alt.id}">Send to ${esc(alt.n)}</button>` : ''}`);
  }
  // E6: offline: a bar says so; it goes when the connection is back
  function netBar() {
    let b = $('#net');
    if (navigator.onLine) { if (b) { b.remove(); toast({ t: 'Back online', s: 'You can carry on where you were.' }); } return; }
    if (b) return; b = document.createElement('div'); b.id = 'net'; b.className = 'net'; b.setAttribute('role', 'status');
    b.innerHTML = `${ic('x')}<span class="grow"><b>You’re offline.</b> Your bag is saved. Orders go through when the connection is back.</span><button type="button" data-act="net-retry">Retry</button>`; document.body.append(b);
  }
  addEventListener('offline', netBar); addEventListener('online', netBar);
  function declined(msg) {
    track('payment_failed', { reason: msg });
    const b = $('#co-place'); if (b) { b.disabled = false; b.classList.remove('busy'); b.removeAttribute('aria-busy'); b.textContent = `Place order · ${money(totals().total)}`; }
    $$('#co [data-act="wallet"]').forEach(x => { x.disabled = false; });
    const box = $('#co-decline'), alt = ['another card', ...WALLETS, ...(payAtOK() ? ['Pay at pickup'] : [])], said = alt.length > 1 ? alt.slice(0, -1).join(', ') + ' or ' + alt[alt.length - 1] : alt[0];
    if (box) { box.hidden = false; box.innerHTML = `${ic('card')}<span class="grow"><b>${esc(msg)} Nothing was charged.</b><small>Check the card number, expiry and CVC, or try ${said}. Your name and phone are still here.</small><span class="fail-acts"><button class="btn sm" type="button" data-act="card-again">Try another card</button>${payAtOK() ? '<button class="btn sm line" type="button" data-act="co-pay" data-p="store">Pay at pickup</button>' : ''}${WALLETS.map(w => `<button class="btn sm line" type="button" data-act="wallet" data-w="${w}">${w}</button>`).join('')}</span></span>`; box.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); }
    const fl = $('#f-card'); if (fl) { fl.classList.add('bad'); const i = $('input', fl); if (i) setTimeout(() => { i.focus({ preventScroll: true }); i.select(); }, 350); }
  }
  // K8, K11: the confirmation: order number, where and when, what is in it, call the store, add it to the calendar; the tracker is one tap away
  const orderSum = (o, t = o.totals) => `<div class="tk-sum"><p><span>Subtotal</span><span>${money(t.sub)}</span></p>${t.disc ? `<p><span>${esc(o.code || 'Deal')}</span><span>−${money(t.disc)}</span></p>` : ''}${t.rw ? `<p><span>Rewards</span><span>−${money(t.rw)}</span></p>` : ''}${o.mode === 'delivery' ? `<p><span>Delivery fee</span><span>${t.fee ? money(t.fee) : 'Free'}</span></p>` : ''}${t.tip ? `<p><span>Tip</span><span>${money(t.tip)}</span></p>` : ''}<p><span>Estimated tax</span><span>${money(t.tax)}</span></p><p class="tk-total"><span>${o.pay === 'Pay at pickup' ? 'Total to pay at pickup' : 'Total paid'}</span><span>${money(t.total)}</span></p></div>`;
  function vConfirmed(id) {
    const o = S.orders.find(x => String(x.id) === String(id)); if (!o) { go('orders'); return; }
    const st = STORE[o.store], del = o.mode === 'delivery', t = o.totals, first = String(o.name || '').split(' ')[0], pts = Math.floor(t.sub - t.disc);
    const dirs = st.map || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(st.n + ' Sanpeggio’s Pizza ' + st.a + ' ' + st.c)}`;
    const when = o.scheduled ? (fmtDay(o.ready).toLowerCase() === 'today' ? 'today at' : fmtDay(o.ready) + ' at') : 'about';
    view.innerHTML = `<div class="vw tk cf">
      <div class="tk-hold" id="t-hold" hidden><span class="tk-hold-n" id="t-hold-n">10</span><span class="grow"><b>Sending it to the kitchen…</b><small>Changed your mind? You can still cancel.</small></span><button class="pill-btn" type="button" data-act="cancel-order" data-id="${o.id}">Cancel order</button></div>
      <section class="card cf-top">
        <span class="cf-tick" aria-hidden="true">${ic('check')}</span>
        <p class="k">Order SP ${o.id} · ${del ? 'Delivery' : 'Pickup'}</p>
        <h1 class="disp">${o.scheduled ? 'Order scheduled' : 'Order placed'}${first && first !== 'Guest' ? `,<br>thanks ${esc(first)}` : ''}</h1>
        <div class="cf-when"><small>${del ? 'Arrives' : 'Ready'} ${when}</small><b>${fmtT(o.ready)}</b></div>
        <p class="cf-sub">${o.phone ? `We’ll text ${esc(o.phone)} when it’s ${del ? 'on its way' : 'ready'}.` : 'This page and the tracker update by themselves.'}</p>
        <a class="btn cf-track" href="${P('order/' + o.id)}">Track your order ${ic('right')}</a>
      </section>
      <section class="card cf-card">
        <h2 class="disp">${del ? 'Delivering to' : 'Pick up at'}</h2>
        <p class="tk-strong">${del ? esc(o.addr) : 'Sanpeggio’s ' + esc(st.n)}</p>
        <p class="tk-dim">${del ? `From Sanpeggio’s ${esc(st.n)} · ${o.drop === 'door' ? 'leave it at the door' : 'hand it to me'}` : `${esc(st.a)}, ${esc(st.c)}`}</p>
        ${o.note ? `<p class="tk-dim">Note: ${esc(o.note)}</p>` : ''}
        ${o.pay === 'Pay at pickup' ? `<p class="tk-dim">Pay ${money(t.total)} at the counter. Give the name “${esc(o.name)}”.</p>` : del ? '' : `<p class="tk-dim">Give the name “${esc(o.name)}” at the counter.</p>`}
        <div class="tk-btns">${del ? '' : `<a class="pill-btn red" href="${esc(dirs)}" target="_blank" rel="noopener">${ic('nav')}Directions</a>`}<a class="pill-btn line" href="tel:+1${digits(st.ph)}">${ic('phone')}Call ${esc(st.n)}</a><button class="pill-btn line" type="button" data-act="ics" data-id="${o.id}">${ic('clock')}Add to calendar</button></div>
      </section>
      <section class="card cf-card"><h2 class="disp">Your order</h2>
        ${o.lines.map(l => `<div class="tk-line"><div><b>${l.qty} × ${esc(lineTitle(l))}</b><small>${esc(lineDesc(l))}</small></div><span>${l.free ? 'Free' : money(unit(l) * l.qty)}</span></div>`).join('')}
        ${orderSum(o)}
      </section>
      ${S.profile ? '' : `<section class="card cf-acct"><img class="rw-ic" src="/assets/img/app/rewards-coin.webp" alt="" width="44" height="44"><div class="grow"><b>Save this order for one-tap reorder</b><small>One tap makes an account with ${esc(o.name)}${o.phone ? ' and ' + esc(o.phone) : ''} and adds the ${pts} points from this order.${LIVE ? '' : ' Preview: kept in this browser only.'}</small></div><button class="btn sm" type="button" data-act="acct-quick" data-id="${o.id}">Save</button></section>`}
    </div>`;
    holdBar(o); timers.push(setInterval(() => holdBar(o), 500));
  }
  // after the opening splash (about one second, once per visit), or now when there is none
  function afterSplash(fn, ms) { if (window.SP_SPLASH) document.addEventListener('sp:splash-done', () => setTimeout(fn, ms), { once: true }); else setTimeout(fn, ms); }
  function holdBar(o) { const hb = $('#t-hold'), hl = (o.hold || 0) - Date.now(); if (hb) { hb.hidden = !(hl > 0); if (hl > 0) $('#t-hold-n').textContent = Math.ceil(hl / 1000); } }
  // "Add to calendar": a small calendar file the phone opens in its calendar app
  function calendar(o) {
    if (!o) return; const st = STORE[o.store], del = o.mode === 'delivery';
    const d = x => new Date(x).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''), q = x => String(x).replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
    const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sanpeggios Pizza//Order//EN', 'BEGIN:VEVENT', `UID:sp-${o.id}-${o.placed}@sanpeggios`, `DTSTAMP:${d(Date.now())}`, `DTSTART:${d(o.ready)}`, `DTEND:${d(o.ready + 15 * 6e4)}`,
      `SUMMARY:${q(del ? `Sanpeggio’s delivery SP ${o.id}` : `Pick up Sanpeggio’s order SP ${o.id}`)}`, `LOCATION:${q(del ? o.addr : `Sanpeggio’s ${st.n}, ${st.a}, ${st.c}`)}`,
      `DESCRIPTION:${q(o.lines.map(l => l.qty + ' × ' + lineTitle(l)).join('\n') + `\nCall the store: ${st.ph}`)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar' })); a.download = `sanpeggios-order-${o.id}.ics`; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast({ t: 'Calendar file ready', s: `${del ? 'Arrives' : 'Ready'} ${fmtT(o.ready)} · SP ${o.id}` });
  }

  // ------------------------------------------------------------------ tracker: the client's layout (status, ready time, 5 steps, pickup + order cards)
  // with a live scene where the logo chefs act out each step, things to poke, and emoji cheers for the kitchen
  const STAGES_P = [['Order received', 0], ['Making', .2], ['Baking', .45], ['Boxing', .85], ['Ready for pickup', 1]];
  const STAGES_D = [['Order received', 0], ['Making', .2], ['Baking', .4], ['On its way', .6], ['Delivered', 1]];
  const TITLES_P = ['We got your order', 'Making your pizza', 'In the oven', 'Boxing it up', 'Ready for pickup'];
  const TITLES_D = ['We got your order', 'Making your pizza', 'In the oven', 'On its way', 'Delivered'];
  const SAYS = [['Got your ticket!', 'Reading it now…'], ['Tossing your dough!', 'Toppings going on!'], ['Into the oven!', 'Smells amazing in here.'], ['Boxing it up!', 'Nice and hot.'], ['It’s ready!', 'Come and get it!']];
  const SAYS_D = [null, null, null, ['On its way!', 'Hot bag, fast scooter.'], ['Delivered!', 'Enjoy every slice!']];
  const CHEERS = { '🍕': 'Pizza power!', '😋': 'Yum, right?', '🔥': 'It’s hot in here!', '❤️': 'We love you too!', '👏': 'Thank you!' };
  function orderClock(o) {
    const st = STORE[o.store], prepMs = ((st ? st.prep : 18) + (o.mode === 'delivery' ? R.deliveryExtra : 0)) * 6e4;
    const start = Math.max(o.placed, o.ready - prepMs), now = Date.now() + (o.skip || 0);
    return { p: Math.max(0, Math.min(1, (now - start) / Math.max(1, o.ready - start))), left: Math.max(0, o.ready - now), start, now };
  }
  const stagesOf = o => o.mode === 'delivery' ? STAGES_D : STAGES_P;
  const stageAt = (o, p) => { let k = 0; stagesOf(o).forEach((s, i) => { if (p >= s[1]) k = i; }); return k; };
  function vOrder(id) {
    const o = S.orders.find(x => String(x.id) === String(id)); if (!o) { go('orders'); return; }
    const st = STORE[o.store], del = o.mode === 'delivery', stages = stagesOf(o);
    const dirs = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(st.n + ' Sanpeggio’s Pizza ' + st.a + ' ' + st.c)}`;
    const t = o.totals;
    view.innerHTML = `<div class="vw tk">
      <div class="tk-hold" id="t-hold" hidden><span class="tk-hold-n" id="t-hold-n">10</span><span class="grow"><b>Sending it to the kitchen…</b><small>Changed your mind? You can still cancel.</small></span><button class="pill-btn" type="button" data-act="cancel-order" data-id="${o.id}">Cancel order</button></div>
      <p class="tk-meta">Order SP ${o.id} · ${del ? 'Delivery' : 'Pickup'} · ${esc(st.n)}</p>
      <section class="card tk-top">
        <div class="tk-copy">
          <p class="tk-kick">Pizza tracker</p>
          <h1 class="disp" id="t-h"></h1>
          <p class="tk-sub" id="t-s"></p>
          <div class="tk-ready"><span class="tk-badge"><small id="t-bl">${del ? 'Arrives about' : 'Ready about'}</small><b id="t-time">${fmtT(o.ready)}</b></span><p id="t-note">${o.phone ? `We will text you when it is ${del ? 'on its way' : 'ready'}.` : 'This page updates by itself.'}</p></div>
        </div>
        <div class="tk-scene" id="t-scene" aria-live="polite"><div class="tk-props" id="t-props"></div><div class="tk-counter"></div><div class="tk-fx" id="t-fx" aria-hidden="true"></div></div>
      </section>
      <section class="card tk-steps" aria-label="Order progress"><ol id="t-track">${stages.map((s, i) => `<li><span class="tk-seg"><i></i></span><span class="tk-dot">${i + 1}</span><b>${s[0]}</b><small></small></li>`).join('')}</ol></section>
      <section class="card tk-react"><p class="tk-rk">Cheer the kitchen</p><div class="tk-emojis" role="group" aria-label="Send the chefs a cheer">${Object.keys(CHEERS).map(e => `<button type="button" data-act="cheer" data-e="${e}" aria-label="Send ${e}">${e}</button>`).join('')}</div><span class="tk-count" id="t-count" aria-live="polite"></span></section>
      <div class="tk-cards">
        <section class="card tk-card">${del
          ? `<h2 class="disp">Delivering to</h2><p class="tk-strong">${esc(o.addr)}</p><p class="tk-dim">From Sanpeggio’s ${esc(st.n)} · hot bag, contact-free drop-off</p><div class="tk-btns"><a class="pill-btn red" href="tel:+1${digits(st.ph)}">Call the store</a></div>`
          : `<h2 class="disp">Pick up at</h2><p class="tk-strong">Sanpeggio’s ${esc(st.n)}</p><p class="tk-dim">${esc(st.a)}, ${esc(st.c.split(',')[0])}</p><p class="tk-dim">Give the name “${esc(o.name)}”${o.pay === 'Pay at pickup' ? ' and pay at the counter' : ''}.</p><div class="tk-btns"><a class="pill-btn red" href="${dirs}" target="_blank" rel="noopener">Get directions</a><a class="pill-btn line" href="tel:+1${digits(st.ph)}">Call the store</a></div>`}</section>
        <section class="card tk-card"><h2 class="disp">Your order</h2>
          ${o.lines.map(l => `<div class="tk-line"><div><b>${l.qty} × ${esc(lineTitle(l))}</b><small>${esc(lineDesc(l))}</small></div><span>${l.free ? 'Free' : money(unit(l) * l.qty)}</span></div>`).join('')}
          <div class="tk-sum">${t.disc ? `<p><span>${esc(o.code || 'Deal')}</span><span>−${money(t.disc)}</span></p>` : ''}${del ? `<p><span>Delivery</span><span>${t.fee ? money(t.fee) : 'Free'}</span></p>` : ''}${t.tip ? `<p><span>Tip</span><span>${money(t.tip)}</span></p>` : ''}<p><span>Estimated tax</span><span>${money(t.tax)}</span></p><p class="tk-total"><span>Total paid</span><span>${money(t.total)}</span></p></div>
          <button class="tk-again" type="button" data-act="reorder" data-id="${o.id}">Order this again</button></section>
      </div>
      <div class="tk-more">
        <button class="btn line" type="button" data-act="savefav" data-id="${o.id}">${ic('heart')}${S.favs.some(f => f.from === o.id) ? 'Saved to favorites' : 'Save as a favorite'}</button>
        ${S.profile ? '' : `<button class="btn cream" type="button" data-act="account">${ic('star')}Save my details & earn points</button>`}
        ${LIVE ? '' : `<button class="skipper" type="button" data-act="skip" data-id="${o.id}">Preview: skip to the next step</button>`}
      </div></div>`;
    o.__stage = -1; tick(o); timers.push(setInterval(() => tick(o), 1000));
  }
  // the scene for each step: props built from the menu photos and simple shapes, plus one or more logo chefs
  function scene(o, k) {
    const box = $('#t-props'); if (!box) return;
    const del = o.mode === 'delivery', pz = img(lineImg(o.lines.find(l => l.kind === 'pizza' || l.kind === 'byo' || l.kind === 'deal') || o.lines[0]) || 'superduper');
    const last = k === 4, road = del && k === 3;
    let h = '';
    if (k === 0) h = `<div class="tk-ticket" data-act="poke" data-p="ticket"><i></i><i></i><i></i><span>${ic('check')}</span></div>`;
    if (k === 1) h = `<img class="tk-dough" data-act="poke" data-p="dough" src="/assets/img/app/pie.webp" alt="Dough being tossed"><img class="tk-board" src="${pz}" alt="">`;
    if (k === 2) h = `<div class="tk-oven" data-act="poke" data-p="oven"><div class="tk-mouth"><div class="tk-fire"></div><img src="${pz}" alt="Your pizza in the oven"></div></div><span class="tk-mins" id="t-mins"></span>`;
    if (k === 3 && !del) h = `<div class="tk-box" data-act="poke" data-p="box"><img src="${pz}" alt=""><div class="tk-lid"><img src="/assets/img/app/logo.webp" alt=""></div></div>`;
    if (road) h = `<div class="tk-road"><i></i></div><img class="tk-rider" data-act="poke" data-p="rider" src="/assets/img/app/rider.webp" alt="Your order on the scooter">`;
    if (last) h = del ? `<div class="tk-door" data-act="poke" data-p="door"><i></i></div><div class="tk-box closed"><div class="tk-lid"><img src="/assets/img/app/logo.webp" alt=""></div></div>` : `<div class="tk-box closed ready" data-act="poke" data-p="box"><div class="tk-lid"><img src="/assets/img/app/logo.webp" alt=""></div><span class="tk-steam"><i></i><i></i><i></i></span></div>`;
    box.innerHTML = h; box.dataset.stage = k; box.className = 'tk-props s' + k + (del ? ' del' : '');
    $('#t-scene').dataset.stage = k;
    mountChefs(o, k);
  }
  const SC = { who: { 0: ['M'], 1: ['M'], 2: ['L'], 3: ['R'], 4: ['M'] }, whoD: { 3: ['M'], 4: ['M'] } };
  function mountChefs(o, k) {
    const sc = $('#t-scene'); if (!sc) return;
    $$('.chef-scene', sc).forEach(c => c.remove());
    if (!window.Crew || !window.Crew.make) { setTimeout(() => { if (o.__stage === k) mountChefs(o, k); }, 700); return; }
    const del = o.mode === 'delivery', who = (del && SC.whoD[k]) || SC.who[k];
    const says = (del && SAYS_D[k]) || SAYS[k];
    who.forEach((c, i) => {
      const el = window.Crew.make(c, innerWidth < 640 ? .19 : .21); el.dataset.slot = who.length > 1 ? i : (k === 2 ? 'l' : k === 3 && !del ? 'r' : 'm');
      el.style.bottom = `calc(22% - ${(parseFloat(el.style.height) * .18).toFixed(1)}px)`; sc.insertBefore(el, $('.tk-counter', sc));
      if (i === Math.floor(who.length / 2)) setTimeout(() => { el.say(says[0], 2800); el.act('hop'); }, 350);
    });
  }
  let celebrated = {};
  function tick(o) {
    if (!$('#t-h')) return;
    const hb = $('#t-hold'), hl = (o.hold || 0) - Date.now();
    if (hb) { hb.hidden = !(hl > 0); if (hl > 0) $('#t-hold-n').textContent = Math.ceil(hl / 1000); }
    const { p, left, start } = orderClock(o), del = o.mode === 'delivery', stages = stagesOf(o), st = STORE[o.store];
    const k = stageAt(o, p), done = p >= 1, mins = Math.max(1, Math.ceil(left / 6e4)), sched = o.scheduled && p === 0;
    if (o.__stage !== k) { o.__stage = k; scene(o, k); }
    $('#t-h').textContent = sched ? 'Scheduled' : (del ? TITLES_D : TITLES_P)[k];
    const subs = [`The kitchen at ${st.n} has your ticket and is getting started.`, 'Fresh dough, hand-tossed just for you, with your toppings going on now.', `Baking in our oven. About ${mins} minute${mins > 1 ? 's' : ''} to go.`,
      del ? `Hot bag, on the scooter to ${o.addr}.` : 'Boxed and kept hot for you at the counter.', del ? 'Enjoy every slice, and tell us how it was.' : `Head to ${st.n} and give the name “${o.name}”.`];
    $('#t-s').textContent = sched ? `${del ? 'Arrives' : 'Ready'} ${fmtDay(o.ready)} at ${fmtT(o.ready)}. We start it ${st.prep + (del ? R.deliveryExtra : 0)} minutes before.` : subs[k];
    $('#t-bl').textContent = done ? (del ? 'Delivered at' : 'Ready since') : (del ? 'Arrives about' : 'Ready about');
    const mEl = $('#t-mins'); if (mEl) mEl.textContent = `${mins} min`;
    $$('#t-track li').forEach((li, i) => {
      const a = stages[i][1], b = (stages[i + 1] || [0, 1])[1];
      li.className = done || i < k ? 'd' : i === k ? 'a' : '';
      const f = (done || i < k ? 100 : i === k ? Math.min(100, Math.max(6, (p - a) / Math.max(.001, b - a) * 100)) : 0) + '%'; const seg = li.querySelector('.tk-seg i'); seg.style.setProperty('--w', f); seg.style.setProperty('--h', f);
      li.querySelector('.tk-dot').innerHTML = done || i < k ? ic('check') : String(i + 1);
      li.querySelector('small').textContent = i === k && !done ? 'Happening now' : fmtT(Math.round(start + a * (o.ready - start)));
    });
    opPill();
    if (done && !celebrated[o.id]) { celebrated[o.id] = 1; confetti(); }
  }
  function cheer(e, btn) {
    const fx = $('#t-fx'), sc = $('#t-scene'); if (!fx || !sc) return;
    const n = (+(sc.dataset.cheers || 0)) + 1; sc.dataset.cheers = n; $('#t-count').textContent = `${n} cheer${n > 1 ? 's' : ''} sent`;
    for (let i = 0; i < (reduce ? 1 : 3); i++) {
      const s = document.createElement('span'); s.className = 'tk-float'; s.textContent = e;
      s.style.left = (30 + Math.random() * 40) + '%'; s.style.setProperty('--dx', (Math.random() * 80 - 40) + 'px'); s.style.animationDelay = i * 120 + 'ms';
      fx.append(s); setTimeout(() => s.remove(), 2200);
    }
    const chefs = $$('.chef-scene', sc), c = chefs[Math.floor(Math.random() * chefs.length)];
    if (c) { c.say(CHEERS[e] || 'Thank you!', 2200); c.act(e === '🔥' ? 'spin' : 'hop'); }
    if (btn) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
  }
  function poke(el) {
    el.classList.remove('poked'); void el.offsetWidth; el.classList.add('poked');
    const c = $('.chef-scene', $('#t-scene')), lines = { ticket: 'Yep, that’s your order!', dough: 'Wheee! Higher!', oven: 'Careful, it’s 600 degrees!', box: 'No peeking!', rider: 'Vroom vroom!', door: 'Knock knock!' };
    if (c) c.say(lines[el.dataset.p] || 'Hee hee!', 1800);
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
      ${S.profile ? `<div class="pad">${ptsBar()}</div>` : `<div class="pad"><button class="reward-row" type="button" data-act="account"><img class="rw-ic" src="/assets/img/app/rewards-coin.webp" alt="" width="40" height="40"><span class="grow">Sign in to keep your orders and favorites on every device, and earn points. Optional.</span></button></div>`}
      ${!S.orders.length && !S.favs.length ? `<div class="empty"><img src="${img('pepperoni')}" alt=""><h2>No orders yet</h2><p>After your first order you can reorder it here in one tap.</p><a class="btn" href="${P('menu')}">Start an order ${ic('right')}</a></div>` : ''}
      ${live.length ? `<div class="sec-h"><h2 style="font-size:24px">In progress</h2></div><div class="pad stack">${live.map(o => `<a class="card ocard" href="${P('order/' + o.id)}"><img src="${lsrc(o.lines[0])}" alt=""><span class="grow"><span class="live">Live</span><b>#${o.id} · ${o.mode === 'delivery' ? 'Delivery' : 'Pickup'} ${fmtT(o.ready)}</b><small>${esc(STORE[o.store].n)} · ${money(o.totals.total)}</small></span>${ic('right')}</a>`).join('')}</div>` : ''}
      ${S.orders.length ? `<div style="margin-top:6px">${usualHTML()}</div>` : ''}
      ${S.favs.length ? `<div class="sec-h"><h2 style="font-size:24px">Favorites</h2><small>One tap</small></div><div class="favs">${S.favs.map(favCard).join('')}</div>` : ''}
      ${S.orders.length ? `<div class="sec-h"><h2 style="font-size:24px">Recent</h2></div><div class="pad stack">${S.orders.map(o => `<div class="card ocard past"><img src="${lsrc(o.lines[0])}" alt=""><span class="grow"><b>${esc(o.lines.map(shortName).join(', '))}</b><small>#${o.id} · ${fmtDay(o.placed)} · ${esc(STORE[o.store].n)} · ${money(o.totals.total)}</small></span><span class="oacts"><a class="chip" href="${P('order/' + o.id)}">Details</a><button class="chip" type="button" data-act="reorder" data-id="${o.id}" data-go="bag">With changes</button><button class="chip on" type="button" data-act="reorder" data-id="${o.id}" data-go="checkout">Reorder</button></span></div>`).join('')}</div>` : ''}
    </div>`;
    fillBars();
  }
  function vMore() {
    mem('sp:cater-dot', today()); renderDot();
    const L = (h, i, t, ext) => (D.hiddenPages || []).includes(h.replace('.html', '')) ? '' : `<a href="${h}">${ic(i)}<span class="grow">${t}</span>${ic('right', 'go')}</a>`;
    view.innerHTML = `<div class="vw"><div class="page-h"><h1 class="disp">More</h1></div>
      <div class="pad">${ctCard()}</div><div class="mgrid one"><button class="bcard c3 rw" type="button" data-act="account" style="text-align:left"><img src="/assets/img/app/rewards-wide.webp" alt="" width="1200" height="516"><b>Rewards</b><small>${S.profile ? S.profile.points + ' points' : 'A point for every dollar'}</small></button></div>
      <div class="card mlist">${L('/gift-cards', 'gift', 'Gift cards')}${L('/locations', 'pin', 'Locations & hours')}${L('our-story.html', 'book', 'Our story')}${L('inside.html', 'film', 'Inside the kitchen')}${L('menu.html', 'slice', 'The full menu, story style')}${L('offers.html', 'spin', 'Spin for a deal')}${L('franchise.html', 'flag', 'Own a franchise')}${L('join-team.html', 'brief', 'Join our team')}${L('contact-us.html', 'chat', 'Contact us')}</div>
      <div class="card mlist">${S.profile ? `<button type="button" data-act="signout">${ic('user')}<span class="grow">Signed in as ${esc(S.profile.name)} · sign out</span></button>` : `<button type="button" data-act="account">${ic('user')}<span class="grow">Sign in or join (optional)</span>${ic('right', 'go')}</button>`}<button type="button" data-act="reset">${ic('spin')}<span class="grow">${LIVE ? 'Start over (clears what this browser saved)' : 'Start over (clears this browser’s preview data)'}</span></button></div>
      <p class="lede" style="text-align:center;margin-top:16px">Seven Birmingham-area kitchens · Handmade is happiness${LIVE ? '' : '<br>Preview build for review: no orders are sent and no cards are charged.'}</p></div>`;
  }
  // search: what people type → the dishes, best first. Drinks are found by brand (coke, sprite), the cauliflower crust by "gluten",
  // and "veggie" or "vegetarian" leaves out anything with meat in it
  const MEAT = /pepperoni|\bham\b|bacon|sausage|\bbeef\b|chicken|meatball|salami|steak|turkey|capicola|anchov|\bwings?\b|meaty|meats/;
  const SYN = { coke: 'coca-cola', cola: 'coca-cola', soda: 'soda coca-cola', pop: 'soda', 'soft drink': 'soda', drink: 'soda drink tea', drinks: 'soda drink tea', water: 'dasani', lemonade: 'lemonade', gf: 'gluten', celiac: 'gluten', glutenfree: 'gluten', vegetarian: 'veggie', vegan: 'veggie', meatless: 'veggie', veg: 'veggie', spicy: 'hot jalapeno buffalo habanero', pasta: 'pastas spaghetti fettuccine lasagna ziti', dessert: 'desserts cookie tiramisu cake', sub: 'subs', sandwich: 'subs', salad: 'salads' };
  const norm = t => t.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const stem = w => w.length > 3 ? w.replace(/(ies)$/, 'y').replace(/(es|s)$/, '') : w;
  const near = (a, b) => { if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
  let SIDX = null;
  function searchIndex() {
    if (SIDX && SIDX.n === D.items.length) return SIDX.L;
    const L = D.items.filter(i => !i.off).map(i => {
      const choices = (i.groups || []).flatMap(g => g.ch.map(c => c.n)).join(' '), tops = (i.tops || []).map(k => (D.TOP && D.TOP[k] ? D.TOP[k].n : k)).join(' ');
      const pizza = i.kind === 'pizza' || i.kind === 'byo', all = norm(i.n + ' ' + i.d + ' ' + tops + ' ' + choices);
      return { i, name: norm(i.n), sec: norm(i.sec + ' ' + (D.mcat(i) || '')), more: norm(choices + ' ' + tops + (i.id === 'byo' ? ' gluten free cauliflower crust' : pizza ? ' cauliflower crust gluten free 12' : '')), desc: norm(i.d), meat: MEAT.test(all) };
    });
    SIDX = { n: D.items.length, L }; return L;
  }
  function findItems(v) {
    const raw = norm(v); if (!raw) return [];
    const veg = /\bveg|vegetarian|vegan|meatless/.test(raw), words = raw.split(' ').flatMap(w => (SYN[w] ? [w, ...SYN[w].split(' ')] : [w])).map(stem);
    const has = (txt, w) => { const ws = txt.split(' ').map(stem); return ws.some(x => x.startsWith(w) || near(x, w)) || (w.length > 3 && txt.includes(w)); };
    const out = [];
    for (const r of searchIndex()) {
      if (veg && r.meat) continue;
      let sc = 0;
      for (const w of words) { if (has(r.name, w)) sc += 100; else if (has(r.sec, w)) sc += 40; else if (has(r.more, w)) sc += 25; else if (has(r.desc, w)) sc += 8; }
      if (r.name.startsWith(raw)) sc += 50;
      if (sc > 0) out.push([sc, r.i]);
    }
    out.sort((a, b) => b[0] - a[0]);
    const top = out.length ? out[0][0] : 0;
    return out.filter(([sc]) => sc >= (veg ? 8 : Math.min(25, top / 4))).map(x => x[1]).slice(0, 30);
  }
  function vSearch() {
    view.innerHTML = `<div class="vw"><div class="page-h"><a class="hbtn" href="${P('menu')}" aria-label="Back">${ic('left')}</a><h1 class="disp">Search</h1></div><div class="srch"><input id="q" type="search" placeholder="Pizza, wings, salad…" aria-label="Search the menu" autocomplete="off"></div><div class="pad" id="q-res" style="margin-top:8px"></div></div>`;
    const q = $('#q'), res = $('#q-res');
    const draw = () => { const v = q.value.trim().toLowerCase(); const its = v ? findItems(v) : D.items.slice(0, 30);
      const dl = v ? D.deals.filter(d => !d.off && norm(d.title + ' ' + (d.line || '') + ' ' + (d.code || '') + ' ' + (d.tag || '') + ' deal offer coupon').split(' ').some(w => v.split(/\s+/).every(q => w.startsWith(norm(q).split(' ')[0]) || near(w, norm(q))))) : [];
      res.innerHTML = dl.map(d => `<div class="res"><button type="button" class="row grow" data-act="deal-open" data-id="${d.id}" style="text-align:left"><img src="${adSrc(d)}" alt="" loading="lazy"><span class="grow"><b>${esc(d.title)}</b><small>Deal · ${esc(d.tag || d.line || '')}</small></span></button></div>`).join('') + its.map(i => `<div class="res"><button type="button" class="row grow" data-act="item" data-id="${i.id}" style="text-align:left">${i.img ? `<img src="${img(i.img)}" alt="" loading="lazy" fetchpriority="low" decoding="async">` : `<span class="mark">${i.mark}</span>`}<span class="grow"><b>${esc(i.n)}</b><small>${esc(i.sec)} · ${fromPrice(i)}</small></span></button>${i.id === 'byo' ? '' : `<button class="plus" type="button" data-act="quick" data-id="${i.id}" aria-label="Add ${esc(i.n)}">${ic('plus')}</button>`}</div>`).join('') || (dl.length ? '' : '<p class="note">Nothing matches. Try “wings” or “alfredo”.</p>'); if (/gluten|celiac|\bgf\b/.test(v)) res.insertAdjacentHTML('afterbegin', `<p class="note" style="margin-bottom:10px">Our cauliflower crust is gluten-free, on any 12” pizza (+${money(3)}). Choose it under Crust.</p>`); };
    q.addEventListener('input', draw); draw(); setTimeout(() => q.focus(), 80);
  }
  function openAccount() {
    if (S.profile) { go('orders'); return; }
    const g = S.guest || {};
    openSheet(`${head('Sign in or join', 'Optional')}<div class="sh-body"><img class="rw-banner" src="/assets/img/app/rewards-wide.webp" alt="Sanpeggio’s reward coins on a cheese pizza" width="1200" height="516"><p class="it-d" style="margin-bottom:14px">Keep your favorites and earn a point for every dollar. ${R.reward} points = ${rwGift()}. You can always order as a guest.</p>
      <form id="acct" class="stack" novalidate><label class="field" id="a-name"><span>Your name</span><input name="name" autocomplete="name" value="${esc(g.name || '')}"></label><label class="field" id="a-phone"><span>Mobile</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" value="${esc(g.phone || '')}" placeholder="(205) 555-0142"></label>
      ${LIVE ? '' : `<p class="note">${ic('user')}<span>Preview: this saves a profile in this browser only. The live app would send a one-time code to your phone.</span></p>`}</form></div>
      <div class="sh-foot"><button class="btn" type="button" data-act="acct-ok">Continue</button></div>`, { label: 'Sign in or join', focus: '#acct input' });
  }

  // ------------------------------------------------------------------ actions
  const A = {
    close: () => closeSheet(),
    go: el => go(el.dataset.to),
    start: () => { if (S.store) { document.documentElement.classList.add('has-store'); route(); return; } const n = nearest(); if (n && S.mode === 'pickup') { S.store = n; save(); route(); return; } openStore(); },
    store: el => {
      const o = orderOnView(), live = liveOrders()[0];
      if (o && el.id === 'op') { const st = STORE[o.store], held = (o.hold || 0) > Date.now(); toast({ t: o.mode === 'delivery' ? 'Your delivery is set' : `Pickup is set at ${st.n}`, s: held ? 'To change it, cancel the order above.' : 'To change it, call the store.', acts: held ? [] : [['Call', () => { location.href = 'tel:+1' + digits(st.ph); }]], ms: 4200 }); return; }
      openStore({ focusWhen: el.dataset.focus === 'when', msg: live ? `Order SP ${live.id} stays as it is: ${orderWhere(live)}. What you choose here is for your next order.` : '' });
    },
    mode: el => { S.mode = el.dataset.mode; save(); if (S.mode === 'delivery' && !S.addr) openStore({ mode: 'delivery' }); },
    'ss-mode': el => { SS.mode = el.dataset.mode; SS.err = ''; renderStore(); if (SS.mode === 'delivery') setTimeout(() => { const a = $('#ss-addr'); a && a.focus(); }, 50); },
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
      const it = ITEM[el.dataset.id]; if (it.id === 'byo') return openBuilder(); if (needs(it).length) return openItem(it.id);
      const from = el.closest('.item, .addon, .res, .fav'), im = from && $('img', from);
      needStore(() => {
        if (out(it)) { toast({ img: it.img, t: it.n, s: outTxt() }); return; }
        const l = it.kind === 'simple' ? { kind: 'simple', id: it.id, cfg: simpleCfg(it), qty: 1 } : { kind: it.kind, id: it.id, cfg: pizzaCfg(it), qty: 1 };
        const before = clone(S.cart); addLine(l); fly(im); markAdded(it.id); paintCards(); bump();
        const added = S.cart.find(x => sig(x) === sig(l));
        toast({ img: it.img, t: `Added: ${it.kind === 'simple' ? it.n : 'Large ' + it.n}`, s: lineDesc(l), acts: [['Customize', () => openItem(it.id, added && added.uid)], ['Undo', () => { S.cart = before; save(); if (cur === 'bag') route(true); }]] });
        const side = !!el.closest('#bag-b, #pane, .cmb') || S.cart.some(x => x.id !== it.id && pairsOf(x.id).includes(it.id));
        const next = side ? null : combosFor([it.id])[0];
        setTimeout(() => side ? crew('react', pick(['Great combo!', 'Now that’s a combo!', 'Perfect together!'])) : next ? crew('react', `In the bag! Add ${sideName(next)}? Great combo!`, { onTap: () => addSide(next), ms: 4500 }) : crew('choose', it.id, it.n), 380);
        if (cur === 'bag') route(true);
      });
    },
    item: el => openItem(el.dataset.id),
    build: () => openBuilder(),
    deal: el => { const d = DEAL[el.dataset.id], t = el.closest('.adcard, .deal'); t && (t.classList.remove('punch'), void t.offsetWidth, t.classList.add('punch')); addDeal(d.id, t && $('img', t)); },
    'deal-open': el => openDeal(el.dataset.id),
    'deal-add': () => addDeal(DS.d.id),
    zoom: el => openZoom(el.dataset.k, el.dataset.n),
    'zoom-close': () => closeZoom(),
    'is-size': el => { IS.cfg.size = +el.dataset.i; const cr = D.crusts.find(c => c.k === IS.cfg.crust); if (cr.only && !cr.only.includes(IS.cfg.size)) IS.cfg.crust = 'ny'; renderItem(); },
    'is-crust': el => { const cr = D.crusts.find(c => c.k === el.dataset.k); if (cr && cr.only && !cr.only.includes(IS.cfg.size)) { IS.cfg.size = cr.only.reduce((b, x) => Math.abs(x - IS.cfg.size) < Math.abs(b - IS.cfg.size) ? x : b, cr.only[0]); toast({ t: `Switched to ${D.sizes[IS.cfg.size].in} ${D.sizes[IS.cfg.size].n}`, s: `${cr.n} comes in ${cr.note.split(',')[0]} only`, ms: 2600, top: true }); } IS.cfg.crust = el.dataset.k; renderItem(); },
    'is-qty': el => { IS.qty = Math.max(1, Math.min(20, IS.qty + +el.dataset.d)); renderItem(); },
    'is-add': () => itemCommit(),
    combo: el => { if (cur === 'build' && B && sheet.hidden) CB = B.cb; toggleCombo(el.dataset.id); },
    'cb-pick': el => { if (cur === 'build' && B && sheet.hidden) CB = B.cb; if (!CB) return; const id = el.dataset.id; CB.pick = { ...(CB.pick || {}), [id]: { ...((CB.pick || {})[id] || {}), [el.dataset.g]: +el.dataset.i } }; if (CB.ask === id + '|' + el.dataset.g) CB.ask = null; comboPaint(); },
    'is-edit': () => openBuilder({ id: IS.it.id, cfg: IS.cfg, editUid: IS.editUid, qty: IS.qty, step: 4, sel: CB ? [...CB.sel] : [] }),
    'q-dec': el => {
      const it = ITEM[el.dataset.id], k = sig(quickLine(it)), l = [...S.cart].reverse().find(x => !x.free && sig(x) === k); if (!l) return;
      const before = clone(S.cart); if (l.qty > 1) l.qty--; else S.cart = S.cart.filter(x => x !== l); save(); paintCards(); bump();
      if (!S.cart.some(x => sig(x) === k)) toast({ img: it.img, t: `Removed: ${it.n}`, acts: [['Undo', () => { S.cart = before; save(); paintCards(); if (cur === 'bag') route(true); }]], ms: 5000 });
    },
    diet: el => { DIET = DIET === el.dataset.k ? '' : el.dataset.k; applyDiet(); },
    'si-one': el => { SI.cfg.sel[el.dataset.g] = +el.dataset.i; SI.need.delete(el.dataset.g); renderSimple(); },
    'si-multi': el => { const a = SI.cfg.sel[el.dataset.g] = SI.cfg.sel[el.dataset.g] || []; const i = +el.dataset.i, at = a.indexOf(i); at >= 0 ? a.splice(at, 1) : a.push(i); a.sort((x, y) => x - y); renderSimple(); },
    'si-qty': el => { SI.qty = Math.max(1, Math.min(20, SI.qty + +el.dataset.d)); renderSimple(); },
    'si-add': () => simpleCommit(),
    'b-step': el => { B.step = +el.dataset.i; renderBuild(); },
    'b-next': () => { B.step = Math.min(4, B.step + 1); renderBuild(); const p = $('#b-panel'); p && p.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); },
    'b-size': el => { B.cfg.size = +el.dataset.i; const cr = D.crusts.find(c => c.k === B.cfg.crust); if (cr.only && !cr.only.includes(B.cfg.size)) { B.cfg.crust = 'ny'; toast({ t: 'Crust changed to New York style', s: `${cr.n} comes in ${cr.note}.`, ms: 2600 }); } renderBuild(); },
    'b-crust': el => { const cr = D.crusts.find(c => c.k === el.dataset.k); if (cr && cr.only && !cr.only.includes(B.cfg.size)) { B.cfg.size = cr.only.reduce((b, x) => Math.abs(x - B.cfg.size) < Math.abs(b - B.cfg.size) ? x : b, cr.only[0]); toast({ t: `Switched to ${D.sizes[B.cfg.size].in} ${D.sizes[B.cfg.size].n}`, s: `${cr.n} comes in ${cr.note.split(',')[0]} only`, ms: 2600 }); } B.cfg.crust = el.dataset.k; renderBuild(); },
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
      if (add.size && Date.now() - (window.__crewTop || 0) > 1600) { window.__crewTop = Date.now(); const v2 = B.cfg.tops[k]; crew('react', v2.x > 1 ? `Extra ${TOP[k].n.toLowerCase()}! Bold.` : v2.w !== 'whole' ? `${TOP[k].n} on the ${v2.w} half. Fancy!` : `${TOP[k].n}! ${['Good call.', 'Yum!', 'Nice one!', 'Love it.'][Math.floor(Math.random() * 4)]}`); }
      const t = $(`.tile[data-k="${k}"]`); t && t.focus({ preventScroll: true });
    },
    'b-add': () => buildCommit(),
    qty: el => { const l = S.cart.find(x => x.uid === el.dataset.uid); if (!l) return; const before = clone(S.cart); l.qty += +el.dataset.d; const out = l.qty < 1; if (out) S.cart = S.cart.filter(x => x !== l); save(); if (cur === 'bag') route(true); if (out) toast({ t: `Removed: ${lineTitle(l)}`, acts: [['Undo', () => { S.cart = before; save(); if (cur === 'bag') route(true); }]], ms: 5000, top: !!BS }); },
    'bogo-more': el => { const l = S.cart.find(x => x.uid === el.dataset.uid); if (!l) return; const before = clone(S.cart); l.qty += 1; save(); if (cur === 'bag') route(true); bump(); const t = totals(); toast({ img: lineImg(l), t: `Added another ${lineTitle(l)}`, s: t.code ? `${t.code} applied, you save ${money(t.save)}` : lineDesc(l), acts: [['Undo', () => { S.cart = before; save(); if (cur === 'bag') route(true); }]], top: !!BS }); },
    'combo-no': () => { try { sessionStorage.setItem('sp:no-combo', '1'); } catch (e) { /* private window */ } if (cur === 'bag') route(true); else refresh(); if (BS) paintBagSheet(); },
    'open-bag': () => openBag(),
    swap: el => { const i = S.cart.findIndex(x => x.uid === el.dataset.uid), it = ITEM[el.dataset.id]; if (i < 0 || !it) return; const before = clone(S.cart), old = S.cart[i]; S.cart[i] = { ...quickLine(it), cfg: swapCfg(old, it), qty: old.qty, uid: old.uid }; save(); if (cur === 'bag') route(true); toast({ img: it.img, t: `Swapped for ${it.n}`, s: `${ITEM[old.id].n} is back on tomorrow’s menu, we hope.`, acts: [['Undo', () => { S.cart = before; save(); if (cur === 'bag') route(true); }]], top: !!BS }); },
    'switch-store': el => { const id = el.dataset.id; if (!STORE[id]) return; const was = S.store; S.store = id; S.storeAt = Date.now(); RECHECK = { from: was, fromN: STORE[was].n, to: id }; save(); route(true); toast({ t: `Your order now goes to ${STORE[id].n}`, s: `Ready about ${fmtT(readyAt())}. Check it and place it again.`, top: true }); },
    heart: el => { const it = ITEM[el.dataset.id]; if (it) toggleFav(quickLine(it), it.kind === 'simple' ? it.n : 'Large ' + it.n); },
    'fav-line': el => { const l = S.cart.find(x => x.uid === el.dataset.uid); if (l) toggleFav({ ...clone(l), qty: 1, uid: undefined }); },
    'redeem-tog': el => { S.redeem = !S.redeem; persist(); el.setAttribute('aria-checked', S.redeem); coSum(); renderPane(); },
    remove: el => { const before = clone(S.cart), l = S.cart.find(x => x.uid === el.dataset.uid); S.cart = S.cart.filter(x => x.uid !== el.dataset.uid); save(); if (cur === 'bag') route(true); toast({ t: l ? `Removed: ${lineTitle(l)}` : 'Removed', acts: [['Undo', () => { S.cart = before; save(); if (cur === 'bag') route(true); }]], ms: 5000, top: !!BS }); },
    edit: el => { const l = S.cart.find(x => x.uid === el.dataset.uid); if (!l) return; if (l.kind === 'deal') openDeal(l.id, l.uid); else if (l.kind === 'fixed') toast({ t: l.n, s: 'Added from another page; remove it and add it again here to change it.' }); else openItem(l.id, l.uid); },
    code: () => { const v = ($('#code') || {}).value.trim().toUpperCase(); if (!v) { S.code = ''; save(); if (cur === 'bag') route(true); return; } if (!D.codes[v]) { const m = nearCode(v); toast(m ? { t: `${v} isn’t a code. Did you mean ${m}?`, s: D.codes[m].n, acts: [[`Use ${m}`, () => { S.code = m; save(); if (cur === 'bag') route(true); }]], ms: 7000, top: !!BS } : { t: 'That code isn’t valid', s: `This week: ${Object.keys(D.codes).join(', ')}.`, top: !!BS }); return; } S.code = v; save(); if (cur === 'bag') route(true); const t = totals(); toast(t.code === v ? { t: `${v} applied`, s: `You save ${money(t.save)}`, top: !!BS } : t.typed && !t.typed.ok ? { t: `${v} is saved on your bag`, s: `It ${t.typed.msg}.`, top: !!BS } : { t: `${t.code} saves you more`, s: `We kept ${t.code}. Codes can’t be combined.`, top: !!BS }); },
    redeem: () => { if (R.rewardOff > 0) { S.redeem = true; save(); } else addLine({ kind: 'simple', id: R.rewardItem, cfg: simpleCfg(ITEM[R.rewardItem]), qty: 1, free: true }); route(true); },
    checkout: () => { if (!S.store) return needStore(() => go('checkout')); if (!blocked()) go('checkout'); },
    'up-add': () => {
      if (comboWaits()) return;
      const names = CB ? CB.ids.filter(id => CB.sel.includes(id)).map(id => ITEM[id].n) : [], ids = addCombo(); closeSheet();
      if (!ids.length) return;
      if (cur === 'checkout') route(true);
      toast({ img: ITEM[ids[0]].img, t: `Added: ${ids.length > 1 ? ids.length + ' add-ons' : names[0]}`, s: 'Great combo! The total is updated.' });
      setTimeout(() => crew('react', pick(['Great combo!', 'Now that’s a combo!', 'Perfect together!']), { ms: 2000 }), 500);
    },
    'co-pay': el => { CO.pay = el.dataset.p; const f = $('#co'); const keep = f ? { name: f.elements.name.value, phone: f.elements.phone.value } : null; vCheckout(); if (keep) { $('#co').elements.name.value = keep.name; $('#co').elements.phone.value = keep.phone; } },
    wallet: el => { const w = el.dataset.w; if (!S.store) return needStore(() => go('checkout')); if (blocked()) return; const who = validate(w); if (who) place(w, who); },   // R1: the wallet's own sheet shows the store and total, so it pays in one tap
    'card-again': () => { const f = $('#co'); if (!f) return; ['card', 'exp', 'cvc'].forEach(n => { if (f.elements[n]) f.elements[n].value = ''; }); $$('#f-card, #f-exp, #f-cvc').forEach(x => { x.classList.remove('bad'); const e = $('.err', x); e && e.remove(); }); const d = $('#co-decline'); if (d) d.hidden = true; const i = f.elements.card; if (i) { i.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }); i.focus({ preventScroll: true }); } },
    'net-retry': () => { if (navigator.onLine) netBar(); else toast({ t: 'Still offline', s: 'Your bag is saved. Try again when you have a signal.', top: true }); },
    place: () => review(null),
    confirm: () => { const r = REV; REV = null; if (!r) return; place(r.wallet, r.who); },
    tip: el => { const p = el.dataset.p; if (p === 'none') S.tip = null; else if (p === 'other') S.tip = { amt: S.tip && S.tip.amt != null ? S.tip.amt : 0 }; else S.tip = S.tip && S.tip.p === +p ? null : { p: +p }; persist(); coTip(p === 'other'); },
    drop: el => { S.drop = el.dataset.d; persist(); $$('#co-note [data-act="drop"]').forEach(b => { const on = b.dataset.d === S.drop; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); },
    'acct-quick': el => { const o = S.orders.find(x => String(x.id) === el.dataset.id); if (!o || S.profile) return; const pts = Math.floor(o.totals.sub - o.totals.disc); S.profile = { name: o.name, phone: o.phone, points: pts }; save(); route(true); toast({ t: `Welcome, ${String(o.name).split(' ')[0]}`, s: `${pts} points added. ${R.reward} points = ${rwGift()}.` }); },
    ics: el => calendar(S.orders.find(x => String(x.id) === el.dataset.id)),
    'cancel-order': el => {
      const o = S.orders.find(x => String(x.id) === el.dataset.id); if (!o) return;
      if (!(o.hold > Date.now())) { toast({ t: 'It’s already in the kitchen', s: `Call ${STORE[o.store].n} to change it: ${STORE[o.store].ph}` }); return; }
      S.orders = S.orders.filter(x => x !== o); S.cart = clone(o.lines); S.code = o.code || ''; S.when = o.when || null;
      if (S.profile) { S.profile.points -= Math.floor(o.totals.sub - o.totals.disc); if (o.lines.some(l => l.free) || o.totals.rw) S.profile.points += R.reward; }
      S.seq = Math.max(1041, S.seq - (S.seq === o.id ? 1 : 0)); save(); go('bag');
      toast({ t: 'Order cancelled', s: 'Nothing was sent or charged. Your bag is just as you left it.' });
    },
    cheer: el => cheer(el.dataset.e, el),
    poke: el => poke(el),
    skip: el => { const o = S.orders.find(x => String(x.id) === el.dataset.id); if (!o) return; o.hold = 0; const c = orderClock(o), steps = stagesOf(o); const next = steps.find(s => s[1] > c.p + .001); const target = next ? c.start + next[1] * (o.ready - c.start) : o.ready; o.skip = (o.skip || 0) + Math.max(0, target - c.now) + 500; persist(); tick(o); },
    savefav: el => { const o = S.orders.find(x => String(x.id) === el.dataset.id); if (!o || S.favs.some(f => f.from === o.id)) return; const day = weekday(o.placed); S.favs.unshift({ id: uid(), from: o.id, name: `${day} ${wall(o.placed).h >= 16 ? 'night' : 'lunch'}`, lines: clone(o.lines).filter(l => !l.free) }); save(); el.innerHTML = ic('heart') + 'Saved to favorites'; toast({ t: 'Saved to favorites', s: 'Reorder it in one tap from Orders or the menu.' }); },
    fav: el => { const f = S.favs.find(x => x.id === el.dataset.id); if (!f) return; needStore(() => { f.lines.forEach(l => addLine({ ...clone(l), uid: undefined })); fly($('img', el.closest('.fav'))); toast({ t: `Added: ${f.name}`, s: f.lines.map(shortName).join(', '), acts: [['View bag', openBag]] }); }); },
    reorder: el => { const o = S.orders.find(x => String(x.id) === el.dataset.id); if (!o) return; needStore(() => { o.lines.filter(l => !l.free).forEach(l => addLine({ ...clone(l), uid: undefined })); const dest = el.dataset.go || 'bag'; toast({ t: dest === 'bag' ? 'Added to your bag: change anything' : 'Added to your bag', s: o.lines.map(shortName).join(', '), top: dest === 'checkout' }); if (dest === 'bag') openBag(); else { upSeen(1); go(dest); } }); },   // R1: a reorder goes straight to paying, no combo offer in between
  };
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
    const f = A[el.dataset.act]; if (!f) return;
    e.preventDefault(); f(el, e);
  });


  // ------------------------------------------------------------------ photo zoom: the 2K original, pinch / wheel / tap to zoom, drag to pan
  const Z = { el: $('#zoom'), s: 1, x: 0, y: 0, pts: new Map(), d0: 0, s0: 1 };
  function zoomSet(s, cx, cy) {
    const img = $('img', Z.el), r = Z.el.getBoundingClientRect();
    s = Math.max(1, Math.min(4, s));
    if (cx != null) { const k = s / Z.s; Z.x = cx - r.width / 2 - (cx - r.width / 2 - Z.x) * k; Z.y = cy - r.height / 2 - (cy - r.height / 2 - Z.y) * k; }
    Z.s = s; if (s === 1) { Z.x = 0; Z.y = 0; }
    const mx = (s - 1) * r.width / 2, my = (s - 1) * r.height / 2; Z.x = Math.max(-mx, Math.min(mx, Z.x)); Z.y = Math.max(-my, Math.min(my, Z.y));
    img.style.transform = `translate(${Z.x}px, ${Z.y}px) scale(${s})`; Z.el.classList.toggle('zoomed', s > 1);
  }
  function openZoom(k, name) {
    const img = $('img', Z.el); img.src = imgL(k); img.alt = name || ''; const hi = new Image(); hi.onload = () => { if (!Z.el.hidden) img.src = hi.src; }; hi.src = imgXL(k);
    Z.el.hidden = false; Z.s = 1; zoomSet(1); requestAnimationFrame(() => Z.el.classList.add('on')); $('.zoom-x', Z.el).focus({ preventScroll: true });
  }
  function closeZoom() { Z.el.classList.remove('on'); setTimeout(() => { Z.el.hidden = true; }, 250); }
  if (Z.el) {
    let moved = false, last = null;
    Z.el.addEventListener('wheel', e => { e.preventDefault(); zoomSet(Z.s * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY); }, { passive: false });
    Z.el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; Z.pts.set(e.pointerId, [e.clientX, e.clientY]); moved = false; last = [e.clientX, e.clientY]; if (Z.pts.size === 2) { const [a, b] = [...Z.pts.values()]; Z.d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); Z.s0 = Z.s; } Z.el.setPointerCapture(e.pointerId); });
    Z.el.addEventListener('pointermove', e => {
      if (!Z.pts.has(e.pointerId)) return; Z.pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (Z.pts.size === 2) { const [a, b] = [...Z.pts.values()]; zoomSet(Z.s0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / Z.d0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); moved = true; return; }
      if (Z.s > 1 && last) { const dx = e.clientX - last[0], dy = e.clientY - last[1]; if (Math.abs(dx) + Math.abs(dy) > 2) moved = true; Z.x += dx; Z.y += dy; zoomSet(Z.s); }
      last = [e.clientX, e.clientY];
    });
    const up = e => { if (!Z.pts.has(e.pointerId)) return; Z.pts.delete(e.pointerId); if (!moved && !e.target.closest('button') && Z.pts.size === 0) zoomSet(Z.s > 1 ? 1 : 2.6, e.clientX, e.clientY); last = null; };
    Z.el.addEventListener('pointerup', up); Z.el.addEventListener('pointercancel', up);
    addEventListener('keydown', e => { if (e.key === 'Escape' && !Z.el.hidden) { e.stopImmediatePropagation(); closeZoom(); } }, true);
  }

  // ------------------------------------------------------------------ logo animation: the 10 s brand film, played in about 3.6 s on the first visit
  // real seconds -> seconds on the film's timeline (monotone cubic, like the website intro)
  const WARP = [[0, .10], [.45, 1.10], [.80, 2.00], [1.24, 3.10], [1.66, 4.10], [2.10, 5.20], [2.58, 6.30], [2.88, 7.00], [3.30, 8.00], [3.62, 8.50]];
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
    const fade = () => { wrap.style.transition = 'opacity .3s'; wrap.style.opacity = 0; setTimeout(() => { wrap.remove(); html.classList.add('no-intro'); document.dispatchEvent(new Event('sp:intro-done')); }, 320); };
    const skip = $('#intro-skip'); skip.tabIndex = 0;
    skip.addEventListener('click', () => { if (done) return; done = true; seen(); fade(); });
    const fit = () => window.FILM && FILM.resize(innerWidth, innerHeight, Math.min(devicePixelRatio || 1, 2));
    try {
      // ordering comes first: if the drawings are not here quickly (slow data), skip straight to the app
      await Promise.race([(async () => { await loadScript('js/film.js?v=27'); await FILM.init(cv, '/assets/', { ext: '.webp', logo: 'img/app/logo-900.webp' }); })(), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 1400))]);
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
    const logo = new Image(); logo.src = '/assets/img/app/logo-900.webp'; logo.className = 'intro-logo'; logo.alt = '';
    Object.assign(logo.style, { width: r.w + 'px', height: r.h + 'px', transform: `translate(${r.x}px, ${r.y}px)` });
    const flood = document.createElement('div'); flood.className = 'intro-flood';
    flood.style.cssText = `left:${r.ovalX - d / 2}px;top:${r.ovalY - d / 2}px;width:${d}px;height:${d}px`;
    document.body.append(flood, logo);
    const far = Math.hypot(Math.max(r.ovalX, innerWidth - r.ovalX), Math.max(r.ovalY, innerHeight - r.ovalY));
    const go = () => {
      // the header shows the logo cropped to its artwork (289,69 to 1321,924 of the 1610 x 993 file)
      const tg = $('.ah-logo img').getBoundingClientRect(), s = tg.width / (1032 / 1610 * r.w);
      cv.style.opacity = 0; const sk = $('#intro-skip'); sk && sk.remove();
      flood.style.transition = 'transform .75s cubic-bezier(.6, 0, .2, 1)'; flood.style.transform = `scale(${far / (d / 2) * 1.08})`;
      logo.style.transition = 'transform .85s cubic-bezier(.6, 0, .2, 1) .05s';
      logo.style.transform = `translate(${tg.left - 289 / 1610 * r.w * s}px, ${tg.top - 69 / 993 * r.h * s}px) scale(${s})`;
      setTimeout(() => { wrap.remove(); html.classList.add('no-intro'); flood.style.transition = 'opacity .45s'; flood.style.opacity = 0; heroState(); }, 620);
      setTimeout(() => { logo.remove(); flood.remove(); document.dispatchEvent(new Event('sp:intro-done')); }, 1080);
    };
    logo.decode ? logo.decode().then(go, go) : go();
  }

  // ------------------------------------------------------------------ boot
  const qs = new URLSearchParams(location.search);
  const slug = x => String(x || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const linkDeal = q => { q = slug(q); if (!q) return null; return D.deals.find(d => d.id === q || slug(d.title) === q || slug(d.code) === q) || null; };
  if (qs.get('store') && STORE[qs.get('store')] && !STORE[qs.get('store')].off) { S.store = qs.get('store'); S.storeAt = Date.now(); }
  const ty = qs.get('type') || qs.get('mode'); if (ty && S.store) { S.mode = /deliver/.test(ty) && STORE[S.store].delivery !== false ? 'delivery' : 'pickup'; }
  const ld = linkDeal(qs.get('deal')); if (qs.get('deal') && !ld && D.deals[0]) setTimeout(() => toast({ t: 'That deal has ended', s: `This week: ${D.deals[0].title}`, acts: [['See deals', () => go('deals')]], ms: 7000 }), 1400); if (ld && S.store) { if (ld.kind === 'code' && ld.code) S.code = ld.code; else if (!S.cart.some(l => l.kind === 'deal' && l.id === ld.id)) addLine({ kind: 'deal', id: ld.id, cfg: dealCfg(ld.id), qty: 1 }); }
  if (qs.get('store') || ty || qs.get('deal')) { persist(); const keep = [...qs].filter(([k]) => /^utm_|^gclid$|^fbclid$/.test(k)); history.replaceState(null, '', location.pathname.replace(/\/index\.html$/, '/order') + (keep.length ? '?' + new URLSearchParams(keep) : '')); }
  renderRail();
  addEventListener('resize', (() => { let w = isWide(); return () => { if (isWide() !== w) { w = isWide(); refresh(); } else opPill(); }; })());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { [$('#op-a'), $('#op-b')].forEach(e => { e.__fit = ''; }); opPill(); });
  // the owner's headline, line and picture on the first screen
  if (heroNode && D.set.heroTitle) { const t = D.set.heroTitle.split('\n').map(x => x.trim()).filter(Boolean); $('h1', heroNode).innerHTML = t.map((x, i) => i === t.length - 1 && t.length > 1 ? `<em>${esc(x)}</em>` : esc(x)).join('<br>'); }
  if (heroNode && D.set.heroLine) $('.hero-sub', heroNode).textContent = D.set.heroLine;
  if (heroNode && D.set.heroPhoto) { const u = `${D.set.heroPhoto}?w=1100&fit=max&auto=format`; $$('source', heroNode).forEach(x => { x.srcset = u; }); $('.hero-pz', heroNode).src = u; }
  if (!fromHash() && location.pathname.replace(/\/+$/, '') === '/index.html') history.replaceState(null, '', '/order' + location.search);
  renderDot(); refresh(); route(); document.dispatchEvent(new Event('sp:intro-done'));
  window.SP_READY = 1; document.dispatchEvent(new Event('sp:app-ready'));   // the opening splash can leave now
  try { if (!sessionStorage.getItem('sp:ss')) { sessionStorage.setItem('sp:ss', '1'); track('session_start', { landing: SRC.landing || location.pathname, returning: S.orders.length > 0, signed_in: !!S.profile }); } } catch (e) { /* */ }
  // S2: keep this menu for the next visit; a visit that started from a saved copy fetches the fresh one now and uses it
  const keepCMS = d => { try { localStorage.setItem('sp-cms', JSON.stringify({ t: Date.now(), d })); } catch (e) { /* storage full: the next visit loads it */ } };
  if (window.SP_CMS && !window.SP_CMS_AT) keepCMS(window.SP_CMS);
  else if (window.SP_CMS_AT) setTimeout(() => fetch('/api/content?js=1', { cache: 'no-store' }).then(r => r.text()).then(tx => {
    const m = tx.match(/^window\.SP_CMS=([\s\S]*);$/); if (!m) return; const d = JSON.parse(m[1]); keepCMS(d);
    if (JSON.stringify(d) === JSON.stringify(window.SP_CMS)) return;
    D.apply(d); window.SP_CMS = d; refresh(); if (sheet.hidden && ['menu', 'deals', 'bag'].includes(cur)) route(true);
  }).catch(() => { /* offline: the saved menu stays */ }), 300);
  // after the opening splash (about one second, once per visit), or now when there is none
  // B3: a first visit chooses its store before anything else (the nearest one first when the phone shares its location)
  if (!S.store) afterSplash(() => { if (!S.store && sheet.hidden && cur === 'menu') openStore({ first: true }); }, 120);
  // C8: a bag from an earlier day says so once per visit, as a small note that goes away by itself
  else if (bagDay()) afterSplash(() => { if (!bagDay() || !sheet.hidden || !['menu', 'deals'].includes(cur)) return; try { if (sessionStorage.getItem('sp:bag-old')) return; sessionStorage.setItem('sp:bag-old', '1'); } catch (e) { /* */ } const t = totals(); toast({ t: `Your bag from ${bagDay()} is still here`, s: `${t.count} item${t.count > 1 ? 's' : ''} · checked against today’s menu and prices`, acts: [['View bag', openBag]], ms: 6500 }); }, 900);
  // if the phone already allows location, quietly suggest the nearest store on the first screen
  if (!S.store && navigator.permissions && navigator.geolocation) navigator.permissions.query({ name: 'geolocation' }).then(p => { if (p.state === 'granted') locate(); }).catch(() => {});
  window.__app = { get state() { return S; }, totals, unit, go, route, ready: true };
})();
