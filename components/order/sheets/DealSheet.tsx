'use client';
// A deal: the ad artwork, what it is, its parts to choose (the specialty pizza, toppings, the soda, the wings flavour),
// the combo row and the Add deal button; a code deal adds its code, a dine-in deal only explains itself.
// The old openDeal / dealFoot; addDeal is in lib/order/dish-actions.ts.
import { D, ITEM, money, unit } from '@/lib/order/engine';
import { closeSheet, emitUI } from '@/lib/order/ui';
import { addDeal, adSrc, SODAS, FLAVS } from '@/lib/order/dish-actions';
import { comboSum } from '@/lib/order/dish/combo';
import { I } from '../bits';
import { Head, ComboRow, SharpImg } from '../dish/parts';

const TopOpts = () => <><option value="">Cheese</option>{D.tops.filter((t: any) => t.byo).map((t: any) => <option key={t.k} value={t.n}>{t.n}</option>)}</>;

// a deal's pizza can take extra toppings, each at the large pizza's topping price (cfg.x: the pizza's place -> topping keys)
function XTops({ DS, i }: { DS: any; i: number }) {
  const xs = DS.cfg.x = DS.cfg.x || {}, sel: string[] = xs[i] || [], open = !!(DS.xo && DS.xo[i]) || sel.length > 0;
  const flip = (k: string) => { const a = new Set(sel); if (a.has(k)) a.delete(k); else a.add(k); if (a.size) xs[i] = [...a]; else delete xs[i]; emitUI(); };
  return <div className="xtops">
    <button type="button" className="xt-open" aria-expanded={open} data-act="xt-open" data-i={i} onClick={() => { DS.xo = { ...(DS.xo || {}), [i]: !open || !!sel.length }; emitUI(); }}>
      <span>{sel.length ? `${sel.length} extra topping${sel.length > 1 ? 's' : ''}` : 'Add toppings'}</span><small>+{money(D.byo.top[2])} each</small></button>
    {open ? <div className="chips" role="group" aria-label="Extra toppings">{D.tops.filter((t: any) => t.byo).map((t: any) => <button key={t.k} type="button" className="chip" aria-pressed={sel.includes(t.k)} data-act="xt" data-i={i} data-k={t.k} onClick={() => flip(t.k)}>{t.n}</button>)}</div> : null}
  </div>;
}

export default function DealSheet({ st: DS }: { st: any }) {
  if (!DS) return null;
  const { d, promo, editUid } = DS, p = DS.cfg.p;
  const set = (i: number, v: string, j?: number) => { if (j == null) p[i] = v; else { const a = p[i] = [...(p[i] || [])]; a[j] = v; } };
  const field = (x: any, i: number) => {
    if (x.kind === 'spec') return <div key={i} className="grp"><label className="field"><span>{x.n}</span><select data-dp={i} defaultValue={p[i]} onChange={e => set(i, e.target.value)}>{D.items.filter((y: any) => y.kind === 'pizza').map((y: any) => <option key={y.id} value={y.id}>{y.n}</option>)}</select></label><XTops DS={DS} i={i} /></div>;
    if (x.kind === 'soda') return <div key={i} className="grp"><label className="field"><span>{x.n}</span><select data-dp={i} defaultValue={p[i]} onChange={e => set(i, e.target.value)}>{SODAS.map(f => <option key={f}>{f}</option>)}</select></label></div>;
    if (x.kind === 'flav') return <div key={i} className="grp"><label className="field"><span>{x.n}</span><select data-dp={i} defaultValue={p[i]} onChange={e => set(i, e.target.value)}>{FLAVS().map((f: string) => <option key={f}>{f}</option>)}</select></label></div>;
    return <div key={i} className="grp"><p className="k">{x.n} · {x.kind === 'top2' ? 'two toppings' : 'one topping'}</p><div className="two">{[0, ...(x.kind === 'top2' ? [1] : [])].map(j => <label key={j} className="field"><span className="sr">Topping {j + 1}</span><select data-dp={i} data-j={j} defaultValue={(p[i] || [])[j] || ''} onChange={e => set(i, e.target.value, j)}><TopOpts /></select></label>)}</div><XTops DS={DS} i={i} /></div>;
  };
  const notNow = promo ? <button className="btn line" type="button" data-act="close" onClick={() => closeSheet()}>Not now</button> : null;
  const foot = d.dine ? <><a className="btn line" href="/locations">Find a store</a><button className="btn" type="button" data-act="close" onClick={() => closeSheet()}>Got it</button></>
    : d.code ? <>{notNow}<button className="btn" type="button" data-act="deal-add" onClick={() => addDeal(d.id)}>Use code {d.code}</button></>
    : <>{notNow}<button className="btn" type="button" data-act="deal-add" id="ds-add" onClick={() => addDeal(d.id)}>{editUid ? 'Update deal' : 'Add deal'} · {money(unit({ kind: 'deal', id: d.id, cfg: DS.cfg }) + comboSum(DS.cb))}</button></>;
  const alt = `${d.title}. ${d.line}`;
  return <>
    <Head t={d.title} k={promo ? 'Today’s offer' : d.dine ? 'Dine-in offer' : d.code ? 'Online offer · code ' + d.code : 'Online deal · ' + money(d.price) + (d.was ? ' (was ' + money(d.was) + ')' : '')} />
    {promo ? null : <div className="sh-pic ad"><SharpImg className="ad-big" src={adSrc(d)} want={adSrc(d, true)} alt={alt} /></div>}
    <div className="sh-body">{promo ? <img className="ad-big" src={adSrc(d, true)} alt={alt} /> : null}<p className="it-d">{d.line}</p>
      {d.parts && !promo ? d.parts.map(field) : null}
      {d.code && d.adds ? <p className="note" style={{ marginTop: 12 }}><I n="tag" /><span>Adds {d.adds[1] > 1 ? d.adds[1] + ' × ' : ''}{ITEM[d.adds[0]].n} and the code to your bag. Change them in the bag any time.</span></p> : null}
      {d.dine ? <p className="note" style={{ marginTop: 12 }}><I n="store" /><span>Dine-in only, so it isn’t ordered online. Show this at the counter.</span></p> : null}
    </div>
    {promo ? null : <div className="sh-dock" id="cb-row"><ComboRow cb={DS.cb} /></div>}
    <div className="sh-foot">{foot}</div>
  </>;
}
