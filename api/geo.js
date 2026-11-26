// GET /api/geo?q=<street address> -> { ok, address, lat, lon } for a delivery address, or { ok: false } when there is no such address.
// Uses the US Census address finder (free, no key). The address is only looked up, never stored. { ok: false, down: true }
// means the finder did not answer, so the app can still take the order.
const FINDER = 'https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=';
const tidy = (a) => a.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/, ([A-Za-z]{2}), (\d{5})$/, (m, st, zip) => `, ${st.toUpperCase()} ${zip}`);

module.exports = async (req, res) => {
  const send = (code, o) => { res.statusCode = code; res.setHeader('content-type', 'application/json; charset=utf-8'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(o)); };
  let q = '';
  try { q = String(new URL(req.url, 'http://x').searchParams.get('q') || '').replace(/\s+/g, ' ').trim().slice(0, 160); } catch (e) { /* none */ }
  if (q.length < 6 || !/\d/.test(q) || !/[a-z]{3}/i.test(q)) return send(200, { ok: false });   // a street address has a number and a street name
  if (!/\b(AL|Alabama)\b|\b\d{5}\b/i.test(q)) q += ', AL';                                     // every store is in Alabama
  try {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 7000);
    const r = await fetch(FINDER + encodeURIComponent(q), { signal: ctl.signal, headers: { accept: 'application/json' } }); clearTimeout(timer);
    if (!r.ok) return send(200, { ok: false, down: true });
    const m = ((await r.json()).result || {}).addressMatches || [];
    if (!m.length) return send(200, { ok: false });
    const best = m[0];
    return send(200, { ok: true, address: tidy(best.matchedAddress), lat: +best.coordinates.y.toFixed(5), lon: +best.coordinates.x.toFixed(5) });
  } catch (e) {
    return send(200, { ok: false, down: true });
  }
};
