// Reads the content store and gives it one tidy shape. Used by /api/content (the website and the ordering backend) and by the admin page.
const fs = require('fs');
const path = require('path');

const PROJECT = '2d40mtza';
const API = 'v2025-02-19';
const dataset = () => process.env.SANITY_DATASET || 'production';
const QUERY = fs.readFileSync(path.join(__dirname, 'query.groq'), 'utf8').replace(/\s+/g, ' ').trim();
const BUILT_IN = JSON.parse(fs.readFileSync(path.join(__dirname, 'content.json'), 'utf8'));

// takes the store's own bookkeeping (_id, _type, _key …) out, and empty pictures
function tidy(v) {
  if (Array.isArray(v)) return v.map(tidy);
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v)) if (k[0] !== '_') o[k] = tidy(v[k]);
    if ('url' in o && 'asset' in o && 'opaque' in o && !o.url) return null;
    return o;
  }
  return v;
}

function shape(r) {
  const c = tidy(r || {});
  const out = {};
  for (const k of ['settings', 'builder', 'catering']) out[k] = { ...BUILT_IN[k], ...(c[k] || {}) };
  for (const k of ['categories', 'dishes', 'toppings', 'deals', 'stores']) out[k] = c[k] && c[k].length ? c[k] : BUILT_IN[k];
  out.pages = {};
  for (const p of c.pages || []) {
    if (!p.key) continue;
    out.pages[p.key] = { title: p.title || '', description: p.description || '', hidden: !!p.hidden,
      texts: Object.fromEntries((p.texts || []).filter((x) => x.k && x.v).map((x) => [x.k, x.v])),
      images: Object.fromEntries((p.images || []).filter((x) => x.k && x.url).map((x) => [x.k, x.url])) };
  }
  out.version = c.version || '';
  return out;
}

// fresh = straight from the store (after a save); otherwise Sanity's own fast copy
async function load({ fresh = false, token = '', wait = 6000 } = {}) {
  const host = fresh ? 'api' : 'apicdn';
  const ac = new AbortController();
  const tm = setTimeout(() => ac.abort(), wait);
  try {
    const r = await fetch(`https://${PROJECT}.${host}.sanity.io/${API}/data/query/${dataset()}?perspective=published&query=${encodeURIComponent(QUERY)}`, { signal: ac.signal, headers: token ? { authorization: `Bearer ${token}` } : {} });
    if (!r.ok) throw new Error('store ' + r.status);
    return shape((await r.json()).result);
  } finally { clearTimeout(tm); }
}

module.exports = { load, shape, PROJECT, API, dataset, BUILT_IN, QUERY };
