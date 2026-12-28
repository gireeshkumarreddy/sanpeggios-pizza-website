// What only the server knows about deals: the codes given out one by one, and how often a deal with a limit was used
// (app/api/promo). Nothing is asked for an order without such a code or deal.
import { S, totals, SPENT, CHECKING, typedCodes, ruleOf, emit, addDeals, save } from './engine';
import { W } from '@/lib/cms/words';

export type Refusal = { deal: string; code: string; msg: string };
// the answer, or null when there was no connection or the server could not say
export async function askPromo(op: string, body: Record<string, unknown>): Promise<any> {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
  try { const r = await fetch('/api/promo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op, ...body }), signal: c.signal, keepalive: op === 'release' }); return r.status < 500 ? await r.json() : null; }
  catch (e) { return null; } finally { clearTimeout(t); }
}
// the stores' counts of what is left today (only real orders on the live site take from them)
export async function askStock(op: string, body: Record<string, unknown>): Promise<any> {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 9000);
  try { const r = await fetch('/api/stock', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op, ...body }), signal: c.signal, keepalive: op === 'release' }); return r.status < 500 ? await r.json() : null; }
  catch (e) { return null; } finally { clearTimeout(t); }
}
const phoneNow = () => (S.profile && S.profile.phone) || (S.guest && S.guest.phone) || '';

// the deals on this order the server has to count
export const countedDeals = () => totals().deals.filter((d: any) => d.limited).map((d: any) => ({ deal: d.id, code: d.k[0] === '#' ? '' : d.k }));
const nameOf = (r: Refusal) => r.code || (ruleOf(r.code) || { label: '' }).label || '';
// deals that turned out to be used up are left out of the sums from here on; what to tell the customer
export function spend(refused: Refusal[]): string {
  const said = refused.map((r) => { const d = totals().deals.find((x: any) => x.id === r.deal); return `${nameOf(r) || (d && d.label) || W('That deal')} ${r.msg}.`; });
  refused.forEach((r) => { SPENT[r.code || '#' + r.deal] = r.msg; }); emit(); return said.join(' ');
}
// another phone number may still use a deal this one already did
export function forgetSpent() { const k = Object.keys(SPENT); if (!k.length) return; k.forEach((x) => delete SPENT[x]); emit(); }

// a typed code that is not on the website: is it one that was given out?
export async function findCode(code: string): Promise<{ ok: boolean; msg?: string; unknown?: boolean } | null> {
  const r = await askPromo('code', { code, phone: phoneNow() }); if (!r) return null;
  if (r.ok) { const docs = Array.isArray(r.docs) && r.docs.length ? r.docs : null; S.promo = { ...Object.fromEntries(Object.entries(S.promo || {}).filter(([k]) => typedCodes().includes(k))), [code]: { deal: r.deal, ...(docs ? { docs } : {}) } }; if (docs) addDeals(docs); }
  return r;
}
// a code kept on the bag from before that the website's data no longer names (its deal is off the website, or its code is
// private now): the server is asked again, so the code keeps working instead of showing as unknown
export async function recheckCodes() {
  const todo = typedCodes().filter(k => !ruleOf(k) && !(S.promo && S.promo[k])); if (!todo.length) return;
  todo.forEach(k => CHECKING.add(k)); emit();
  let found = 0;
  for (const k of todo) { const r = await findCode(k); CHECKING.delete(k); if (r && r.ok) found++; }
  if (found) save(); emit();   // the bag shows the code as known again (its deal may already be on the page)
}
