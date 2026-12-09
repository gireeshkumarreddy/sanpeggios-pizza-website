'use client';
// The bag's inside, the same on the bag screen, in the bag sheet (phones) and in the pane beside the menu (desktop):
// the ready time, notes about an old bag or a store switch, the lines, sold-out swaps, deal hints, the reward, combos,
// the code box, the deal that is on, and the bill. Markup and class names as bagBody() in the old site/js/app.js.
import type { MouseEvent, ReactNode } from 'react';
import {
  S, D, R, ITEM, STORE, P, money, totals, unit, lineTitle, lsrc, lineMark, sig, favOf, combosFor, fromPrice, comboOff,
  soldLines, outLine, subFor, quickLine, swapCfg, bagDay, dropN, RECHECK, asapOK, readyAt, fmtT, rwGift, QTY_MAX,
} from '@/lib/order/engine';
import { ui } from '@/lib/order/ui';
import { quickAdd } from '@/lib/order/actions';
import { checkout, qty, remove, edit, favLine, bogoMore, comboNo, swap, redeem, applyCode, MAX_MSG } from '@/lib/order/bag-actions';
import { I, PromiseCard, SumRows, Bar, img, LineRows } from '../bits';

// C2: what is one step away, only when it would beat the deal already on: free delivery, a second dish at half price
function BagHints({ t }: { t: any }) {
  const out: ReactNode[] = [], dk = Object.keys(D.codes).find(k => D.codes[k].kind === 'delivery' && D.codes[k].auto !== false);
  if (S.mode === 'delivery' && dk && R.fee > t.save && t.code !== dk) {
    const over = D.codes[dk].over ?? R.freeOver;
    if (t.sub < over) out.push(<div className="free hint" key="free"><span className="hint-t"><I n="moto" /><span>Add <b>{money(over - t.sub)}</b> more for free delivery</span></span><Bar w={+Math.min(100, t.sub / over * 100).toFixed(1)} /></div>);
  }
  for (const k of Object.keys(D.codes)) {
    const r = D.codes[k]; if (r.kind !== 'bogo' || r.auto === false || t.code === k) continue;
    const ls = S.cart.filter((l: any) => r.test(l)), n = ls.reduce((a: number, l: any) => a + l.qty, 0); if (n % 2 !== 1) continue;
    const gain = Math.min(...ls.map((l: any) => unit(l))) * (r.off ?? .5); if (gain <= t.save) continue;
    const u = ls[ls.length - 1].uid;
    out.push(<button className="reward-row hint" type="button" data-act="bogo-more" data-uid={u} key={k} onClick={() => bogoMore(u)}><I n="tag" /><span className="grow">Add {r.need} and get it {Math.round((r.off ?? .5) * 100)}% off</span><span className="link">Add another</span></button>);
  }
  return <>{out.slice(0, 2)}</>;
}
// C8: a bag from an earlier day says so
function OldNote() {
  const day = bagDay(); if (!day && !dropN) return null;
  return <p className="note bag-old"><I n="clock" /><span>{day ? `Your bag from ${day} is still here. We checked it against today’s menu and prices.` : ''}{dropN ? `${day ? ' ' : ''}We took out ${dropN} dish${dropN > 1 ? 'es' : ''} that ${dropN > 1 ? 'are' : 'is'} no longer on the menu.` : ''}</span></p>;
}
// E3: something sold out today: a close swap in one tap, or take it out
function SoldRows() {
  const st = STORE[S.store]; if (!st) return null;
  return <>{soldLines().map((l: any) => {
    const it = ITEM[l.id], sub = subFor(it);
    return <div className="sold-row" role="alert" key={l.uid}><I n="clock" /><span className="grow"><b>{it.n} {outLine(it)}</b><small>{sub ? `Swap it for ${sub.n}, ${money(unit({ ...quickLine(sub), cfg: swapCfg(l, sub) }))}, or take it out.` : 'Please take it out to check out.'}</small>
      <span className="sold-acts">{sub ? <button className="btn sm" type="button" data-act="swap" data-uid={l.uid} data-id={sub.id} onClick={() => swap(l.uid, sub.id)}>Swap</button> : null}<button className="btn sm line" type="button" data-act="remove" data-uid={l.uid} onClick={() => remove(l.uid)}>Take it out</button></span></span></div>;
  })}</>;
}
// E7: after a store switch the bag is checked against the new store, and says what it found
function RecheckNote({ t }: { t: any }) {
  if (!RECHECK || RECHECK.to !== S.store || !S.cart.length) return null;
  const st = STORE[S.store], sold = soldLines(), n = t.count;
  const row = (ok: boolean, txt: string) => <li className={ok ? 'ok' : 'no'}><I n={ok ? 'check' : 'x'} /><span>{txt}</span></li>;
  return <div className="recheck" role="status"><p className="k">Checked for {st.n}</p><ul>
    {row(!sold.length, sold.length ? `${sold.length} of ${n} item${n > 1 ? 's' : ''} sold out here today` : `All ${n} item${n > 1 ? 's are' : ' is'} available`)}
    {row(true, 'Same prices as ' + RECHECK.fromN)}
    {row(true, t.code ? `${t.code} applies: you save ${money(t.save)}` : 'No deal changes')}
    {row(true, `${S.mode === 'delivery' ? 'Arrives' : 'Ready'} ${asapOK() && !(S.when && S.when > Date.now()) ? 'about' : 'at'} ${fmtT(readyAt())}`)}
  </ul></div>;
}
function Line({ l }: { l: any }) {
  const mark = lineMark(l), title = lineTitle(l), saved = !!favOf(sig({ ...l, qty: 1, uid: undefined }));
  return (
    <div className="line" data-uid={l.uid}>
      {mark ? <span className="mark">{mark}</span> : <img src={lsrc(l)} alt="" />}
      <div className="grow"><b>{title}</b><span className="ds"><LineRows l={l} /></span>{!l.free && l.qty >= QTY_MAX ? <span className="l-max">{MAX_MSG}</span> : null}
        <span className="acts">
          {l.free ? null : <button className="link" type="button" data-act="edit" data-uid={l.uid} onClick={() => edit(l.uid)}>Edit</button>}
          <button className="link" type="button" data-act="remove" data-uid={l.uid} style={{ color: 'var(--mute)' }} onClick={() => remove(l.uid)}>Remove</button>
          {l.free || l.kind === 'fixed' || l.kind === 'deal' ? null : <button className={'link l-fav' + (saved ? ' on' : '')} type="button" data-act="fav-line" data-uid={l.uid} aria-label={`Save ${title} to favorites`} onClick={() => favLine(l.uid)}><I n="heart" />{saved ? 'Saved' : 'Save'}</button>}
        </span>
      </div>
      <div className="r"><span className="price money" style={{ fontSize: 19 }}>{l.free ? 'Free' : money(unit(l) * l.qty)}</span>
        {l.free ? null : <span className="mini-q"><button type="button" data-act="qty" data-uid={l.uid} data-d="-1" aria-label={`One less ${title}`} onClick={() => qty(l.uid, -1)}><I n={l.qty > 1 ? 'minus' : 'trash'} /></button><b>{l.qty}</b><button type="button" data-act="qty" data-uid={l.uid} data-d="1" className={l.qty >= QTY_MAX ? 'at-max' : undefined} aria-disabled={l.qty >= QTY_MAX || undefined} aria-label={l.qty >= QTY_MAX ? `${title}: ${QTY_MAX} is the most online` : `One more ${title}`} onClick={() => qty(l.uid, 1)}><I n="plus" /></button></span>}
      </div>
    </div>
  );
}
// the code box: what is typed stays until it is applied; a code applied from elsewhere (a toast, a link) shows in it
function CodeBox() {
  const apply = (e: MouseEvent<HTMLButtonElement>) => { const i = e.currentTarget.parentElement?.querySelector('input'); applyCode(i ? i.value : ''); };
  return <div className="code"><input id="code" key={S.code} placeholder="Deal or promo code" aria-label="Deal or promo code" defaultValue={S.code} autoCapitalize="characters" /><button className="btn dark sm" type="button" data-act="code" onClick={apply}>{S.code ? 'Change' : 'Apply'}</button></div>;
}

// C7: three add-ons at most, and they can be waved away
export const bagSugg = (): string[] => comboOff() ? [] : [...new Set<string>([...combosFor(S.cart.map((l: any) => l.id), 3), ...D.addons.filter((id: string) => !S.cart.some((l: any) => l.id === id))])].slice(0, 3);

export default function BagBody({ pane, sheet }: { pane?: boolean; sheet?: boolean }) {
  const t = totals();
  if (!S.cart.length) return pane
    ? <><div className="empty" style={{ padding: '20px 0' }}><img src={img('cheese')} alt="" style={{ width: 120 }} /><p>Your bag is empty. Tap + on anything to add it.</p></div>{S.store && ui.route.name !== 'order' && !sheet ? <PromiseCard /> : null}</>
    : <div className="empty"><img src={img('cheese')} alt="" /><h2>Your bag is empty</h2><p>Tap + on any pizza and it lands here, with the total always on screen.</p><a className="btn" href={P('menu')}>Browse the menu <I n="right" /></a></div>;
  const sugg = bagSugg();
  const canRedeem = S.profile && S.profile.points >= R.reward && !S.cart.some((l: any) => l.free) && !t.rw;
  return <>
    <PromiseCard /><OldNote /><RecheckNote t={t} />
    <div className="lines">{S.cart.map((l: any) => <Line key={l.uid} l={l} />)}</div>
    <SoldRows />
    <BagHints t={t} />
    {canRedeem ? <button className="reward-row" type="button" data-act="redeem" onClick={redeem}><img className="rw-ic" src="/assets/img/app/rewards-coin.webp" alt="" width={40} height={40} /><span className="grow">Use {R.reward} points: {rwGift()}</span><span className="link">Add</span></button> : null}
    {sugg.length ? <><div className="k-row"><p className="k">Make it a combo · tap + to add</p><button className="link" type="button" data-act="combo-no" onClick={comboNo}>No thanks</button></div>
      <div className="addons">{sugg.map(id => { const it = ITEM[id]; return <div className="addon" key={id}><img src={img(it.img)} alt="" loading="lazy" fetchPriority="low" decoding="async" /><b>{it.n}</b><small>{fromPrice(it).replace('from ', '')}</small><button className="plus" type="button" data-act="quick" data-id={id} aria-label={`Add ${it.n}`} onClick={e => quickAdd(id, e.currentTarget)}><I n="plus" /></button></div>; })}</div></> : null}
    <CodeBox />
    {S.code && t.typed && !t.typed.ok ? <p className="code-bad">{S.code} {t.typed.msg}.{t.code ? ` We used ${t.code} instead: you save ${money(t.save)}.` : ''}</p> : null}
    {t.code ? <><div className="deal-on" role="status"><I n="check" /><span className="grow"><b>{t.code} applied, you save {money(t.save)}</b><small>{t.dn}{t.auto ? '. We added it for you.' : ''}</small></span></div>
      {t.runner ? <p className="code-why">{t.code} saves more than {t.runner.k} ({money(t.runner.save)}), so we used {t.code}. Codes can’t be combined.</p> : null}</> : null}
    <div><SumRows t={t} tipLater={S.mode === 'delivery'} /></div>
    {pane && !sheet ? <button className="btn" type="button" data-act="checkout" onClick={checkout}>Checkout · {money(t.total)}</button> : null}
  </>;
}
