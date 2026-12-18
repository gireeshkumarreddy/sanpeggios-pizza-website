// The store and time sheet's rules (the old SS object): find the phone's location, check a delivery address,
// and confirm the choice (the bag is checked again when the store changes).
import {
  S, D, R, ITEM, STORE, persist, nearest, asapOK, nextSlot, track, liveOrders, whenTxt, soldLines, miles, prepOf, RECHECK, setRecheck, outLine,
} from '../engine';
import { ui, closeSheet, toast, emitUI } from '../ui';
import { openBag } from '../bag-actions';
import { W } from '@/lib/cms/words';

export type StoreSt = {
  first: boolean; mode: string; store: string | null; addr: string; when: number | null; q: string; day: number; later: boolean;
  then: (() => void) | null; msg: string; err: string; errPick: boolean; errRetry?: boolean; focusWhen?: boolean; closed?: boolean; busy?: boolean; checking?: string; miles?: number;
  real?: boolean; lmap?: any; addrId?: string; addrNote?: string;   // a saved address picked here; its driver note fills the drop-off note
};
// the store sheet that is open, if any
export const openSS = (): StoreSt | null => ui.sheet && ui.sheet.kind === 'store' ? ui.sheet.props.st : null;
export const storePrep = (SS: StoreSt, st: any) => prepOf(st) + (SS.mode === 'delivery' ? R.deliveryExtra : 0);

// The phone's location (the precise one: the nearest store can be a mile or two away from the next). An ask made while one is
// out waits for that one. quiet = the app asked by itself as it opened: a "no" says nothing (the sheet offers ZIP and city),
// and a store already being chosen in the sheet is left alone.
let asking: { cbs: (() => void)[]; loud: boolean } | null = null;
export function locate(cb?: () => void, o: { quiet?: boolean } = {}) {
  if (!navigator.geolocation) { if (!o.quiet) toast({ t: W('Location isn’t available'), s: W('Search by city or ZIP instead.') }); return; }
  const SS0 = openSS(); if (SS0) { SS0.busy = true; emitUI(); }
  if (asking) { if (cb) asking.cbs.push(cb); if (!o.quiet) asking.loud = true; return; }
  const me = asking = { cbs: cb ? [cb] : [], loud: !o.quiet };
  navigator.geolocation.getCurrentPosition(p => {
    asking = null;
    S.loc = { lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4) }; S.locFrom = 'gps'; S.locRough = p.coords.accuracy > 1000; persist();
    const SS = openSS(); if (SS) { SS.busy = false; if (me.loud || SS.first) SS.store = nearest(); } emitUI(); me.cbs.forEach(f => f());
  }, () => { asking = null; const SS = openSS(); if (SS) { SS.busy = false; emitUI(); } if (me.loud) toast({ t: W('Location is off'), s: W('Search by city, ZIP or store name instead.') }); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}

// a delivery address is looked up first: there has to be such an address, inside the delivery distance of a kitchen;
// the nearest kitchen that delivers is the one that cooks it
// addresses already found on this phone are not looked up again
const GEO = 'sp:geo', geoKey = (q: string) => q.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const geoGet = (q: string) => { try { return (JSON.parse(localStorage.getItem(GEO) || '{}') || {})[geoKey(q)] || null; } catch (e) { return null; } };
const geoPut = (q: string, r: any) => { try { const m = JSON.parse(localStorage.getItem(GEO) || '{}') || {}; m[geoKey(q)] = { address: r.address, lat: r.lat, lon: r.lon, t: Date.now() }; const ks = Object.keys(m).sort((a, b) => m[b].t - m[a].t); ks.slice(25).forEach(k => delete m[k]); localStorage.setItem(GEO, JSON.stringify(m)); } catch (e) { /* only a head start */ } };
export async function checkAddr(SS: StoreSt) {
  const q = SS.addr.trim(); SS.checking = q; SS.err = ''; SS.errRetry = false; emitUI();
  let r: any = geoGet(q); if (r) r = { ok: true, ...r };
  if (!r) {   // the address finder gets 5 seconds at most
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 5000);
    try { r = await (await fetch('/api/geo?q=' + encodeURIComponent(q), { signal: ac.signal })).json(); } catch (e) { r = { ok: false, down: true }; } finally { clearTimeout(tm); }
    if (r && r.ok) geoPut(q, r);
  }
  if (SS.checking === q) SS.checking = '';
  if (SS.closed || SS.mode !== 'delivery' || SS.addr.trim() !== q) { emitUI(); return; }
  if (r.down) { SS.err = W('We couldn’t check that address just now. Please try again.'); SS.errRetry = true; SS.errPick = true; emitUI(); return; }
  if (!r.ok) { SS.err = W('We could not find that address. Add the house number, the street and the city.'); SS.errPick = false; emitUI(); return; }
  const max = R.deliveryMiles || 5, near = D.stores.filter((x: any) => x.delivery !== false && !x.paused && x.lat).map((x: any) => ({ x, d: miles(r, x) })).sort((a: any, b: any) => a.d - b.d)[0];
  if (!near || near.d > max) { SS.err = near ? W('{address} is {miles} miles from our nearest kitchen ({store}). We deliver up to {max} miles.', { address: r.address, miles: near.d.toFixed(1), store: near.x.n, max }) : W('None of our kitchens delivers there.'); SS.errPick = true; emitUI(); return; }
  SS.addr = r.address; SS.store = near.x.id; SS.miles = near.d; S.loc = { lat: +r.lat.toFixed(3), lon: +r.lon.toFixed(3) }; confirmStore(SS, true);
}

export function confirmStore(SS: StoreSt, checked?: boolean) {
  if (!SS || SS.closed || !SS.store || !STORE[SS.store]) return;
  if (SS.mode === 'delivery' && checked !== true) { checkAddr(SS); return; }
  const first = !S.store, was = S.store, view = ui.route.name;
  S.mode = SS.mode; S.store = SS.store; S.addr = SS.addr.trim(); S.addrId = SS.mode === 'delivery' ? SS.addrId || '' : ''; if (S.addrId && SS.addrNote && !(S.note || '').trim()) S.note = SS.addrNote; S.when = SS.when; S.storeAt = Date.now();
  if (!S.when && !asapOK()) S.when = nextSlot() || null;
  track('store_confirmed', { first, how: S.locFrom || 'list', switched: !!(was && was !== S.store) });
  const then = SS.then; if (was && was !== S.store && S.cart.length) setRecheck({ from: was, fromN: STORE[was] ? STORE[was].n : '', to: S.store }); persist(); closeSheet(); emitUI();
  const lv = liveOrders()[0]; const nm = STORE[S.store].n, far = S.mode === 'delivery' && SS.miles != null ? SS.miles.toFixed(1) : '';
  toast({ t: S.mode === 'delivery' ? (far ? W(lv ? 'Next order: delivery from {store}, {miles} mi away' : 'Delivery from {store}, {miles} mi away', { store: nm, miles: far }) : W(lv ? 'Next order: delivery from {store}' : 'Delivery from {store}', { store: nm })) : W(lv ? 'Next order: pickup at {store}' : 'Pickup at {store}', { store: nm }),
    s: lv ? W('Order SP {order} stays at {store}.', { order: lv.id, store: STORE[lv.store].n }) : S.mode === 'delivery' ? W('To {address}', { address: S.addr }) : whenTxt(false), ms: lv ? 3600 : 3200 });
  if (RECHECK && RECHECK.to === S.store && RECHECK.from === was) { const sold = soldLines(); setTimeout(() => toast({ t: W('Your bag is checked for {store}', { store: STORE[S.store].n }), s: sold.length ? (sold.length > 1 ? W('{items} can’t be ordered there today.', { items: sold.map((l: any) => ITEM[l.id].n).join(', ') }) : `${ITEM[sold[0].id].n} ${outLine(ITEM[sold[0].id])}.`) : W('All {count} items are available, same prices.', { count: S.cart.reduce((a: number, l: any) => a + l.qty, 0) }), acts: view === 'bag' ? [] : [[W('View bag'), openBag]], ms: 5200 }), 450); }
  if (view === 'menu' && first) scrollTo({ top: 0 });
  if (then) setTimeout(then, 350);
}
