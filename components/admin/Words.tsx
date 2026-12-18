'use client';
// Wording: every button, heading and message of the ordering app, by screen. Type new wording next to any line and save;
// Reset puts the built-in text back. Blanks such as {store} are filled in by the site, so a new wording keeps them.
import { useMemo, useState } from 'react';
import { useAdmin } from './context';
import LIST from '@/lib/cms/words-list.json';
import { blanks } from '@/lib/cms/words';

const ALL = LIST as { t: string; s: string[] }[];
const SCREENS = [...new Set(ALL.map((x) => x.s[0]))];
const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[’‘]/g, "'");

export function Words() {
  const { D, A, pending } = useAdmin();
  const saved: Record<string, string> = useMemo(() => Object.fromEntries(((D.content.words as any[]) || []).filter((r) => r && r.from && r.to).map((r) => [r.from, r.to])), [D.content.words]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [q, setQ] = useState(''), [scr, setScr] = useState(''), [onlyChanged, setOnly] = useState(false);
  const val = (t: string) => (t in draft ? draft[t] : saved[t] || '');
  const dirty = Object.keys(draft).filter((t) => (draft[t] || '').trim() !== (saved[t] || ''));
  const bad = dirty.filter((t) => draft[t].trim() && blanks(draft[t]).join() !== blanks(t).join());
  const nq = norm(q.trim());
  const shown = ALL.filter((x) => (!scr || x.s.includes(scr)) && (!onlyChanged || val(x.t)) && (!nq || norm(x.t).includes(nq) || norm(val(x.t)).includes(nq)));
  const busy = 'words' in pending;
  const save = async () => {
    if (bad.length) return A.toast(`Keep the blanks in “${bad[0]}”: ${blanks(bad[0]).join(' ')}`);
    const next = { ...saved }; dirty.forEach((t) => { const v = draft[t].trim(); if (v) next[t] = v; else delete next[t]; });
    // kept on screen if the save fails; once saved, the boxes match what is stored and nothing is left to save
    await A.quick('words', true, { op: 'set', type: 'words', set: { items: Object.entries(next).map(([from, to]) => ({ from, to })) } }, dirty.length === 1 ? 'Wording saved. The site shows it within a minute.' : `${dirty.length} wordings saved. The site shows them within a minute.`);
  };
  const changedN = Object.keys(saved).length;
  return (
    <>
      <p className="lead">Every button, heading and message customers see while ordering. Type your own wording next to any line. Words in curly brackets, such as {'{store}'} or {'{price}'}, are filled in by the site: keep them in.</p>
      <section className="card words">
        <input className="search" type="search" placeholder="Find wording, e.g. Add to bag" aria-label="Find wording" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips" role="tablist" aria-label="Screen">
          <button className={'chip' + (!scr && !onlyChanged ? ' on' : '')} type="button" onClick={() => { setScr(''); setOnly(false); }}>All</button>
          <button className={'chip' + (onlyChanged ? ' on' : '')} type="button" onClick={() => setOnly((v) => !v)}>Changed ({changedN})</button>
          {SCREENS.map((s) => <button key={s} className={'chip' + (scr === s ? ' on' : '')} type="button" onClick={() => setScr(scr === s ? '' : s)}>{s}</button>)}
        </div>
        <p className="hint">{shown.length} of {ALL.length} lines</p>
        <ul className="rows wl">{shown.slice(0, 300).map((x) => {
          const v = val(x.t), ch = x.t in draft && (draft[x.t] || '').trim() !== (saved[x.t] || ''), off = v.trim() && blanks(v).join() !== blanks(x.t).join();
          return <li key={x.t} className={'row w-row' + (ch ? ' dirty' : '') + (off ? ' bad' : '')}>
            <label className="tx"><small>{x.s.join(' · ')}{saved[x.t] ? ' · changed' : ''}</small><span className="w-orig">{x.t}</span>
              <input type="text" value={v} placeholder="Same as above" maxLength={400} aria-label={`New wording for: ${x.t}`} onChange={(e) => setDraft((d) => ({ ...d, [x.t]: e.target.value }))} />
              {off ? <em className="bad">Keep {blanks(x.t).join(' ') || 'no curly brackets'}</em> : null}</label>
            {v ? <button className="btn sm" type="button" onClick={() => setDraft((d) => ({ ...d, [x.t]: '' }))}>Reset</button> : null}
          </li>;
        })}</ul>
        {shown.length > 300 ? <p className="hint">Showing the first 300. Search or pick a screen to see the rest.</p> : null}
      </section>
      {dirty.length ? <div className="savebar"><span className="grow">{dirty.length} change{dirty.length > 1 ? 's' : ''} not saved yet</span><button className="btn sm" type="button" disabled={busy} onClick={() => setDraft({})}>Undo</button><button className="btn sm red" type="button" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button></div> : null}
    </>
  );
}
