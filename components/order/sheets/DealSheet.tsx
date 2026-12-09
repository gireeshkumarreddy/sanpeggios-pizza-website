'use client';
// A deal: the ad artwork, what it is, its parts to choose (the specialty pizza, toppings, the soda, the wings flavour),
// the combo row and the Add deal button; a code deal adds its code, a dine-in deal only explains itself.
// The old openDeal / dealFoot; addDeal is in lib/order/dish-actions.ts.
import { D, ITEM, money, unit, here, dealStop } from '@/lib/order/engine';
import { whenTxt, modesTxt } from '@/lib/cms/deal';
import { closeSheet, emitUI } from '@/lib/order/ui';
import { addDeal, adSrc, SODAS, FLAVS } from '@/lib/order/dish-actions';
import { comboSum } from '@/lib/order/dish/combo';
import { I } from '../bits';
import { Head, ComboRow, SharpImg, ReqNote } from '../dish/parts';

const TopOpts = () => <><option value="">Cheese</option>{D.tops.filter((t: any) => t.byo).map((t: any) => <option key={t.k} value={t.n}>{t.n}</option>)}</>;

// a deal's pizza can take extra toppings, each at the large pizza's topping price (cfg.x: the pizza's place -> topping keys)
function XTops({ DS, i }: { DS: any; i: number }) {
  const sz = D.dealSize(DS.d), xs = DS.cfg.x = DS.cfg.x || {}, sel: string[] = xs[i] || [], open = !!(DS.xo && DS.xo[i]) || sel.length > 0;
  const flip = (k: string) => { const a = new Set(sel); if (a.has(k)) a.delete(k); else a.add(k); if (a.size) xs[i] = [...a]; else delete xs[i]; emitUI(); };
  return <div className="xtops">
    <button type="button" className="xt-open" aria-expanded={open} data-act="xt-open" data-i={i} onClick={() => { DS.xo = { ...(DS.xo || {}), [i]: !open || !!sel.length }; emitUI(); }}>
      <span>{sel.length ? `${sel.length} extra topping${sel.length > 1 ? 's' : ''}` : 'Add toppings'}</span><small>+{money(D.byo.top[sz])} each</small></button>
    {open ? <div className="chips" role="group" aria-label="Extra toppings">{D.tops.filter((t: any) => t.byo).map((t: any) => <button key={t.k} type="button" className="chip" aria-pressed={sel.includes(t.k)} data-act="xt" data-i={i} data-k={t.k} onClick={() => flip(t.k)}>{t.n}</button>)}</div> : null}
  </div>;
}

// a combo pizza's crust (thin crust on the large and X-large) and extra cheese, at the combo's pizza size
function PizzaOpts({ DS, i }: { DS: any; i: number }) {
  const sz = D.dealSize(DS.d), c = DS.cfg, crs = D.crusts.filter((x: any) => D.crustOK(x, null, sz) && x.k !== 'cauli'), cur = (c.c && c.c[i]) || 'ny', xc = !!(c.xc && c.xc[i]);
  const setCrust = (k: string) => { c.c = { ...(c.c || {}) }; if (k === 'ny') delete c.c[i]; else c.c[i] = k; emitUI(); };
  return <>
    {crs.length > 1 ? <div className="chips" role="radiogroup" aria-label="Crust" style={{ marginTop: 8 }}>{crs.map((x: any) => <button key={x.k} type="button" className="chip" role="radio" aria-checked={cur === x.k} data-act="ds-crust" data-i={i} data-k={x.k} onClick={() => setCrust(x.k)}>{x.n}{D.crustAdd(x, null) ? <small>+{money(D.crustAdd(x, null))}</small> : null}</button>)}</div> : null}
    <button type="button" className="opt" role="checkbox" aria-checked={xc} data-act="ds-xc" data-i={i} style={{ marginTop: 8 }} onClick={() => { c.xc = { ...(c.xc || {}) }; if (xc) delete c.xc[i]; else c.xc[i] = true; emitUI(); }}><span className="box"><I n="check" /></span>Extra cheese<em>+{money(D.byo.xcheese[sz])}</em></button>
  </>;
}
// a combo's side: breadsticks come with it; wings cost more and need a flavour; an extra dip cup for either
function SidePick({ DS, i, n }: { DS: any; i: number; n: string }) {
  const p = DS.cfg.p, v = p[i] = { k: D.SIDES[0].k, ...(p[i] || {}) }, sd = D.SIDES.find((x: any) => x.k === v.k) || D.SIDES[0];
  const set = (o: any) => { p[i] = { ...v, ...o }; emitUI(); };
  return <div className="grp ds-side"><p className="k">{n}</p><div role="radiogroup" aria-label={n}>{D.SIDES.map((x: any) => <button key={x.k} type="button" className="opt one" role="radio" aria-checked={sd.k === x.k} data-act="ds-side" data-i={i} data-k={x.k} onClick={() => set({ k: x.k, dip: 0 })}><span className="box"><I n="check" /></span>{x.n}<em>{x.add ? '+' + money(x.add) : 'Included'}</em></button>)}</div>
    {sd.wings ? <><p className="k" style={{ marginTop: 12 }}>Wing flavour</p><div className="chips" role="radiogroup" aria-label="Wing flavour">{FLAVS().map((f: string) => <button key={f} type="button" className="chip" role="radio" aria-checked={(v.f || FLAVS()[0]) === f} data-act="ds-flav" data-i={i} onClick={() => set({ f })}>{f}</button>)}</div></> : null}
    <button type="button" className="opt" role="checkbox" aria-checked={+v.dip > 0} data-act="ds-dip" data-i={i} style={{ marginTop: 10 }} onClick={() => set({ dip: +v.dip > 0 ? 0 : 1 })}><span className="box"><I n="check" /></span>{sd.wings ? 'Additional ranch dip' : sd.dip}<em>+{money(D.DIP)}</em></button>
  </div>;
}

export default function DealSheet({ st: DS }: { st: any }) {
  if (!DS) return null;
  const { d, promo, editUid } = DS, p = DS.cfg.p, sz = D.dealSize(d);
  const set = (i: number, v: string, j?: number) => { if (j == null) p[i] = v; else { const a = p[i] = [...(p[i] || [])]; a[j] = v; } };
  const field = (x: any, i: number) => {
    if (x.kind === 'spec') return <div key={i} className="grp"><label className="field"><span>{x.n}</span><select data-dp={i} defaultValue={p[i]} onChange={e => set(i, e.target.value)}>{D.items.filter((y: any) => y.kind === 'pizza' && D.sizeOK(y, sz) && here(y)).map((y: any) => <option key={y.id} value={y.id}>{y.n}</option>)}</select></label><PizzaOpts DS={DS} i={i} /><XTops DS={DS} i={i} /></div>;
    if (x.kind === 'soda') return <div key={i} className="grp"><label className="field"><span>{x.n}</span><select data-dp={i} defaultValue={p[i]} onChange={e => set(i, e.target.value)}>{SODAS().map((f: string) => <option key={f}>{f}</option>)}<option value="none">No soda, thanks</option></select></label></div>;
    if (x.kind === 'side') return <SidePick key={i} DS={DS} i={i} n={x.n} />;
    if (x.kind === 'flav') return <div key={i} className="grp"><label className="field"><span>{x.n}</span><select data-dp={i} defaultValue={p[i]} onChange={e => set(i, e.target.value)}>{FLAVS().map((f: string) => <option key={f}>{f}</option>)}</select></label></div>;
    return <div key={i} className="grp"><p className="k">{x.n} · {x.kind === 'top2' ? 'up to two toppings' : 'one topping'}{sz !== 2 ? ` · ${D.sizes[sz].in} ${D.sizes[sz].n}` : ''}</p><div className="two">{[0, ...(x.kind === 'top2' ? [1] : [])].map(j => <label key={j} className="field"><span className="sr">Topping {j + 1}</span><select data-dp={i} data-j={j} defaultValue={(p[i] || [])[j] || ''} onChange={e => set(i, e.target.value, j)}><TopOpts /></select></label>)}</div><PizzaOpts DS={DS} i={i} /><XTops DS={DS} i={i} /></div>;
  };
  const notNow = promo ? <button className="btn line" type="button" data-act="close" onClick={() => closeSheet()}>Not now</button> : null;
  const foot = d.dine ? <><a className="btn line" href="/locations">Find a store</a><button className="btn" type="button" data-act="close" onClick={() => closeSheet()}>Got it</button></>
    : d.promo ? <>{notNow}<button className="btn" type="button" data-act="deal-add" onClick={() => addDeal(d.id)}>{d.code ? `Use code ${d.code}` : 'Use this deal'}</button></>
    : <>{notNow}<button className="btn" type="button" data-act="deal-add" id="ds-add" onClick={() => addDeal(d.id)}>{editUid ? 'Update deal' : 'Add deal'} · {money(unit({ kind: 'deal', id: d.id, cfg: DS.cfg }) + comboSum(DS.cb))}</button></>;
  const alt = `${d.title}. ${d.line}`, when = whenTxt(d), modes = d.dine ? '' : modesTxt(d.modes || []), stop = dealStop(d);
  return <>
    <Head t={d.title} k={promo ? 'Today’s offer' : d.dine ? 'Dine-in offer' : d.promo ? (d.code ? 'Online offer · code ' + d.code : 'Online offer · no code needed') : 'Online deal · ' + money(d.price) + (d.was ? ' (was ' + money(d.was) + ')' : '')} />
    {promo ? null : <div className="sh-pic ad"><SharpImg className="ad-big" src={adSrc(d)} want={adSrc(d, true)} alt={alt} /></div>}
    <div className="sh-body">{promo ? <img className="ad-big" src={adSrc(d, true)} alt={alt} /> : null}<p className="it-d">{d.line}</p>
      {d.parts && !promo ? d.parts.map(field) : null}
      {d.parts && !promo ? <ReqNote cfg={DS.cfg} /> : null}
      {when || modes ? <p className="note" style={{ marginTop: 12 }} data-when><I n="clock" /><span>{when ? `${when}${d.from ? ', Central time' : ''}.` : ''}{modes ? `${when ? ' ' : ''}For ${modes} orders.` : ''}{stop ? <> <b>It {stop}.</b></> : null}</span></p> : null}
      {d.promo && d.adds ? <p className="note" style={{ marginTop: 12 }}><I n="tag" /><span>Adds {d.adds.map(([id, n]: [string, number]) => `${n > 1 ? n + ' × ' : ''}${ITEM[id].n}`).join(' and ')}{d.code ? ' and the code' : ''} to your bag. Change them in the bag any time.</span></p> : null}
      {d.dine ? <p className="note" style={{ marginTop: 12 }}><I n="store" /><span>Dine-in only, so it isn’t ordered online. Show this at the counter.</span></p> : null}
    </div>
    {promo ? null : <div className="sh-dock" id="cb-row"><ComboRow cb={DS.cb} /></div>}
    <div className="sh-foot">{foot}</div>
  </>;
}
