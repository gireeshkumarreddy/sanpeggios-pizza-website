'use client';
// Sign in or join (optional): a name and a mobile number keep favourites and earn points. Same as openAccount() and the
// 'acct-ok' action in the old site/js/app.js. Preview: the profile is kept in this browser only.
import { S, R, LIVE, rwGift, phoneTyping } from '@/lib/order/engine';
import { closeSheet } from '@/lib/order/ui';
import { ACCT, acctOk } from '@/lib/order/bag-actions';
import { I } from '../bits';

export default function AccountSheet() {
  const g = S.guest || {}, err = ACCT.err;
  return <>
    <div className="sh-head"><div className="grow"><p className="k">Optional</p><h2 className="disp">Sign in or join</h2></div><button className="sh-x" type="button" data-act="close" aria-label="Close" onClick={() => closeSheet()}><I n="x" /></button></div>
    <div className="sh-body"><img className="rw-banner" src="/assets/img/app/rewards-wide.webp" alt="Sanpeggio’s reward coins on a cheese pizza" width={1200} height={516} /><p className="it-d" style={{ marginBottom: 14 }}>Keep your favorites, get 25 points for joining and a point for every dollar. {R.reward} points = {rwGift()}. You can always order as a guest.</p>
      <form id="acct" className="stack" noValidate onSubmit={e => e.preventDefault()}>
        <label className={'field' + (err.name ? ' bad' : '')} id="a-name"><span>Your name</span><input name="name" autoComplete="name" defaultValue={g.name || ''} />{err.name ? <span className="err">{err.name}</span> : null}</label>
        <label className={'field' + (err.phone ? ' bad' : '')} id="a-phone"><span>Mobile</span><input name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={g.phone || ''} placeholder="(205) 555-0142" onInput={e => { const v = phoneTyping(e.currentTarget.value); if (v !== e.currentTarget.value) e.currentTarget.value = v; }} />{err.phone ? <span className="err">{err.phone}</span> : null}</label>
        {LIVE ? null : <p className="note"><I n="user" /><span>Preview: this saves a profile in this browser only. The live app would send a one-time code to your phone.</span></p>}
      </form></div>
    <div className="sh-foot"><button className="btn" type="button" data-act="acct-ok" onClick={acctOk}>Continue</button></div>
  </>;
}
