// The dish, deal, store and builder sheets: what opens them. Each opens a sheet from components/order/sheets
// (or the builder screen) with the same behaviour as openItem, openSimple, openDeal, addDeal, openStore, openBuilder,
// openCater and openZoom in the old site/js/app.js. The open sheet's working state (the old IS, SI, DS, SS, UP and CB)
// travels with the sheet as its "st" prop; the builder's (the old B) is kept in dish/build.ts.
import {
  S, D, ITEM, DEAL, keepCode, tryCode, lineFits, dealStop, pic, clone, track, combosFor, pizzaCfg, simpleCfg, needs, askFor, lineTitle, upSeen, save, addLine, totals, money, dealDesc, nearest, here, breadAns, out,
  STORE, dist, liveOrders,
 mealClash,
} from './engine';
import { ruleItems, ruleDeals } from './deal-rules';
import { openSheet, closeSheet, go, toast, sheetOpen, reduce } from './ui';
import { crew, fly } from './fx';
import { needStore } from './actions';
import { openBag } from './bag-actions';
import { type Combo, comboSay, comboWaits, addCombo, comboName } from './dish/combo';
import { BLD } from './dish/build';
import { railOn, sheetUp, sheetHas, replay } from './dish/util';
import { locate } from './dish/store';
import { showZoom } from '@/components/order/sheets/ZoomSheet';
import { W } from '@/lib/cms/words';

// the deal sheet that is open: its parts and add-ons go into the bag with "Add deal"
const OPEN: { DS: any } = { DS: null };

// ------------------------------------------------------------------ dishes
export function openItem(id: string, editUid?: string | null) {
  const it = ITEM[id]; if (!it) return;
  // sold out today, or not made at this store: it stays on the menu, and opens the dishes to have instead
  if (!editUid && it.id !== 'byo' && out(it)) { track('sold_out_viewed', { item_id: id }); return openSheet('sold', { id }, { label: W("{item} is sold out", { item: it.n }), cls: 'sold-sh' }); }
  if (!editUid) track('item_viewed', { item_id: id });
  const l = editUid ? S.cart.find((x: any) => x.uid === editUid) : null; railOn(D.mcat(it));
  const cb: Combo | null = l || it.id === 'byo' ? null : { ids: combosFor([id]), sel: [] };
  let st: any = null;
  // after the sheet has slid up, so the chef stands on it; not if it was closed already
  if (!l) setTimeout(() => { if (sheetUp() && (!st || sheetHas(st)) && !comboSay(st && st.cb, D.set.chefs ? it.chef : '')) crew('choose', id, it.n); }, it.id === 'byo' ? 600 : 520);
  if (it.id === 'byo') return openBuilder({ id, cfg: l && l.cfg, editUid, qty: l && l.qty });
  if (it.kind === 'simple') { st = simpleSheet(it, l, cb); return; }
  st = { it, cfg: l ? clone(l.cfg) : pizzaCfg(it), qty: l ? l.qty : 1, editUid: l ? l.uid : null, cb, n: 0 };
  openSheet('item', { st }, { full: true, label: it.n });
}
// pre: a deal's dish (12 pc wings for BOGOWINGS), its size and how many, still waiting for the customer's flavour
function simpleSheet(it: any, l: any, cb: Combo | null, pre?: { sel?: any; qty?: number }) {
  if (!l) track('item_viewed', { item_id: it.id });
  const cfg = l ? clone(l.cfg) : simpleCfg(it); if (pre && pre.sel) Object.assign(cfg.sel, pre.sel);
  const st = { it, cfg, qty: l ? l.qty : pre && pre.qty || 1, editUid: l ? l.uid : null, need: new Set<string>(l ? [] : needs(it).map((g: any) => g.k)), cb };
  openSheet('simple', { st }, { full: true, label: it.n });
  // every flavour's photo, fetched quietly once the sheet is up, so switching flavour is instant
  const fl = D.flavImg && D.flavImg[it.id]; if (fl) setTimeout(() => Object.values<string>(fl).forEach(k => { const im = new Image(); im.src = pic(k, '-l'); }), 400);
  return st;
}
export function openSimple(it: any, l?: any, editUid?: string) {
  const line = l || (editUid ? S.cart.find((x: any) => x.uid === editUid) : null);
  return simpleSheet(it, line, line ? null : { ids: combosFor([it.id]), sel: [] });
}

// ------------------------------------------------------------------ deals: the ads from sanpeggiopizza.com/offers, each with a one-tap action
export function openDeal(id: string, editUid?: string | null, promo?: boolean) {
  if (!editUid) track('item_viewed', { item_id: id, item_kind: 'deal' });
  const d = DEAL[id]; if (!d) return;
  const l = editUid ? S.cart.find((x: any) => x.uid === editUid) : null;
  const st = { d, cfg: l ? clone(l.cfg) : dealCfg(id), editUid: editUid || null, promo: !!promo, cb: (!editUid && !d.promo && !d.dine && !promo ? { ids: combosFor([id]), sel: [] } : null) as Combo | null };
  OPEN.DS = st;
  openSheet('deal', { st }, { full: !promo, label: d.title, ...(promo ? { cls: 'promo' } : {}), onClose: () => { if (OPEN.DS === st) OPEN.DS = null; } });
  if (st.cb) setTimeout(() => { if (sheetUp() && OPEN.DS === st) comboSay(st.cb); }, 520);
}
export function addDeal(id: string, from?: Element | null) {
  const d = DEAL[id]; if (!d) return;
  if (d.dine) { openDeal(id); return; }
  const ds = OPEN.DS && OPEN.DS.d.id === id ? OPEN.DS : null;
  // a meal deal is added only once every choice is made (the soda, the wing flavour, the side): from a card, its sheet opens
  if (!d.promo) { const miss = dealNeeds(d, ds ? ds.cfg : dealCfg(id)); if (miss) { if (ds) askPart(d, miss); else openDeal(id); return; } }
  needStore(() => {
    if (d.promo) {
      const rule = D.promos[d.id];
      // what is still missing in the bag for the deal goes in: what has to be bought, then what gets cheaper;
      // a dish with a flavour or soda to choose is not given one: its sheet opens with the deal's size and count, the code kept
      let ask: any = null;
      (d.adds || []).forEach(([iid, n, sel]: [string, number, any], i: number) => {
        const it = ITEM[iid], keys: string[] = rule && rule.kind === 'bogo' ? (i ? rule.get : rule.buy) : [iid];
        const have = S.cart.filter((l: any) => !l.free && lineFits(l, keys)).reduce((a: number, l: any) => a + l.qty, 0);
        if (have >= n) return;
        if (it.kind === 'simple' && needs(it).length) { if (!ask) ask = { it, qty: n - have, sel }; return; }
        addLine(it.kind === 'simple' ? { kind: 'simple', id: iid, cfg: { sel: { ...simpleCfg(it).sel, ...(sel || {}) } }, qty: n - have } : { kind: it.kind, id: iid, cfg: pizzaCfg(it, sel ? sel.size : undefined), qty: n - have });
      });
      if (d.code) keepCode(d.code);
      if (ask) {
        save(); simpleSheet(ask.it, null, null, { sel: ask.sel, qty: ask.qty });
        const g = needs(ask.it)[0];
        setTimeout(() => toast({ img: ask.it.img, t: askFor(g), s: `${ask.qty > 1 ? ask.qty + ' × ' : ''}${ask.it.n} for ${d.code || d.title}${d.code ? W(", saved on your bag") : ''}.`, ms: 3600, top: true }), 380);
        return;
      }
      // a code for a meal deal: that deal opens, so the customer can make its choices and add it (the code waits on the bag)
      const md = rule && !d.adds && !S.cart.some((l: any) => lineFits(l, ruleItems(rule))) ? ruleDeals(rule).map((k: string) => DEAL[k.slice(5)]).find((x: any) => x && !x.off && !x.dine && here(x)) : null;
      if (md) {
        save(); openDeal(md.id);
        setTimeout(() => toast({ img: md.img, t: d.code ? W("{item} is saved on your bag", { item: d.code }) : d.title, s: W("Make your choices, then add {deal}.", { deal: md.title }), ms: 3600, top: true }), 380);
        return;
      }
      save(); closeSheet(); fly(from); setTimeout(() => crew('deal', id), 420);
      const t = totals(), on = t.deals.some((x: any) => x.id === d.id), x = tryCode(d.code || '#' + d.id), name = d.code || d.title;
      const later = /^works/.test(x.msg), acts: any[] = !x.ok && rule && rule.kind === 'delivery' && S.mode !== 'delivery' ? [[W("Switch to delivery"), () => openStore({ mode: 'delivery' })]]
        : later ? [[W("Change time"), () => openStore({ focusWhen: true })]] : !S.cart.length || (!x.ok && !d.adds) ? [[W("See the menu"), () => go('menu')]] : [[W('View bag'), openBag]];
      toast({ img: d.img, t: on ? `${name} applied` : d.code ? W("{item} is saved on your bag", { item: name }) : name, s: on ? (d.code ? W("{deal} · you save {price}", { deal: d.title, price: money(t.save) }) : W("You save {price}", { price: money(t.save) })) : !x.ok ? `It ${x.msg}.${d.code || later ? '' : (" " + W("Your bag uses it by itself."))}` : W("{code} saves you more, so we kept it", { code: t.code }), acts });
      return;
    }
    if (ds && !ds.editUid && comboWaits(ds.cb)) return;
    // one offer per order: a second meal deal can take the place of the one in the bag (G)
    const clash = mealClash(id, ds && ds.editUid ? ds.editUid : undefined);
    if (clash) { const swap = () => { S.cart = S.cart.filter((x: any) => x.uid !== clash.uid); save(); addDeal(id, from); }; toast({ img: d.img, t: W("One offer per order"), s: W("{deal} is already in your bag. Swap it for {other}?", { deal: DEAL[clash.id].title, other: d.title }), acts: [[W("Swap"), swap]], ms: 8000, top: true }); return; }
    const l = { kind: 'deal', id, cfg: ds ? clone(ds.cfg) : dealCfg(id), qty: 1 };
    if (ds && ds.editUid) { const i = S.cart.findIndex((x: any) => x.uid === ds.editUid); if (i >= 0) S.cart[i] = { ...l, uid: ds.editUid }; save(); closeSheet(); return; }
    const dl = addLine(l), extra = ds ? addCombo(ds.cb) : []; fly(from || document.querySelector('#sheet .ad-big')); closeSheet();
    setTimeout(() => extra.length ? crew('react', W("Great combo! It’s all in your bag.")) : crew('deal', id), 420);
    const no = dealStop(d);
    toast({ img: d.img, t: W("Added: {item}", { item: comboName(d.title, extra) }), s: no ? `It ${no}.` : dealDesc(l), acts: [no ? [W("Change time"), () => openStore({ focusWhen: true })] : [W("Customize"), () => openDeal(id, dl.uid)]] });
  });
}

// ------------------------------------------------------------------ store and time
export function openStore(o: any = {}) {
  const st: any = { first: !!o.first && !S.store, mode: S.mode, store: (o.store && STORE[o.store] ? o.store : '') || S.store || nearest(), addr: S.addr || '', addrId: S.addrId || '', addrNote: '', when: S.when && S.when > Date.now() ? S.when : null, q: '', day: 0, later: !!(S.when && S.when > Date.now()), then: o.then || null, msg: o.msg || '', err: '', errPick: false, focusWhen: !!o.focusWhen };
  if (o.mode) st.mode = o.mode;
  openSheet('store', { st }, { cls: 'tall', label: W("Choose pickup or delivery, store and time"), focus: o.focusWhen ? '#ss-when' : '.sh-x', onClose: () => { st.closed = true; } });
  if (st.first) locateIfAllowed();
}
// if the phone already allows location, the nearest store is found quietly (a first visit)
export function locateIfAllowed() {
  try { if (!S.store && navigator.permissions && navigator.geolocation) navigator.permissions.query({ name: 'geolocation' as PermissionName }).then(p => { if (p.state === 'granted' && !S.loc) locate(); }).catch(() => { /* */ }); } catch (e) { /* */ }
}
export { locate };
// The app asks for the phone's location as soon as it opens: the browser's own question shows (once; a phone that already said
// yes is located quietly, one that said no is not asked again). A store chosen earlier stays chosen, but when another store is
// clearly closer for pickup, the customer hears it once per visit, with a button that opens the store sheet on that store.
export function askLocation() {
  try {
    if (!navigator.geolocation) return;
    const go = () => locate(suggestCloser, { quiet: true });
    if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'geolocation' as PermissionName }).then(p => { if (p.state !== 'denied') go(); }).catch(go);
    else go();
  } catch (e) { /* the store sheet still has ZIP and city */ }
}
function suggestCloser() {
  if (!S.store || !STORE[S.store] || S.mode !== 'pickup' || !S.loc || sheetOpen() || liveOrders().length) return;
  const n = nearest(); if (!n || n === S.store || !STORE[n] || STORE[n].off || STORE[n].paused) return;
  const near = dist(STORE[n]), now = dist(STORE[S.store]); if (!(now - near >= 0.5)) return;
  try { if (sessionStorage.getItem('sp:closer')) return; sessionStorage.setItem('sp:closer', '1'); } catch (e) { /* */ }
  toast({ t: W("{store} is closer to you", { store: STORE[n].n }), s: W("{miles} mi away. Your pickup is set for {current}.", { miles: near.toFixed(1), current: STORE[S.store].n }), acts: [[W("Switch"), () => openStore({ store: n })]], ms: 9000 });
}

// ------------------------------------------------------------------ the builder (a screen of its own)
export function openBuilder(o: any = {}) {
  if (!o.editUid) track('item_viewed', { item_id: 'byo' });
  const it = ITEM[o.id || 'byo'];
  BLD.B = { id: it.id, cfg: o.cfg ? clone(o.cfg) : pizzaCfg(it), editUid: o.editUid || null, qty: o.qty || 1, step: o.step ?? (it.kind === 'pizza' ? 4 : 0), place: 'whole', cb: o.editUid ? null : { ids: combosFor([it.id]), sel: o.sel || [] } };
  closeSheet('nav'); go('build');
}

// ------------------------------------------------------------------ catering pop-up, photo zoom
export function openCater() { openSheet('cater', {}, { label: W("Catering"), cls: 'promo cater' }); }
export function openZoom(k: string, name: string) { showZoom(k, name); }

// pictures and button words of a deal card (the ad artwork, or the dish photo when there is none)
// a deal saved without a picture gets a drawn card instead (never a broken image)
export const hasAd = (d: any) => !!(d && (d.ad || d.img));
export const adSrc = (d: any, big?: boolean) => !d.ad ? pic(d.img) : d.ad.startsWith('u:') ? D.pic(d.ad, big ? '-l' : '') : `/assets/img/ads/${d.ad}${big ? '' : '-s'}.webp`;
export const dealAct = (d: any) => d.dine ? W('Details') : d.promo ? (d.code ? W('Use code') : W('Use deal')) : W('Add deal');

// the parts a deal starts with (Family night: Super Duper, a pepperoni pizza and Coca-Cola), changed in the deal sheet
// the 2-litre flavours are the 2-litre soda's own (so the CMS list is the one list)
export const SODA_LIST = ['Coca-Cola', 'Diet Coke', 'Coke Zero', 'Sprite', 'Pibb Extra', 'Minute Maid Lemonade'];
export const SODAS = () => { const g = ITEM['two-litre'] && ITEM['two-litre'].groups && ITEM['two-litre'].groups.find((x: any) => x.k === 'flav'); return g ? g.ch.map((x: any) => x.n) : SODA_LIST; };
// the toppings a built-in deal's pizzas start with (2 large 2-topping pizzas: pepperoni and sausage, pepperoni and mushrooms)
export const DEF: Record<string, any[]> = { family: [null, ['Pepperoni'], null], duo: [['Pepperoni', 'Sausage'], ['Pepperoni', 'Mushrooms']] };
export const FLAVS = () => { const g = ITEM.wings && ITEM.wings.groups.find((x: any) => x.k === 'flav'); return g ? g.ch.map((x: any) => x.n) : ['Mild Buffalo']; };
// a combo's pizzas start as cheese pizzas; nothing else is chosen for the customer: the house pizza, the soda, the wing
// flavour, the side and the breadsticks wait for their pick (a list of the deal's own with one answer it must have is that answer)
export const dealCfg = (id: string) => { const d = DEAL[id] || {}, def = DEF[id], ps = d.parts || []; return { p: ps.map((p: any, i: number) => p.kind === 'top1' || p.kind === 'top2' ? (def && Array.isArray(def[i]) ? clone(def[i]) : []) : p.kind === 'side' ? {} : p.kind === 'group' ? { g: p.one && p.ch.length === 1 ? [p.ch[0].k] : [] } : p.kind === 'own' ? (p.ch.length === 1 && !p.opt ? { c: 0 } : {}) : '') }; };
// the first choice of a meal deal still to make: its place in the deal and what to ask for ("a soda")
export function dealNeeds(d: any, cfg: any): { i: number; t: string } | null {
  const p = (cfg && cfg.p) || [];
  for (let i = 0; i < (d.parts || []).length; i++) {
    const x = d.parts[i], v = p[i];
    if (x.kind === 'spec' && !(ITEM[v] && here(ITEM[v]))) return { i, t: W("a pizza") };
    if (x.kind === 'soda' && !v) return { i, t: W("a soda") };
    if (x.kind === 'flav' && !v) return { i, t: W("a flavour") };
    if (x.kind === 'bread' && !breadAns(v)) return { i, t: W("breadsticks or none") };
    if (x.kind === 'side') { const sd = D.SIDES.find((s: any) => s.k === (v || {}).k); if (!(v || {}).k) return { i, t: W("a side") }; if (sd && sd.wings && !v.f) return { i, t: W("a wing flavour") }; }
    if (x.kind === 'group' && (x.one || x.min) && x.ch.some((c: any) => !out(c)) && !D.dealPicks(d, x, v).some((y: any) => !out(y.c))) return { i, t: x.n.toLowerCase() };
    if (x.kind === 'own') { const c = (v || {}).c; if (c == null) return { i, t: x.n.toLowerCase() }; const ch = x.ch[c]; if (ch && ch.then && !v.f) return { i, t: ch.then === 'soda' ? W("a soda") : W("a flavour") }; }
  }
  return null;
}
// the open deal sheet shows the customer the choice still to make
function askPart(d: any, miss: { i: number; t: string }) {
  const el = document.querySelector(`#sheet .grp[data-part="${miss.i}"]`);
  if (el) { replay(el, 'ask'); el.scrollIntoView({ block: 'center', behavior: reduce() ? 'auto' : 'smooth' }); }
  toast({ img: d.img, t: W("Choose {what}", { what: miss.t }), s: d.title, ms: 2400, top: true });
}

// at checkout, once per order: a panel over half the screen with what goes with the bag, one tap to add it
export function offerCombo() {
  if (!D.set.checkoutCombo || upSeen(undefined) || !S.cart.length || sheetOpen()) return;
  const ids = combosFor(S.cart.filter((l: any) => l.kind !== 'fixed').map((l: any) => l.id), 3); if (!ids.length) return;
  upSeen(1);
  const first = S.cart.find((l: any) => l.kind === 'pizza' || l.kind === 'byo' || l.kind === 'deal') || S.cart[0];
  const name = first.kind === 'deal' ? DEAL[first.id].title : first.id === 'byo' ? 'pizza' : lineTitle(first);
  openSheet('up', { st: { name, cb: { ids, sel: [] } } }, { cls: 'up', label: W("Make it a combo"), focus: '#up-add' });
}
