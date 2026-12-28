'use client';
import type { CSSProperties } from 'react';
// A deal: the ad artwork, what it is, its parts to choose (any pizza on the menu, toppings, the soda, the wings flavour, the side,
// breadsticks or not, the deal's own lists), nothing chosen for the customer,
// the combo row and the Add deal button; a code deal adds its code, a dine-in deal only explains itself.
// The old openDeal / dealFoot; addDeal is in lib/order/dish-actions.ts.
import { D, ITEM, money, unit, here, out, dealStop, breadAns, pizzaCfg } from '@/lib/order/engine';
import { PizzaArt } from '../dish/PizzaArt';
import { dropTops, type Art } from '@/lib/order/dish/build';
import { whenTxt, modesTxt } from '@/lib/cms/deal';
import { closeSheet, emitUI } from '@/lib/order/ui';
import { addDeal, adSrc, hasAd, SODAS, FLAVS, dealNeeds } from '@/lib/order/dish-actions';
import { comboSum } from '@/lib/order/dish/combo';
import { I } from '../bits';
import { Head, ComboRow, SharpImg, ReqNote } from '../dish/parts';
import { W } from '@/lib/cms/words';

const TopOpts = () => <><option value="">{W("Cheese")}</option>{D.tops.filter((t: any) => t.byo).map((t: any) => <option key={t.k} value={t.n}>{t.n}</option>)}</>;
const PLACE: Record<string, string> = { left: 'Left half', whole: 'Whole pizza', right: 'Right half' };
// "required" next to a choice still to make, and a tick once it is made (as on the stores' Toast site)
const Req = ({ ok }: { ok: boolean }) => ok ? <em className="req ok"><I n="check" />{W("Chosen")}</em> : <em className="req">{W("Required")}</em>;

// which half the next topping goes on, the toppings, and what is where
type Top = { k: string; n: string; so?: boolean; add?: string };
function Halves({ DS, i, list, sel, put, half = true, max = 0, act = 'xt', label }: { DS: any; i: number; list: Top[]; sel: string[]; put: (a: string[]) => void; half?: boolean; max?: number; act?: string; label: string }) {
  const at: string = (half && DS.xw && DS.xw[i]) || 'whole', where = (k: string) => { const e = sel.find(x => D.xPart(x)[0] === k); return e ? D.xPart(e)[1] : null; }, full = max > 0 && sel.length >= max;
  const flip = (k: string) => { const was = where(k), a = sel.filter(x => D.xPart(x)[0] !== k); if (was !== at) a.push(at === 'whole' ? k : k + '|' + at); put(a); };
  const name = (k: string) => (list.find(t => t.k === k) || { n: k }).n;
  const sum = ['whole', 'left', 'right'].map(w => { const n = sel.filter(x => D.xPart(x)[1] === w).map(x => name(D.xPart(x)[0])); return n.length ? [w, n.join(', ')] : null; }).filter(Boolean) as string[][];
  return <>
    {half ? <div className="seg xt-at" role="radiogroup" aria-label="Where the next extra topping goes" style={{ '--n': 3, '--at': ['left', 'whole', 'right'].indexOf(at) } as CSSProperties}>{['left', 'whole', 'right'].map(w => <button key={w} type="button" role="radio" aria-checked={at === w} data-act={act + '-at'} data-i={i} data-w={w} onClick={() => { DS.xw = { ...(DS.xw || {}), [i]: w }; emitUI(); }}><span className={'hf ' + w} aria-hidden="true" />{w === 'whole' ? W("Whole") : PLACE[w]}</button>)}</div> : null}
    <div className="chips" role="group" aria-label={half ? `${label} on the ${at === 'whole' ? 'whole pizza' : PLACE[at].toLowerCase()}` : label}>{list.map(t => { const w = where(t.k), there = !!w && w !== at, so = !!t.so && !w; return <button key={t.k} type="button" disabled={so || (full && !w)} className={'chip' + (there ? ' there' : '') + (so ? ' sold' : '')} aria-pressed={w === at} data-act={act} data-i={i} data-k={t.k} data-w={w || ''} onClick={() => flip(t.k)}>{t.n}{so ? <small>{W("Sold out")}</small> : there ? <small>{w === 'whole' ? W("Whole") : PLACE[w!].split(' ')[0]}</small> : t.add ? <small>{t.add}</small> : null}</button>; })}</div>
    {half && sum.length ? <p className="xt-sum">{sum.map(([w, n]) => <span key={w}><b>{W(PLACE[w])}:</b> {n}</span>)}</p> : null}
  </>;
}
// a deal's pizza can take extra toppings at the deal's pizza size, on the whole pizza or on one half at half the price
// (cfg.x: the pizza's place in the deal -> "topping", "topping|left", "topping|right"); the switch says where the next one goes
function XTops({ DS, i }: { DS: any; i: number }) {
  const sz = D.dealSize(DS.d), xs = DS.cfg.x = DS.cfg.x || {}, sel: string[] = xs[i] || [], open = !!(DS.xo && DS.xo[i]) || sel.length > 0;
  const has = (k: string) => sel.some(x => D.xPart(x)[0] === k), cost = sel.reduce((n, x) => n + D.topP(sz, D.xPart(x)[1], D.xPart(x)[0]), 0);
  const list = D.tops.filter((t: any) => t.byo && (D.topOK(t.k, sz) || has(t.k))).map((t: any) => ({ k: t.k, n: t.n, so: out(t) }));
  return <div className="xtops">
    <button type="button" className="xt-open" aria-expanded={open} data-act="xt-open" data-i={i} onClick={() => { DS.xo = { ...(DS.xo || {}), [i]: !open || !!sel.length }; emitUI(); }}>
      <span>{sel.length ? W("{count} extra topping{s}", { count: sel.length, s: sel.length > 1 ? 's' : '' }) : W("Add toppings")}</span><small>{sel.length ? '+' + money(cost) : `+${money(D.byo.top[sz])} each, ${money(D.topP(sz, 'left'))} on a half`}</small></button>
    {open ? <Halves DS={DS} i={i} list={list} sel={sel} label="Extra toppings" put={a => { if (a.length) xs[i] = a; else delete xs[i]; emitUI(); }} /> : null}
  </div>;
}

// a combo pizza's crust (thin crust on the large and X-large) and extra cheese, at the combo's pizza size
function PizzaOpts({ DS, i }: { DS: any; i: number }) {
  const sz = D.dealSize(DS.d), c = DS.cfg, crs = D.crusts.filter((x: any) => D.crustOK(x, null, sz) && !x.noDeal), dc = D.defCrust(null, sz), cur = (c.c && c.c[i]) || dc, xc = !!(c.xc && c.xc[i]);
  const setCrust = (k: string) => { c.c = { ...(c.c || {}) }; if (k === dc) delete c.c[i]; else c.c[i] = k; emitUI(); };
  return <>
    {crs.length > 1 ? <div className="chips" role="radiogroup" aria-label="Crust" style={{ marginTop: 8 }}>{crs.map((x: any) => <button key={x.k} type="button" className="chip" role="radio" aria-checked={cur === x.k} data-act="ds-crust" data-i={i} data-k={x.k} onClick={() => setCrust(x.k)}>{x.n}{D.crustAdd(x, null) ? <small>+{money(D.crustAdd(x, null))}</small> : null}</button>)}</div> : null}
    <button type="button" className="opt" role="checkbox" aria-checked={xc} data-act="ds-xc" data-i={i} style={{ marginTop: 8 }} onClick={() => { c.xc = { ...(c.xc || {}) }; if (xc) delete c.xc[i]; else c.xc[i] = true; emitUI(); }}><span className="box"><I n="check" /></span>{W("Extra cheese")}<em>+{money(D.byo.xcheese[sz])}</em></button>
  </>;
}
// a deal's pizza drawn from its choices (the drawing the builder and the pizza sheet use): plain cheese until a pizza or a topping
// is chosen, then its toppings drop on, and each extra topping drops on, on the whole pizza or its half, as it is picked
function DealPizza({ DS, i, x }: { DS: any; i: number; x: any }) {
  const sz = D.dealSize(DS.d), c = DS.cfg, v = c.p[i], it = (x.kind === 'spec' && ITEM[v]) || ITEM.byo;
  if (!it) return null;
  const cfg: any = { ...pizzaCfg(it, sz), crust: (c.c && c.c[i]) || D.defCrust(null, sz) };
  if (x.kind === 'spec' && !ITEM[v]) cfg.tops = {};
  if (x.kind !== 'spec') { cfg.tops = {}; (Array.isArray(v) ? v : []).forEach((n: string) => { const t = D.tops.find((y: any) => y.n === n); if (t) cfg.tops[t.k] = { w: 'whole', x: cfg.tops[t.k] ? 2 : 1 }; }); }
  ((c.x && c.x[i]) || []).forEach((e: string) => { const [k, w] = D.xPart(e), had = cfg.tops[k]; cfg.tops[k] = !had ? { w, x: 1 } : had.w === w ? { ...had, x: 2 } : had; });
  if (c.xc && c.xc[i]) cfg.cheese = 'Extra';
  const all: Record<number, Art & { sig?: string }> = (DS.art = DS.art || {}), sig = JSON.stringify([cfg.tops, cfg.cheese, cfg.crust]);
  let A = all[i];
  if (!A) { A = all[i] = { cfg, step: 4, sig }; dropTops(A, new Set(Object.keys(cfg.tops))); }
  else if (A.sig !== sig) { const was = A.cfg.tops || {}; dropTops(A, new Set(Object.keys(cfg.tops).filter(k => JSON.stringify(was[k]) !== JSON.stringify(cfg.tops[k])))); A.cfg = cfg; A.sig = sig; }
  return <PizzaArt B={A} className="ds-pz" style={{ '--pz': '148px' } as CSSProperties} />;
}
// a flavour to choose, nothing chosen at first: "Select flavour" / "Select soda"
function FlavPick({ list, v, label, act, i, set }: { list: string[]; v: string; label: string; act: string; i: number; set: (f: string) => void }) {
  return <label className="field pick"><span className="sr">{label}</span><select data-act={act} data-i={i} value={v || ''} aria-required="true" onChange={e => set(e.target.value)}><option value="" disabled>{label}</option>{list.map(f => <option key={f} value={f}>{f}</option>)}</select></label>;
}
// a combo's side: breadsticks come with it, wings cost more and need a flavour, or no side at all; an extra dip cup for either
function SidePick({ DS, i, n }: { DS: any; i: number; n: string }) {
  const p = DS.cfg.p, v = p[i] = { ...(p[i] || {}) }, sd = D.SIDES.find((x: any) => x.k === v.k) || null;
  const set = (o: any) => { p[i] = { ...v, ...o }; emitUI(); };
  return <div className="grp ds-side" data-part={i}><p className="k">{n} <Req ok={!!v.k && (!sd || !sd.wings || !!v.f)} /></p><div role="radiogroup" aria-label={n}>{D.SIDES.map((x: any) => <button key={x.k} type="button" className="opt one" role="radio" aria-checked={v.k === x.k} data-act="ds-side" data-i={i} data-k={x.k} onClick={() => set({ k: x.k, dip: 0, f: '' })}><span className="box"><I n="check" /></span>{x.n}<em>{x.add ? '+' + money(x.add) : W("Included")}</em></button>)}
    <button type="button" className="opt one" role="radio" aria-checked={v.k === 'none'} data-act="ds-side" data-i={i} data-k="none" onClick={() => set({ k: 'none', dip: 0, f: '' })}><span className="box"><I n="check" /></span>{W("No side, thanks")}<em /></button></div>
    {sd && sd.wings ? <><p className="k" style={{ marginTop: 12 }}>{W("Wing flavour")}{' '}<Req ok={!!v.f} /></p><FlavPick list={FLAVS()} v={v.f} label={W("Select flavour")} act="ds-flav" i={i} set={f => set({ f })} /></> : null}
    {sd ? <button type="button" className="opt" role="checkbox" aria-checked={+v.dip > 0} data-act="ds-dip" data-i={i} style={{ marginTop: 10 }} onClick={() => set({ dip: +v.dip > 0 ? 0 : 1 })}><span className="box"><I n="check" /></span>{sd.wings ? D.wingDip : sd.dip}<em>+{money(D.DIP)}</em></button> : null}
  </div>;
}
// breadsticks with the deal, or none
function BreadPick({ DS, i, n }: { DS: any; i: number; n: string }) {
  const p = DS.cfg.p, v = breadAns(p[i]);
  return <div className="grp" data-part={i}><p className="k">{n} <Req ok={!!v} /></p><div role="radiogroup" aria-label={n}>{[['yes', W('Breadsticks'), W('Included')], ['no', W('No breadsticks, thanks'), '']].map(([k, t, e]) => <button key={k} type="button" className="opt one" role="radio" aria-checked={v === k} data-act="ds-bread" data-i={i} data-k={k} onClick={() => { p[i] = k; emitUI(); }}><span className="box"><I n="check" /></span>{t}<em>{e}</em></button>)}</div></div>;
}
// a list of the deal's own, made in the admin (boneless or traditional wings, breadsticks only): one answer, maybe "no, thanks",
// and the flavour or soda an answer asks for
function OwnPick({ DS, i, x }: { DS: any; i: number; x: any }) {
  const p = DS.cfg.p, v = p[i] = { ...(p[i] || {}) }, ch = x.ch[v.c], one = x.ch.length === 1 && !x.opt;
  const set = (o: any) => { p[i] = { ...v, ...o }; emitUI(); };
  return <div className="grp" data-part={i}><p className="k">{x.n} {one ? <em className="req ok"><I n="check" />{W("Included")}</em> : <Req ok={v.c != null && (!ch || !ch.then || !!v.f)} />}</p>
    <div role="radiogroup" aria-label={x.n}>{x.ch.map((c: any, j: number) => <button key={j} type="button" className="opt one" role="radio" aria-checked={v.c === j} disabled={one} data-act="ds-own" data-i={i} data-j={j} onClick={() => set({ c: j, f: '' })}><span className="box"><I n="check" /></span>{c.n}<em>{c.add ? '+' + money(c.add) : W("Included")}</em></button>)}
      {x.opt ? <button type="button" className="opt one" role="radio" aria-checked={v.c === -1} data-act="ds-own" data-i={i} data-j="-1" onClick={() => set({ c: -1, f: '' })}><span className="box"><I n="check" /></span>{W("No, thanks")}<em /></button> : null}</div>
    {ch && ch.then ? <><p className="k" style={{ marginTop: 12 }}>{ch.then === 'soda' ? W("Soda") : W("Flavour")} <Req ok={!!v.f} /></p><FlavPick list={ch.then === 'soda' ? SODAS() : FLAVS()} v={v.f} label={ch.then === 'soda' ? W("Select soda") : W("Select flavour")} act="ds-own-f" i={i} set={f => set({ f })} /></> : null}
  </div>;
}

// a shared option group in the deal (Crust, Sauce, Toppings, Dips …), at the deal's pizza size: one answer, one or none, or
// several, as the store set it up; toppings can go on half the pizza
function GroupPick({ DS, i, x }: { DS: any; i: number; x: any }) {
  const p = DS.cfg.p, all = D.dealPicks(DS.d, x, p[i]), mine = all.filter((y: any) => !out(y.c)), sz = D.dealSize(DS.d), must = x.one || x.min, sure = x.one && x.ch.length === 1;
  if (!p[i] || !Array.isArray(p[i].g) || mine.length !== p[i].g.length) p[i] = { g: mine.map((y: any) => y.e) };   // an answer sold out or taken off the list since comes off
  const sel: string[] = p[i].g, put = (g: string[]) => { p[i] = { g }; emitUI(); }, cost = (c: any) => D.choiceP(c, sz), P = x.ch.map(cost), same = !x.one && x.max !== 1 && P[0] > 0 && P.every((n: number) => n === P[0]);
  const tag = sure ? <em className="req ok"><I n="check" />{W("Included")}</em> : must ? (sel.length || x.one ? <Req ok={sel.length > 0} /> : <em className="req">{x.max > 1 ? W("required · 1 to {count}", { count: x.max }) : W("required · choose at least one")}</em>) : <em>{x.max === 1 ? W("optional · choose one") : x.max > 1 ? W("optional · up to {count}", { count: x.max }) : W("optional")}</em>;
  const each = same ? <p className="gp-each">{x.half ? W("+{price} each, {half} on a half", { price: money(P[0]), half: money(D.halfP(P[0])) }) : W("+{price} each", { price: money(P[0]) })}</p> : null;
  return <div className="grp" data-part={i} data-group=""><p className="k">{x.n} {tag}</p>
    {x.one || x.max === 1 ? <div role="radiogroup" aria-label={x.n}>{x.ch.map((c: any) => { const on = sel.includes(c.k), so = out(c); return <button key={c.k} type="button" className="opt one" role="radio" aria-checked={on} disabled={sure || so} data-act="ds-grp" data-i={i} data-k={c.k} onClick={() => put(on && !x.one ? [] : [c.k])}><span className="box"><I n="check" /></span>{c.n}<em>{so ? W("Sold out") : cost(c) ? '+' + money(cost(c)) : x.one ? W("Included") : ''}</em></button>; })}</div>
      : <>{each}<Halves DS={DS} i={i} half={!!x.half} max={x.max || 0} act="ds-grp" label={x.n} sel={sel} put={put} list={x.ch.map((c: any) => ({ k: c.k, n: c.n, so: out(c), add: !same && cost(c) ? '+' + money(cost(c)) : '' }))} /></>}
  </div>;
}

export default function DealSheet({ st: DS }: { st: any }) {
  if (!DS) return null;
  const { d, promo, editUid } = DS, p = DS.cfg.p, sz = D.dealSize(d), miss = d.parts && !promo && !d.promo ? dealNeeds(d, DS.cfg) : null;
  const set = (i: number, v: string, j?: number) => { if (j == null) p[i] = v; else { const a = p[i] = [...(p[i] || [])]; a[j] = v; } };
  // every large pizza on the menu at this store, house and homestyle, under its menu section
  const pizzas = D.items.filter((y: any) => (y.kind === 'pizza' || (y.kind === 'byo' && y.id !== 'byo')) && D.sizeOK(y, sz) && here(y));
  const secs = [...new Set(pizzas.map((y: any) => y.sec))] as string[];
  const field = (x: any, i: number) => {
    if (x.kind === 'spec') return <div key={i} className="grp" data-part={i}><label className="field pick"><span>{x.n} <Req ok={!!p[i] && pizzas.some((y: any) => y.id === p[i])} /></span><select data-dp={i} value={pizzas.some((y: any) => y.id === p[i]) ? p[i] : ''} aria-required="true" onChange={e => { set(i, e.target.value); emitUI(); }}><option value="" disabled>{W("Select pizza")}</option>{secs.map(sc => <optgroup key={sc} label={sc}>{pizzas.filter((y: any) => y.sec === sc).map((y: any) => <option key={y.id} value={y.id}>{y.n}</option>)}</optgroup>)}</select></label><DealPizza DS={DS} i={i} x={x} /><PizzaOpts DS={DS} i={i} /><XTops DS={DS} i={i} /></div>;
    if (x.kind === 'soda') return <div key={i} className="grp" data-part={i}><label className="field pick"><span>{x.n} <Req ok={!!p[i]} /></span><select data-dp={i} value={p[i] || ''} aria-required="true" onChange={e => { set(i, e.target.value); emitUI(); }}><option value="" disabled>{W("Select soda")}</option>{SODAS().map((f: string) => <option key={f} value={f}>{f}</option>)}<option value="none">{W("No soda, thanks")}</option></select></label></div>;
    if (x.kind === 'side') return <SidePick key={i} DS={DS} i={i} n={x.n} />;
    if (x.kind === 'bread') return <BreadPick key={i} DS={DS} i={i} n={x.n} />;
    if (x.kind === 'own') return <OwnPick key={i} DS={DS} i={i} x={x} />;
    if (x.kind === 'group') return <GroupPick key={i} DS={DS} i={i} x={x} />;
    if (x.kind === 'flav') return <div key={i} className="grp" data-part={i}><label className="field pick"><span>{x.n} <Req ok={!!p[i]} /></span><select data-dp={i} value={p[i] || ''} aria-required="true" onChange={e => { set(i, e.target.value); emitUI(); }}><option value="" disabled>{W("Select flavour")}</option>{FLAVS().map((f: string) => <option key={f} value={f}>{f}</option>)}</select></label></div>;
    return <div key={i} className="grp" data-part={i}><p className="k">{x.n} · {x.kind === 'top2' ? W("up to two toppings") : W("one topping")}{sz !== 2 ? ` · ${D.sizes[sz].in} ${D.sizes[sz].n}` : ''}</p><div className="two">{[0, ...(x.kind === 'top2' ? [1] : [])].map(j => <label key={j} className="field"><span className="sr">{W("Topping {value}", { value: j + 1 })}</span><select data-dp={i} data-j={j} defaultValue={(p[i] || [])[j] || ''} onChange={e => { set(i, e.target.value, j); emitUI(); }}><TopOpts /></select></label>)}</div><DealPizza DS={DS} i={i} x={x} /><PizzaOpts DS={DS} i={i} /><XTops DS={DS} i={i} /></div>;
  };
  const notNow = promo ? <button className="btn line" type="button" data-act="close" onClick={() => closeSheet()}>{W("Not now")}</button> : null;
  const foot = d.dine ? <><a className="btn line" href="/locations">{W("Find a store")}</a><button className="btn" type="button" data-act="close" onClick={() => closeSheet()}>{W("Got it")}</button></>
    : d.promo ? <>{notNow}<button className="btn" type="button" data-act="deal-add" onClick={() => addDeal(d.id)}>{d.code ? W("Use code {code}", { code: d.code }) : W("Use this deal")}</button></>
    : <>{notNow}<button className="btn" type="button" data-act="deal-add" id="ds-add" onClick={() => addDeal(d.id)}>{miss ? W("Choose {what}", { what: miss.t }) : `${editUid ? W("Update deal") : W("Add deal")} · ${money(unit({ kind: 'deal', id: d.id, cfg: DS.cfg }) + comboSum(DS.cb))}`}</button></>;
  const alt = `${d.title}. ${d.line}`, when = whenTxt(d), modes = d.dine ? '' : modesTxt(d.modes || []), stop = dealStop(d);
  return <>
    <Head t={d.title} k={promo ? W("Today’s offer") : d.dine ? W("Dine-in offer") : d.promo ? (d.code ? (W("Online offer · code") + " ") + d.code : W("Online offer · no code needed")) : (W("Online deal ·") + " ") + money(d.price) + (d.was ? ' (was ' + money(d.was) + ')' : '')} />
    {promo || !hasAd(d) ? null : <div className="sh-pic ad"><SharpImg className="ad-big" src={adSrc(d)} want={adSrc(d, true)} alt={alt} /></div>}
    <div className="sh-body ds-body">{promo && hasAd(d) ? <img className="ad-big" src={adSrc(d, true)} alt={alt} /> : null}<p className="it-d">{d.line}</p>
      {d.parts && !promo ? d.parts.map(field) : null}
      {d.parts && !promo ? <ReqNote cfg={DS.cfg} /> : null}
      {when || modes ? <p className="note" style={{ marginTop: 12 }} data-when><I n="clock" /><span>{when ? `${when}${d.from ? W(", Central time") : ''}.` : ''}{modes ? `${when ? ' ' : ''}For ${modes} orders.` : ''}{stop ? <> <b>{W("It {value}.", { value: stop })}</b></> : null}</span></p> : null}
      {d.promo && d.adds ? <p className="note" style={{ marginTop: 12 }}><I n="tag" /><span>{W("Adds")}{" "}{d.adds.map(([id, n]: [string, number]) => `${n > 1 ? n + ' × ' : ''}${ITEM[id].n}`).join(' and ')}{d.code ? (" " + W("and the code")) : ''} {" "}{W("to your bag. Change them in the bag any time.")}</span></p> : null}
      {d.dine ? <p className="note" style={{ marginTop: 12 }}><I n="store" /><span>{W("Dine-in only, so it isn’t ordered online. Show this at the counter.")}</span></p> : null}
    </div>
    {promo ? null : <div className="sh-dock" id="cb-row"><ComboRow cb={DS.cb} /></div>}
    <div className="sh-foot">{foot}</div>
  </>;
}
