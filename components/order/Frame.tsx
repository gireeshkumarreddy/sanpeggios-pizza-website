'use client';
// The frame around every screen: the header with the store bar, the bottom tabs (phones), the category rail and the bag
// pane (desktop), the toast. The markup and ids are the ones styles/app.css and the tests use.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  S, D, R, STORE, P, money, totals, liveOrders, orderClock, fmtDay, fmtT, whenTxt, asapOK, readyAt, opensLbl, opensTxt, busyNow, pic, fromPath,
} from '@/lib/order/engine';
import { ui, hideToast, reduce } from '@/lib/order/ui';
import { fitText } from '@/lib/order/fx';
import { storeBar } from '@/lib/order/actions';
import { openAccount, openBag } from '@/lib/order/bag-actions';
import { go } from '@/lib/order/ui';
import { I, mem, today } from './bits';
import BagBody from './bag/BagBody';
import { W } from '@/lib/cms/words';

// an order already placed: on its own screens the header shows that order, locked
export const orderOnView = () => { if (ui.route.name !== 'order' && ui.route.name !== 'confirmed') return null; const id = ui.route.arg; return S.orders.find((o: any) => String(o.id) === String(id)) || null; };
const orderWhere = (o: any) => o.mode === 'delivery' ? W("Delivery to {address}", { address: o.addr }) : W("Pickup at Sanpeggio’s {store}", { store: STORE[o.store].n });

// ------------------------------------------------------------------ the store bar: "Pickup at Pelham / Ready about 6:47 PM / Change"
function StoreBar() {
  const a = useRef<HTMLElement>(null), b = useRef<HTMLSpanElement>(null), [, force] = useState(0);
  const m = ui.mounted, o = m ? orderOnView() : null, st = m ? STORE[S.store] : null, next = m && !o && liveOrders().length > 0;
  const del = S.mode === 'delivery', names = (x: any) => [x.n, x.n.replace(/ South$/, '')];
  let A: string[], B: (shownA: string) => string[];
  if (o) {
    const p = orderClock(o).p, day = fmtDay(o.ready) === 'Today' ? '' : fmtDay(o.ready) + ' ', t = day + fmtT(o.ready), od = o.mode === 'delivery', os = STORE[o.store];
    A = od ? [W("Order SP {order} · Delivery from {store}", { order: o.id, store: os.n }), W("Order SP {order} · Delivery", { order: o.id }), W("Delivery · {store}", { store: os.n }), W("Delivery")] : [W("Order SP {order} · {store}", { order: o.id, store: os.n }), W("Pickup · {store}", { store: os.n }), ...names(os)];
    const v = p >= 1 ? (od ? W("Delivered") : W("Ready since")) : od ? W("Arrives about") : W("Ready about");
    B = sa => /SP/.test(sa) ? [`${v} ${t}`, `${v.split(' ')[0]} ${t}`, t] : [W("Order SP {order} · {time}", { order: o.id, time: t }), `SP ${o.id} · ${t}`, `SP ${o.id}`];
  } else if (st) {
    A = del ? [next ? W('Next delivery from {store}', { store: st.n }) : W('Delivery from {store}', { store: st.n }), W("Delivery from {store}", { store: st.n }), W("Delivery · {store}", { store: st.n }), W("Delivery")] : [...(next ? [W("Next pickup at {store}", { store: st.n })] : []), W("Pickup at {store}", { store: st.n }), W("Pickup · {store}", { store: st.n }), ...names(st)];
    const w = whenTxt(true), sch = S.when && S.when > Date.now(), t = sch ? w : asapOK() ? fmtT(readyAt()) : opensTxt(), ol = opensLbl(), rt = fmtT(readyAt());
    B = sa => next && !/^Next/.test(sa) ? [W("Next order · {time}", { time: t }), W("Next order")] : !asapOK() && !sch ? [W("Opens at {time} · order for later", { time: ol }), W("Opens {time} · order for later", { time: ol }), W("Opens {time} · order ahead", { time: ol }), W("Opens {time}", { time: ol }), W("Order ahead")] : busyNow() && !sch ? [W("Busy · ready about {time}", { time: rt }), W("Busy · ready {time}", { time: rt }), W("Ready about {time}", { time: rt }), rt] : [w, w.replace(/ about/, ''), t];
  } else { A = [W('Choose your store'), W('Choose store')]; const k = D.stores.length; B = () => [W('{count} kitchens around Birmingham', { count: k }), W('{count} kitchens', { count: k })]; }
  const key = A.join('|') + '#' + B(A[0]).join('|');
  useLayoutEffect(() => { const sa = fitText(a.current, A); fitText(b.current, B(sa)); });
  useEffect(() => { const f = () => force(x => x + 1); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const label = o ? W("Order SP {order}: {where}. The store can’t be changed after ordering.", { order: o.id, where: orderWhere(o) }) : next ? W("Change pickup or delivery, store and time for your next order") : W("Change pickup or delivery, store and time");
  return (
    <button className={'op' + (o ? ' locked' : '')} id="op" type="button" data-act="store" aria-label={label} onClick={() => storeBar(o, true)} data-k={key}>
      <span className="op-ic" id="op-ic"><I n={o ? 'lock' : S.mode === 'delivery' ? 'moto' : 'box'} /></span>
      <span className="op-tx"><b id="op-a" ref={a}>{A[0]}</b><span id="op-b" ref={b}>{B(A[0])[0]}</span></span>
      <span className="op-ch" aria-hidden="true">{o ? '' : st ? W("Change") : W("Choose")}</span>
    </button>
  );
}

// ------------------------------------------------------------------ the bag buttons count up to the new subtotal
function useCountTo(target: number) {
  const [v, setV] = useState(target), from = useRef(target);
  useEffect(() => {
    const a = from.current; from.current = target;
    if (!target || reduce() || !a) { setV(target); return; }
    const t0 = performance.now(); let id = 0;
    const step = (now: number) => { const k = Math.min(1, (now - t0) / 450); setV(a + (target - a) * (1 - (1 - k) ** 3)); if (k < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [target]);
  return v;
}
function BagButton({ tab }: { tab?: boolean }) {
  // the same total as the bag's Checkout button and Place order (deal, rewards, delivery fee, tip and tax all in)
  const t = ui.mounted ? totals() : { count: 0, total: 0 }, shown = useCountTo(t.count ? t.total : 0);
  const label = t.count ? W("Bag, {count} item{s}, {price}", { count: t.count, s: t.count > 1 ? 's' : '', price: money(t.total) }) : W("Bag, empty");
  const inner = <><I n="bag" /><span className="bag-t">{t.count ? money(shown) : W("Bag")}</span><em className="bag-n" hidden={!t.count}>{t.count}</em></>;
  if (tab) return <a href={P('bag')} data-nav="bag" className={'tab-bag' + (t.count ? ' full' : '') + (ui.route.name === 'bag' ? ' on' : '')} id="tab-bag" aria-label={label} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); openBag(); }}>{inner}</a>;
  return <button className={'ah-bag' + (t.count ? ' full' : '')} id="ah-bag" type="button" data-act="go" data-to="bag" aria-label={label} onClick={() => go('bag')}>{inner}</button>;
}
// the red dot on More: there until catering has been seen that day
function useCaterDot() {
  const [on, setOn] = useState(false);
  useEffect(() => { const f = () => setOn(!!D.set.dotCatering && mem('sp:cater-dot') !== today()); f(); document.addEventListener('sp:cater-seen', f); return () => document.removeEventListener('sp:cater-seen', f); }, []);
  return on;
}
const NavDot = ({ on }: { on: boolean }) => <em className="nav-dot" hidden={!on}>1</em>;

export function Header() {
  const cur = ui.route.name, dot = useCaterDot(), p = ui.mounted ? S.profile : null;
  return (
    <header className="ah" id="ah">
      <a className="ah-logo" href={P('menu')} aria-label="Sanpeggio’s Pizza, menu"><img src="/assets/img/app/logo.webp" alt="Sanpeggio’s Pizza" width={181} height={150} /></a>
      <StoreBar />
      <nav className="ah-nav" aria-label="Main">{[['menu', W('Menu')], ['deals', W('Deals')], ['orders', W('Orders')], ['more', W('More')]].map(([k, n]) => <a key={k} href={P(k)} data-nav={k} className={cur === k ? 'on' : ''} {...(k === 'more' && dot ? { 'aria-label': 'More, 1 notification: catering' } : {})}>{n}{k === 'more' ? <NavDot on={dot} /> : null}</a>)}</nav>
      <button className="hbtn" type="button" data-act="search" aria-label="Search the menu" onClick={() => go('search')}><I n="search" /></button>
      <button className={'ah-pts' + (p && p.points >= R.reward ? ' ready' : '')} id="ah-pts" type="button" data-act="go" data-to="orders" hidden={!p} aria-label={p ? `${p.points} reward points${p.points >= R.reward ? ', a reward is ready' : ''}` : undefined} onClick={() => go('orders')}><img src="/assets/img/app/rewards-coin.webp" alt="" width={26} height={26} /><span>{p ? p.points : 0}</span></button>
      <button className="ah-acct" id="ah-acct" type="button" data-act="account" onClick={openAccount}><I n="user" /><span>{p ? p.name.split(' ')[0] + ' · ' + p.points + ' pts' : W("Sign in")}</span></button>
      <BagButton />
    </header>
  );
}

export function Tabs() {
  const cur = ui.route.name, dot = useCaterDot();
  const tab = (k: string, icon: string, n: string) => <a href={P(k)} data-nav={k} className={cur === k ? 'on' : ''} {...(k === 'more' && dot ? { 'aria-label': 'More, 1 notification: catering' } : {})}><I n={icon} />{n}{k === 'more' ? <NavDot on={dot} /> : null}</a>;
  return <nav className="tabs" id="tabs" aria-label="App">{tab('menu', 'slice', W('Menu'))}{tab('deals', 'tag', W('Deals'))}<BagButton tab />{tab('orders', 'rcpt', W('Orders'))}{tab('more', 'more', W('More'))}</nav>;
}

export function Rail() {
  return (
    <aside className="rail" id="rail" aria-label="Menu categories">
      <p className="k">{W("Menu")}</p>
      <a className="cat offers" href={P('menu/offers')} data-cat="offers"><span className="cat-ic" aria-hidden="true"><I n="tag" /></span>{W("Offers")}</a>
      {D.cats.map((c: any) => <a key={c.k} className="cat" href={P('menu/' + c.k)} data-cat={c.k}><img src={pic(c.img)} alt="" loading="lazy" fetchPriority="low" decoding="async" />{c.n}</a>)}
      <a className="cat" href={P('deals')}><img src={pic('pepperoni')} alt="" loading="lazy" fetchPriority="low" decoding="async" />{W("Deals")}</a>
      <a className="cat" href="/catering" data-ct><img src="/assets/img/app/spread-s.webp" alt="" loading="lazy" fetchPriority="low" decoding="async" />{W("Catering")}</a>
      <div className="rail-foot"><a href="/catering">{W("Catering")}</a> · <a href="/gift-cards">{W("Gift cards")}</a> · <a href="/locations">{W("Locations")}</a><br /><a href="/our-story">{W("Our story")}</a> · <a href="/franchise">{W("Franchise")}</a> · <a href="/join-team">{W("Careers")}</a> · <a href="/contact-us">{W("Contact")}</a></div>
    </aside>
  );
}

// desktop: the bag beside the menu
export function Pane() {
  return <aside className="pane" id="pane" aria-label="Your bag"><h2 className="disp">{W("Your bag")}</h2>{ui.mounted ? <BagBody pane /> : null}</aside>;
}

export function Toast() {
  const t = ui.toast;
  return (
    <div className={'toast' + (ui.toastOn ? ' on' : '') + (t && t.top ? ' top' : '')} id="toast" role="status" aria-live="polite">
      {t ? <>{t.img ? <img src={pic(t.img)} alt="" /> : null}<div className="grow"><b>{t.t}</b>{t.s ? <small>{t.s}</small> : null}</div>{(t.acts || []).map(([n, f], i) => <button key={i} type="button" onClick={() => { hideToast(); f(); }}>{n}</button>)}</> : null}
    </div>
  );
}
export { fromPath };
