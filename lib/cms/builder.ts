// The pizza builder's choices as the stores make them today, for anything not saved in the CMS yet:
// the photo each sauce, cheese choice and crust is drawn with, the sauces kept for their own pizzas, the cheese choices
export const SAUCE_LOOKS: Record<string, string> = { 'Homemade red': 'red', Alfredo: 'alfredo', BBQ: 'bbq', Pesto: 'pesto', 'Mild Buffalo': 'buffalo', 'Tikka masala': 'tikka', 'Nashville hot': 'buffalo' };
export const OWN_SAUCES = ['Tikka masala', 'Nashville hot'];
export const CHEESES = [
  { key: 'regular', name: 'Regular', looks: 'regular' },
  { key: 'light', name: 'Light', looks: 'light' },
  { key: 'extra', name: 'Extra', looks: 'extra' },
  { key: 'none', name: 'None', looks: 'none' },
];
const CRUST_LOOKS = ['ny', 'thin', 'cauli'];

export function fillBuilder(b: any) {
  const o = { ...(b || {}) };
  o.sauces = (o.sauces || []).map((x: any) => ({ ...x, looks: x.looks || SAUCE_LOOKS[x.name] || 'red', own: x.own ?? OWN_SAUCES.includes(x.name) }));
  o.crusts = (o.crusts || []).map((x: any) => ({ ...x, looks: x.looks || (CRUST_LOOKS.includes(x.key) ? x.key : 'ny'), noDeal: x.noDeal ?? x.key === 'cauli' }));
  if (!Array.isArray(o.cheeses) || !o.cheeses.length) o.cheeses = CHEESES.map((x) => ({ ...x }));
  if (!(o.defaultSize >= 0 && o.defaultSize <= 3)) o.defaultSize = 2;
  return o;
}
