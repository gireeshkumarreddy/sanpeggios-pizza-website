// What anyone may see of the saved content: the website pages and /api/content get this copy, never the whole store.
// A switched-off deal is not in it at all, and neither is a deal kept off the website: its code still works when it is
// typed, and then the server answers with the deal (dealsFor, app/api/promo). A meal deal kept off the website that a deal
// shown there leads to stays in, without a card. A main code is in it only where it is shown (codeShown); elsewhere it is
// taken out, with the owner's own words that name it.
import { onSite, codeShown, dealRefs } from './deal';

type Doc = Record<string, any>;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// "Code BOGOPASTA", "use code SAVE20": a code written into the owner's own text, also once the code itself is private
export const CODE_WORDS = /\b[Cc][Oo][Dd][Ee]\b[\s:]*[A-Z0-9]{4,}\b/;
// the sentences of a text that do not name the code
export function without(text: unknown, code: string): string {
  const s = String(text || ''); if (!s) return s;
  const re = code ? new RegExp(`\\b${esc(code)}\\b`, 'i') : null, names = (x: string) => (re ? re.test(x) : false) || CODE_WORDS.test(x);
  if (!names(s)) return s;
  return (s.match(/[^.!?]+[.!?]*\s*/g) || [s]).filter((x) => !names(x)).join('').trim();
}
export function publicDeal(d: Doc, keep = ''): Doc {
  if (d.kind !== 'code' || codeShown(d) || (d.code && d.code === keep)) return d;
  const c = String(d.code || ''), o: Doc = { ...d, code: '' };
  for (const k of ['tag', 'line', 'codeName', 'needs']) if (k in o) o[k] = without(o[k], c);
  if (c && new RegExp(`\\b${esc(c)}\\b`, 'i').test(String(o.title || ''))) o.title = String(o.title).replace(new RegExp(`\\s*\\b${esc(c)}\\b\\s*`, 'ig'), ' ').trim() || 'Offer';
  if (CODE_WORDS.test(String(o.title || ''))) o.title = String(o.title).replace(new RegExp(CODE_WORDS.source, 'g'), ' ').replace(/\s+/g, ' ').trim() || 'Offer';
  return o;
}
export function forPublic<T extends { deals?: Doc[] }>(c: T): T {
  const live = (c.deals || []).filter((d) => !d.hidden && !d.archived), shown = live.filter(onSite), need = new Set(shown.flatMap(dealRefs));
  return { ...c, deals: live.filter((d) => onSite(d) || (d.kind !== 'code' && need.has(d.key))).map((d) => (onSite(d) ? publicDeal(d) : { ...publicDeal(d), onSite: false })) };
}
// for a customer who typed a code: its deal (with the code, when it is the main one) and the meal deals it leads to,
// each without a card unless it is shown on the website anyway
export function dealsFor(c: { deals?: Doc[] }, key: string, code: string): Doc[] {
  const all = new Map((c.deals || []).filter((d) => !d.hidden && !d.archived).map((d) => [d.key, d])), d = all.get(key); if (!d) return [];
  const one = (x: Doc, k = '') => ({ ...publicDeal(x, k), onSite: onSite(x) && x.kind !== 'code' ? true : false });
  return [one(d, code), ...dealRefs(d).map((k) => all.get(k)).filter(Boolean).map((x) => one(x as Doc))];
}
