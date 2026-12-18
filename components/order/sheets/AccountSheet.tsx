'use client';
// Sign in or join: a mobile number, then the 6-digit code texted to it (no password). A number we know is signed in at
// once; a new one adds a name, an email for receipts (optional) and the message choices, and gets the joining points.
// mode 'change' moves a signed-in account to a new number the same way. Optional: guests can always order without it.
// Preview (no account service yet): no text is sent, the code shows on screen and the account is kept in this browser.
import { useEffect, useState } from 'react';
import { S, R, rwGift, phoneTyping, fmtPhone, digits } from '@/lib/order/engine';
import { closeSheet, toast } from '@/lib/order/ui';
import { afterSignIn } from '@/lib/order/bag-actions';
import { sendCode, checkCode, join, changePhone, claimOrder, joinPts, CODE_LEN, PREVIEW, usPhone, okEmail, defaultPrefs, phone10, type Prefs } from '@/lib/order/account';
import { AHead, Sw, BusyBtn, errText } from '../acct';
import { I } from '../bits';
import { W } from '@/lib/cms/words';

type Step = 'phone' | 'code' | 'new';
const two = (n: number) => String(n).padStart(2, '0');

export default function AccountSheet({ mode = 'signin', phone: ph0 = '', name: nm0 = '', fromOrder }: { mode?: 'signin' | 'change'; phone?: string; name?: string; fromOrder?: string | number }) {
  const change = mode === 'change';
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState(ph0 ? phoneTyping(ph0) : '');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});
  const [resendAt, setResendAt] = useState(0), [now, setNow] = useState(0);
  const [shown, setShown] = useState('');   // preview only: the code a text would carry
  const nm = String(nm0 || '').trim().split(/\s+/);
  const [first, setFirst] = useState(nm0 ? nm[0] : ''), [last, setLast] = useState(nm0 ? nm.slice(1).join(' ') : ''), [email, setEmail] = useState('');
  const [prefs, setPrefs] = useState<Prefs>(defaultPrefs());

  // the resend countdown, and the first field of each step takes the focus
  useEffect(() => { if (step !== 'code') return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [step]);
  useEffect(() => { const t = setTimeout(() => (document.getElementById(step === 'phone' ? 'acct-phone' : step === 'code' ? 'acct-code' : 'acct-first') as HTMLInputElement | null)?.focus({ preventScroll: true }), 90); return () => clearTimeout(t); }, [step]);

  async function send(again = false) {
    if (!usPhone(phone)) { setErr({ phone: W("Enter a 10-digit US mobile number.") }); return; }
    if (change && S.profile && phone10(phone) === phone10(S.profile.phone)) { setErr({ phone: W("That’s already your number.") }); return; }
    setBusy(true); setErr({});
    try {
      const r = await sendCode(phone, change ? 'change' : 'signin');
      setResendAt(Date.now() + r.resendIn * 1000); setNow(Date.now()); setShown(r.previewCode || ''); setCode(''); setStep('code');
      if (again) toast({ t: W("New code sent"), s: `To ${fmtPhone(phone)}` });
    } catch (e) { setErr({ [again ? 'code' : 'phone']: errText(e) }); }
    setBusy(false);
  }

  async function verify(c = code) {
    if (c.length !== CODE_LEN || busy) return;
    setBusy(true); setErr({});
    try {
      if (change) { const p = await changePhone(phone, c); closeSheet(); toast({ t: W("Mobile number changed"), s: W("Codes and order texts now go to {phone}", { phone: p.phone }) }); return; }
      const r = await checkCode(phone, c);
      if (r.isNew) { setBusy(false); setStep('new'); return; }
      const extra = fromOrder !== undefined ? await claimOrder(fromOrder) : 0, p = S.profile;
      afterSignIn(); closeSheet();
      toast({ t: W("Welcome back, {name}", { name: p.first || p.name.split(' ')[0] }), s: `${extra ? W("+{points} points from this order ·", { points: extra }) + " " : ''}${p.points} points${p.points >= R.reward ? ` · ${rwGift()} is ready` : ` · ${R.reward - p.points} more for ${rwGift()}`}` });
    } catch (e: any) {
      setErr({ code: errText(e) }); setCode('');
      if (e && (e.code === 'too_many_attempts' || e.code === 'code_expired')) setResendAt(0);
      setTimeout(() => (document.getElementById('acct-code') as HTMLInputElement | null)?.focus({ preventScroll: true }), 30);
    }
    setBusy(false);
  }

  async function doJoin() {
    const e: Record<string, string> = {};
    if (!first.trim()) e.first = W("Add your first name.");
    if (!okEmail(email)) e.email = W("Check the email address.");
    else if (prefs.dealEmails && !email.trim()) e.email = W("Add an email to get deals by email.");
    if (Object.keys(e).length) { setErr(e); document.getElementById(e.first ? 'acct-first' : 'acct-email')?.focus(); return; }
    setBusy(true); setErr({});
    try {
      const p = await join(phone, { first, last, email, prefs, claimOrder: fromOrder });
      afterSignIn(); closeSheet();
      toast({ t: W("Welcome, {name}", { name: p.first }), s: `${p.points} points so far. A point for every dollar; ${R.reward} points = ${rwGift()}.` });
    } catch (er) { setErr({ form: errText(er) }); setBusy(false); }
  }

  const back = () => { setStep('phone'); setErr({}); setCode(''); };
  const left = Math.max(0, Math.ceil((resendAt - now) / 1000));

  if (step === 'code') return <>
    <AHead back={back} k={W("Check your texts")} t={W("Enter the code")} />
    <div className="sh-body">
      <p className="it-d" style={{ marginTop: 0 }}>{W("We sent a")}{" "}{CODE_LEN}{W("-digit code to")}{" "}<b className="acct-num">{fmtPhone(phone)}</b>. <button className="link" type="button" onClick={back}>{W("Change")}</button></p>
      <label className={'otp' + (err.code ? ' bad' : '') + (busy ? ' busy' : '')} htmlFor="acct-code">
        <input id="acct-code" name="code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={CODE_LEN} value={code} disabled={busy}
          aria-label={`${CODE_LEN}-digit code`} aria-invalid={err.code ? 'true' : undefined} aria-describedby={err.code ? 'acct-code-err' : undefined}
          onChange={e => { const v = digits(e.target.value).slice(0, CODE_LEN); setCode(v); if (err.code) setErr({}); if (v.length === CODE_LEN) verify(v); }} />
        <span className="otp-boxes" aria-hidden="true">{Array.from({ length: CODE_LEN }, (_, i) => <i key={i} className={(code[i] ? 'on' : '') + (i === Math.min(code.length, CODE_LEN - 1) ? ' cur' : '')}>{code[i] || ''}</i>)}</span>
      </label>
      {err.code ? <p className="addr-err" id="acct-code-err" role="alert">{err.code}</p> : null}
      <p className="otp-again">{left > 0 ? <>{W('Didn’t get it? You can send a new code in {time}', { time: '0:' + two(left) })}</> : <>{W('Didn’t get it?')} <button className="link" type="button" disabled={busy} onClick={() => send(true)}>{W("Send a new code")}</button></>}</p>
      {PREVIEW && shown ? <p className="note"><I n="chat" /><span>{W("Preview: no text is sent yet. Your code is")}{' '}<b>{shown}</b>. <button className="link" type="button" data-act="acct-fill" onClick={() => { setCode(shown); verify(shown); }}>{W("Fill it in")}</button></span></p> : null}
    </div>
    <div className="sh-foot"><BusyBtn busy={busy} busyLabel={W("Checking…")} label={change ? W("Confirm new number") : W("Continue")} disabled={code.length !== CODE_LEN} onClick={() => verify()} id="acct-verify" /></div>
  </>;

  if (step === 'new') return <>
    <AHead k={W("{points} points are waiting", { points: joinPts() })} t={W("Join the rewards")} />
    <div className="sh-body">
      <p className="it-d" style={{ marginTop: 0 }}><b className="acct-num">{fmtPhone(phone)}</b>{' '}{W("is new here. Tell us your name so the kitchen knows whose order it is.")}</p>
      <form className="stack" id="acct" noValidate style={{ marginTop: 14 }} onSubmit={e => { e.preventDefault(); doJoin(); }}>
        <div className="two">
          <label className={'field' + (err.first ? ' bad' : '')}><span>{W("First name")}</span><input id="acct-first" name="first" autoComplete="given-name" autoCapitalize="words" enterKeyHint="next" value={first} onChange={e => { setFirst(e.target.value); setErr({}); }} />{err.first ? <span className="err" role="alert">{err.first}</span> : null}</label>
          <label className="field"><span>{W("Last name")}</span><input name="last" autoComplete="family-name" autoCapitalize="words" enterKeyHint="next" value={last} onChange={e => setLast(e.target.value)} /></label>
        </div>
        <label className={'field' + (err.email ? ' bad' : '')}><span>{W("Email · for receipts (optional)")}</span><input id="acct-email" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" enterKeyHint="done" placeholder={W("you@example.com")} value={email} onChange={e => { setEmail(e.target.value); setErr({}); }} />{err.email ? <span className="err" role="alert">{err.email}</span> : null}</label>
        <div className="card acct-sw">
          <Sw on={prefs.dealTexts} b={W("Deals by text")} s={W("New offers and codes, now and then. Reply STOP to end them.")} onClick={() => setPrefs({ ...prefs, dealTexts: !prefs.dealTexts })} />
          <Sw on={prefs.dealEmails} b={W("Deals by email")} s={W("This week’s offers in your inbox.")} onClick={() => { setPrefs({ ...prefs, dealEmails: !prefs.dealEmails }); setErr({}); }} />
        </div>
      </form>
      {err.form ? <p className="addr-err" role="alert">{err.form}</p> : null}
      <p className="acct-fine">{W("Texts about your orders (ready, on its way) are on; you can turn them off in your account. By joining you agree to the")}{' '}<a href="/loyalty" target="_blank" rel="noopener">{W("rewards terms")}</a>. Change these choices or delete your account any time.</p>
    </div>
    <div className="sh-foot"><BusyBtn busy={busy} busyLabel={W("Joining…")} label={W("Join and get {points} points", { points: joinPts() })} onClick={doJoin} id="acct-join" /></div>
  </>;

  return <>
    <AHead k={change ? W("Your account") : W("Sanpeggio’s Rewards · optional")} t={change ? W("New mobile number") : W("Sign in or join")} />
    <div className="sh-body">
      {change ? <p className="it-d" style={{ marginTop: 0 }}>{W("We’ll text a code to the new number to check it’s yours. Your points, addresses and favorites stay as they are.")}</p> : <>
        <img className="rw-banner" src="/assets/img/app/rewards-wide.webp" alt="Sanpeggio’s reward coins on a cheese pizza" width={1200} height={516} />
        <ul className="acct-perks">
          <li><I n="star" /><span><b>{joinPts()} {" "}{W("points for joining")}</b>{W(", then")}{" "}{R.pts === 1 ? W("a point") : `${R.pts} points`} {" "}{W("for every dollar")}</span></li>
          <li><I n="gift" /><span>{R.reward} points = {rwGift()}</span></li>
          <li><I n="heart" /><span>{W("Favorites, saved addresses and one-tap reorder on every device")}</span></li>
        </ul>
        <p className="it-d">{W("Enter your mobile number and we’ll text you a {value}-digit code. No password to remember.", { value: CODE_LEN })}</p>
      </>}
      <form id="acct" noValidate style={{ marginTop: 14 }} onSubmit={e => { e.preventDefault(); send(); }}>
        <label className={'field' + (err.phone ? ' bad' : '')}><span>{change ? W("New mobile number") : W("Mobile number")}</span><input id="acct-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="send" placeholder="(205) 555-0142" value={phone} aria-invalid={err.phone ? 'true' : undefined} onChange={e => { setPhone(phoneTyping(e.target.value)); if (err.phone) setErr({}); }} />{err.phone ? <span className="err" role="alert">{err.phone}</span> : null}</label>
      </form>
      <p className="acct-fine">{W("We text this number for your code{value}. Message and data rates may apply.", { value: change ? '' : (" " + W("and about your orders")) })}</p>
    </div>
    <div className="sh-foot acct-foot"><BusyBtn busy={busy} busyLabel={W("Sending…")} label={W("Text me a code")} onClick={() => send()} id="acct-send" />{change ? null : <button className="link acct-guest" type="button" onClick={() => closeSheet()}>{W("Not now, order as a guest")}</button>}</div>
  </>;
}
