// The US Census address finder (free, no key): a street address -> the address as the finder writes it and its place on the map.
// null = no such address; 'down' = the finder did not answer in time. Used for delivery addresses (/api/geo) and for a store's
// place on the map when its street is saved in the admin.
const FINDER = 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=';
const tidy = (a: string) => a.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/, ([A-Za-z]{2}), (\d{5})$/, (m, st, zip) => `, ${st.toUpperCase()} ${zip}`);

export type Place = { address: string; lat: number; lon: number };

export async function findAddress(q: string, ms = 4000): Promise<Place | null | 'down'> {
  q = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 160);
  if (q.length < 6 || !/\d/.test(q) || !/[a-z]{3}/i.test(q)) return null;   // a street address has a number and a street name
  if (!/\b(AL|Alabama)\b|\b\d{5}\b/i.test(q)) q += ', AL';                   // every store is in Alabama
  try {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), ms);
    const r = await fetch(FINDER + encodeURIComponent(q), { signal: ctl.signal, headers: { accept: 'application/json' }, next: { revalidate: 2592000 } });
    clearTimeout(timer);
    if (!r.ok) return 'down';
    const m = ((await r.json()).result || {}).addressMatches || [];
    if (!m.length) return null;
    const best = m[0];
    return { address: tidy(best.matchedAddress), lat: +best.coordinates.y.toFixed(5), lon: +best.coordinates.x.toFixed(5) };
  } catch {
    return 'down';
  }
}
