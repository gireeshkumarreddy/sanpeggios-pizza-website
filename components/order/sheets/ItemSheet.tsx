'use client';
// A pizza: the size rings around the photo (tap a ring to change size), sizes, crusts (cauliflower is 12 inch only),
// the toppings row that opens the builder, the combo row, quantity and Add. The old openItem / renderItem / itemCommit.
import type { CSSProperties } from 'react';
import { S, D, money, unit, clone, addLine, save, lineDesc, out, outTxt, sizeLabel, topImg, pic, crustKey } from '@/lib/order/engine';
import { emitUI, toast, closeSheet } from '@/lib/order/ui';
import { crew, fly } from '@/lib/order/fx';
import { needStore, markAdded } from '@/lib/order/actions';
import { openBag } from '@/lib/order/bag-actions';
import { openBuilder, openZoom } from '@/lib/order/dish-actions';
import { comboSum, comboWaits, addCombo, comboName } from '@/lib/order/dish/combo';
import { I } from '../bits';
import { Head, ComboRow, SharpImg, Qty } from '../dish/parts';

const RING = [.36, .63, .86, 1];

export default function ItemSheet({ st: IS }: { st: any }) {
  if (!IS) return null;
  const { it, cfg } = IS, sz = cfg.size, l = { kind: it.kind, id: it.id, cfg };
  const tops = Object.keys(cfg.tops), so = out(it);
  const paint = () => { IS.n++; emitUI(); };
  // a change in the combo row redraws the sheet too (as every change did in the old sheet)
  const csig = IS.cb ? JSON.stringify([IS.cb.sel, IS.cb.pick, IS.cb.ask]) : '';
  if (IS.csig !== undefined && IS.csig !== csig) IS.n++;
  IS.csig = csig;
  const setSize = (i: number) => { cfg.size = i; const cr = D.crusts.find((c: any) => c.k === cfg.crust); if (cr.only && !cr.only.includes(cfg.size)) cfg.crust = 'ny'; paint(); };
  const setCrust = (k: string) => {
    const cr = D.crusts.find((c: any) => c.k === k);
    if (cr && cr.only && !cr.only.includes(cfg.size)) { cfg.size = cr.only.reduce((b: number, x: number) => Math.abs(x - cfg.size) < Math.abs(b - cfg.size) ? x : b, cr.only[0]); toast({ t: `Switched to ${D.sizes[cfg.size].in} ${D.sizes[cfg.size].n}`, s: `${cr.n} comes in ${cr.note.split(',')[0]} only`, ms: 2600, top: true }); }
    cfg.crust = k; paint();
  };
  const ring = (i: number) => <button key={i} type="button" className={'rg' + (i === sz ? ' on' : i < sz ? ' in' : '')} style={{ width: RING[i] * 100 + '%', height: RING[i] * 100 + '%' }} data-act="is-size" data-i={i} aria-label={sizeLabel(i)} onClick={() => setSize(i)}><span>{D.sizes[i].in}{i === sz ? ' ' + D.sizes[i].n.toUpperCase() : ''}</span></button>;
  // after the first change the pizza turns a little with each size (it grows and shrinks inside its rings)
  const pz: CSSProperties = { width: RING[sz] * 92 + '%', height: RING[sz] * 92 + '%', ...(IS.n ? { rotate: (sz * 40) + 'deg' } : {}) };
  return <>
    <Head t={it.n} k={it.sec.replace('Pizzas', 'Pizza')} />
    <div className="sh-pic" id="is-pic">
      <div className="rings" style={{ '--rk': Math.max(RING[sz], .63) } as CSSProperties}>{[3, 2, 1, 0].map(ring)}<SharpImg src={pic(crustKey(it.img, IS.cfg.crust))} want={pic(crustKey(it.img, IS.cfg.crust), '-l')} alt={it.n} style={pz} /></div>
      <button className="zoom-btn" type="button" data-act="zoom" data-k={crustKey(it.img, IS.cfg.crust)} data-n={it.n} onClick={() => openZoom(crustKey(it.img, IS.cfg.crust), it.n)}><I n="search" />Zoom</button>
    </div>
    <div className="sh-body" id="is">
      <p className="it-d">{it.d}</p>
      <div className="grp"><p className="k">Size</p><div className="picks four" role="radiogroup" aria-label="Size" id="is-sizes">{D.sizes.map((s: any, i: number) => <button key={i} type="button" className="pk" role="radio" aria-checked={i === sz} data-act="is-size" data-i={i} onClick={() => setSize(i)}><b>{s.in}</b><span>{s.n}</span><small>{money(unit({ ...l, cfg: { ...cfg, size: i, crust: 'ny' } }))}</small></button>)}</div></div>
      <div className="grp"><p className="k">Crust</p><div className="picks three" role="radiogroup" aria-label="Crust" id="is-crust">{D.crusts.map((c: any) => { const okc = !c.only || c.only.includes(sz); return <button key={c.k} type="button" className="pk" role="radio" aria-checked={cfg.crust === c.k} data-act="is-crust" data-k={c.k} {...(okc ? {} : { 'data-off': '1' })} onClick={() => setCrust(c.k)}><span>{c.n}</span><small>{!okc ? c.note.split(',')[0].replace(/”/g, ' inch').replace(/ & /, ' and ') + ' only. Tap to switch size.' : c.add ? '+' + money(c.add) : 'Included'}</small></button>; })}</div></div>
      <button className="tops-row" type="button" data-act="is-edit" onClick={() => openBuilder({ id: it.id, cfg: IS.cfg, editUid: IS.editUid, qty: IS.qty, step: 4, sel: IS.cb ? [...IS.cb.sel] : [] })}><span className="stack-imgs">{tops.length ? tops.slice(0, 4).map(k => <img key={k} src={topImg(k)} alt="" />) : <img src={topImg('pepperoni')} alt="" />}</span><span className="grow"><b style={{ font: '700 14px/1.15 var(--sans)', display: 'block' }}>{tops.length ? `${tops.length} topping${tops.length > 1 ? 's' : ''} on it` : it.id === 'cheese' ? 'Cheese pizza' : 'No extra toppings'}</b><small style={{ display: 'block', font: '500 12px/1.3 var(--sans)', color: 'var(--mute)' }}>Remove, add or go half-and-half</small></span><span className="link">Edit</span></button>
    </div>
    <div className="sh-dock" id="cb-row"><ComboRow cb={IS.cb} /></div>
    <div className="sh-foot" id="is-foot"><Qty n={IS.qty} act="is-qty" set={d => { IS.qty = Math.max(1, Math.min(20, IS.qty + d)); paint(); }} /><button className="btn" type="button" data-act="is-add" disabled={so} onClick={() => itemCommit(IS)}>{so ? outTxt() : `${IS.editUid ? 'Update' : 'Add to bag'} · ${money(unit(l) * IS.qty + comboSum(IS.cb))}`}</button></div>
  </>;
}

function itemCommit(IS: any) {
  if (!IS.editUid && comboWaits(IS.cb)) return;
  const { it, cfg, qty, editUid, cb } = IS; const l = { kind: it.kind, id: it.id, cfg: clone(cfg), qty };
  const from = document.querySelector('#sheet .rings img') || document.querySelector('#sheet .it-ph img');
  needStore(() => {
    if (out(it)) { toast({ img: it.img, t: it.n, s: outTxt() }); return; }
    let extra: string[] = [];
    if (editUid) { const i = S.cart.findIndex((x: any) => x.uid === editUid); if (i >= 0) S.cart[i] = { ...l, uid: editUid }; save(); toast({ img: it.img, t: 'Updated', s: lineDesc(l) }); }
    else { addLine(l); extra = addCombo(cb); fly(from); toast({ img: it.img, t: `Added: ${comboName((qty > 1 ? qty + ' × ' : '') + it.n, extra)}`, s: extra.length ? 'Great combo! ' + lineDesc(l) : lineDesc(l), acts: [['View bag', openBag]] }); }
    closeSheet(); markAdded(it.id);
    if (!editUid) setTimeout(() => extra.length ? crew('react', 'Great combo! It’s all in your bag.') : crew('added', it.id, it.n), 420);
  });
}
