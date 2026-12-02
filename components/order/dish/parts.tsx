'use client';
// Pieces shared by the dish, deal, store and combo sheets and the builder: the sheet's head, the combo row
// ("Make it a combo"), a photo that sharpens once the bigger file has loaded, and the quantity stepper.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ITEM, money, needs, sideShort, sidePrice } from '@/lib/order/engine';
import { closeSheet } from '@/lib/order/ui';
import { type Combo, toggleCombo, pickCombo } from '@/lib/order/dish/combo';
import { sharpen } from '@/lib/order/dish/util';
import { I, img } from '../bits';

// the top of a sheet: a small kicker, the title, the close button
export function Head({ t, k }: { t: ReactNode; k?: string }) {
  return <div className="sh-head">{k ? <div className="grow"><p className="k">{k}</p><h2 className="disp">{t}</h2></div> : <h2 className="disp">{t}</h2>}<button className="sh-x" type="button" data-act="close" aria-label="Close" onClick={() => closeSheet()}><I n="x" /></button></div>;
}

// the add-ons that go with it, each with a + that becomes a tick; an add-on with a choice (wings flavour) asks for it below
export function ComboRow({ cb }: { cb: Combo | null | undefined }) {
  if (!cb || !cb.ids.length) return null;
  const pk = cb.pick || {};
  const picks = cb.ids.filter(id => cb.sel.includes(id)).flatMap(id => needs(ITEM[id]).map((g: any) => {
    const v = (pk[id] || {})[g.k], ask = cb.ask === id + '|' + g.k;
    return <div key={id + '|' + g.k + (ask ? '|' + cb.askN : '')} className={'cb-pick' + (ask ? ' ask' : '')} data-id={id} data-g={g.k}><p className="k">{sideShort(id)}: {v == null ? `choose a ${g.n.toLowerCase()}` : g.n.toLowerCase()}</p><div className="chips" role="radiogroup" aria-label={`${ITEM[id].n} ${g.n}`}>{g.ch.map((c: any, i: number) => <button key={i} type="button" className="chip" role="radio" aria-checked={v === i} data-act="cb-pick" data-id={id} data-g={g.k} data-i={i} onClick={() => pickCombo(cb, id, g.k, i)}>{c.n}</button>)}</div></div>;
  }));
  return (
    <div className="grp combo"><p className="k">Make it a combo <em>optional</em></p><div className="addons cmb" role="group" aria-label="Add-ons that go with it">{cb.ids.map(id => {
      const it = ITEM[id], on = cb.sel.includes(id), p = money(sidePrice(id, cb.pick));
      return <button key={id} type="button" className={'addon' + (on ? ' on' : '')} data-act="combo" data-id={id} aria-pressed={on} aria-label={`${it.n}, ${p}`} onClick={() => toggleCombo(cb, id)}><img src={img(it.img)} alt="" decoding="async" /><span className="tx"><b>{sideShort(id)}</b><small>+{p}</small></span><span className={'plus' + (on ? ' done' : '')}><I n={on ? 'check' : 'plus'} /></span></button>;
    })}</div>{picks}</div>
  );
}

// a photo that shows the small file at once and swaps in the bigger one (data-want) when it has loaded; a new
// data-want keeps the photo on screen until the new one is ready (never an empty plate)
export function SharpImg({ src, want, alt, className, style }: { src: string; want: string; alt: string; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLImageElement>(null), [first] = useState(src);
  useEffect(() => { sharpen(ref.current); }, [want]);
  return <img ref={ref} className={className} src={first} data-want={want} alt={alt} style={style} />;
}

// − 2 + in a sheet's foot
export function Qty({ n, act, set }: { n: number; act: string; set: (d: number) => void }) {
  return <div className="qty"><button type="button" data-act={act} data-d="-1" aria-label="One less" onClick={() => set(-1)}><I n="minus" /></button><b>{n}</b><button type="button" data-act={act} data-d="1" aria-label="One more" onClick={() => set(1)}><I n="plus" /></button></div>;
}
