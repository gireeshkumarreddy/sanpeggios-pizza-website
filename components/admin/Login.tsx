'use client';
// The sign-in card. The hidden user name lets a password manager keep the password for this page.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { post } from './lib';

export function Login({ msg, focus, onSignedIn }: { msg: string; focus: number; onSignedIn: () => Promise<void> }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState(msg);
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => { setErr(msg); const t = setTimeout(() => box.current && box.current.focus(), 50); return () => clearTimeout(t); }, [msg, focus]);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr('');
    try { await post('login', { password: pw }); setPw(''); await onSignedIn(); } catch (er) { setErr((er as Error).message); }
    setBusy(false);
  }

  return (
    <main id="login" className="login">
      <form id="loginForm" className="lcard" autoComplete="on" onSubmit={submit}>
        <img src="/assets/img/logo.png" alt="Sanpeggio’s Pizza" width={190} height={117} />
        <h1>Admin</h1>
        <input type="text" name="username" autoComplete="username" defaultValue="Sanpeggio’s admin" hidden />
        <label className="f"><span>Password</span><input id="pw" ref={box} type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <p id="loginErr" className="err" role="alert">{err}</p>
        <button className="btn red wide" type="submit" disabled={busy}>Sign in</button>
        <p className="hint center">This device stays signed in for 30 days.</p>
      </form>
    </main>
  );
}
