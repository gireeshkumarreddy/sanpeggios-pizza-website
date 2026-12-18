// Wording the owner changed in the admin (Wording screen): the text as built in -> what to say instead.
// W('Add to bag') gives the owner's wording, or the built-in text; {n}-style blanks are filled from the values given.
let OV: Record<string, string> = {};
export const setWords = (rows: any) => { OV = Object.fromEntries((Array.isArray(rows) ? rows : []).filter((r: any) => r && r.from && typeof r.to === 'string' && r.to.trim()).map((r: any) => [r.from, r.to])); };
export function W(s: string, v?: Record<string, any>) {
  const o = OV[s] ?? s;
  return v ? o.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? String(v[k]) : m)) : o;
}
// the blanks a text has ({n}, {store} …): a new wording keeps the same ones
export const blanks = (s: string) => [...new Set((String(s || '').match(/\{\w+\}/g) || []))].sort();
