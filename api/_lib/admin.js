// Shared helpers for the admin page (/admin). Runs as serverless functions.
// Needs SANITY_WRITE_TOKEN, SESSION_SECRET and ADMIN_PASSWORD in the project's environment variables.
const crypto = require('crypto');
const { PROJECT, API, dataset } = require('./store');
const { types, DAYS } = require('./schema');

const COOKIE = 'sp_admin';
const LIFE = 30;   // days signed in

class HttpError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const fail = (code, msg) => { throw new HttpError(code, msg); };

function send(res, code, obj, headers = {}) {
  res.statusCode = code;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-robots-tag', 'noindex');
  for (const k of Object.keys(headers)) res.setHeader(k, headers[k]);
  res.end(JSON.stringify(obj));
}

// every handler goes through this: errors become a short message, never a stack trace
const handler = (fn) => async (req, res) => {
  try { await fn(req, res); } catch (e) {
    if (e instanceof HttpError) return send(res, e.code, { error: e.message });
    console.error(e);
    send(res, 500, { error: 'Something went wrong. Try again in a minute.' });
  }
};

function setupError() {
  const miss = ['SANITY_WRITE_TOKEN', 'SESSION_SECRET', 'ADMIN_PASSWORD'].filter((k) => !process.env[k]);
  if (miss.length) return 'The admin page is not set up yet (missing ' + miss.join(', ') + ').';
  if (process.env.SESSION_SECRET.length < 32) return 'SESSION_SECRET is too short.';
  return null;
}

// request body: the host may already have parsed it; locally we read the stream
async function rawBody(req, limit) {
  if (req.body !== undefined && req.body !== null) {
    const b = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
    if (b.length > limit) fail(413, 'That is too big.');
    return b;
  }
  const chunks = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > limit) fail(413, 'That is too big.'); chunks.push(c); }
  return Buffer.concat(chunks);
}
async function jsonBody(req) {
  const b = await rawBody(req, 300 * 1024);
  try { const j = JSON.parse(b.toString('utf8') || '{}'); if (!j || typeof j !== 'object') throw 0; return j; } catch (e) { fail(400, 'Bad request.'); }
}

// signed session cookie: base64url(payload).hmac. The password is part of the signature, so changing it signs everyone out.
const mac = (p) => crypto.createHmac('sha256', process.env.SESSION_SECRET + '|' + crypto.createHash('sha256').update(String(process.env.ADMIN_PASSWORD)).digest('hex')).update(p).digest('base64url');
function sign(payload) { const p = Buffer.from(JSON.stringify(payload)).toString('base64url'); return p + '.' + mac(p); }
function verify(tok) {
  if (!tok || tok.indexOf('.') < 0) return null;
  const [p, s] = tok.split('.'), a = Buffer.from(String(s)), b = Buffer.from(mac(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const v = JSON.parse(Buffer.from(p, 'base64url').toString('utf8')); return v.exp > Date.now() ? v : null; } catch (e) { return null; }
}
function cookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) try { out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); } catch (e) { /* not ours */ } });
  return out;
}
function sessionCookie(value, maxAge) {
  const secure = process.env.ADMIN_LOCAL ? '' : '; Secure';
  return `${COOKIE}=${value}; HttpOnly${secure}; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}
const newSession = () => sessionCookie(sign({ exp: Date.now() + LIFE * 864e5, v: 1 }), LIFE * 86400);
const endSession = () => sessionCookie('', 0);

// method + set-up + signed-in check; writes also need our header and the same origin (blocks other sites posting)
function guard(req, method, { auth = true } = {}) {
  if (req.method !== method) fail(405, 'Not allowed.');
  const se = setupError(); if (se) fail(503, se);
  if (method !== 'GET') {
    if (req.headers['x-admin'] !== '1') fail(403, 'Not allowed.');
    const o = req.headers.origin;
    if (o) { let host = ''; try { host = new URL(o).host; } catch (e) { fail(403, 'Not allowed.'); } if (host !== req.headers.host) fail(403, 'Not allowed.'); }
  }
  if (auth && !verify(cookies(req)[COOKIE])) fail(401, 'Please sign in again.');
}

// the content store, with the server-side key
async function sanity(p, opts = {}) {
  const r = await fetch(`https://${PROJECT}.api.sanity.io/${API}${p}`, { ...opts, headers: { authorization: `Bearer ${process.env.SANITY_WRITE_TOKEN}`, ...(opts.headers || {}) } });
  const t = await r.text(); let j = null; try { j = JSON.parse(t); } catch (e) { /* not json */ }
  if (!r.ok) { console.error('sanity', r.status, t.slice(0, 300)); fail(502, 'Could not reach the content store. Try again in a minute.'); }
  return j;
}
async function query(q, params = {}) {
  const qs = new URLSearchParams({ query: q, perspective: 'raw' });
  for (const k of Object.keys(params)) qs.set('$' + k, JSON.stringify(params[k]));
  return (await sanity(`/data/query/${dataset()}?${qs}`)).result;
}
const mutate = (mutations) => sanity(`/data/mutate/${dataset()}?returnIds=true&visibility=sync`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mutations }) });
// the same patch on the published document and on an open Studio draft of it (so a later Publish cannot undo it)
async function patchDoc(id, set, unset) {
  const draft = await query('*[_id == $d][0]._id', { d: 'drafts.' + id });
  const p = (x) => ({ patch: { id: x, ...(set && Object.keys(set).length ? { set } : {}), ...(unset && unset.length ? { unset } : {}) } });
  return mutate(draft ? [p(id), p(draft)] : [p(id)]);
}
const key = () => crypto.randomBytes(6).toString('hex');

// ---------- checking what comes in, field by field, against schema.js
const clean = (v, max, lines) => String(v).replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, ' ').replace(lines ? /[ \t]+/g : /\s+/g, ' ').trim().slice(0, max);
const ASSET = /^image-[a-f0-9]{20,}-\d+x\d+-(png|jpg|jpeg|webp|avif|gif)$/;
const lists = {};   // filled per request: { dish: Set, category: Set, topping: Set, sauce: Set }

function value(f, v, name, ctx) {
  const bad = (m) => fail(400, `${f.label || name}: ${m}`);
  switch (f.type) {
    case 'text': { if (v == null) v = ''; if (typeof v !== 'string') bad('write some text.'); let s = clean(v, f.max, !!f.rows); if (f.upper) s = s.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (f.required && !s) bad('please fill this in.'); return s; }
    case 'long': { if (v == null) v = ''; if (typeof v !== 'string') bad('write some text.'); const s = clean(v, f.max, true); if (f.required && !s) bad('please fill this in.'); return s; }
    case 'bool': return v === true;
    case 'num': {
      if (v === '' || v == null) { if (f.required) bad('please fill this in.'); return null; }
      const n = Number(v); if (!isFinite(n) || n < f.min || n > f.max) bad(`must be a number from ${f.min} to ${f.max}.`);
      return f.int ? Math.round(n) : Math.round(n * 10 ** (f.dp ?? 2)) / 10 ** (f.dp ?? 2);
    }
    case 'nums': { if (v == null) return []; if (!Array.isArray(v) || v.length > 8) bad('bad prices.'); return v.map((x) => { const n = Number(x); if (x === '' || x == null || !isFinite(n) || n < 0 || n > 999.99) bad('every price must be a number.'); return Math.round(n * 100) / 100; }); }
    case 'date': { if (!v) return null; if (!/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v)) bad('pick a date.'); return v; }
    case 'time': { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(v || '')) bad('times look like 11:00 or 22:30.'); return v; }
    case 'select': {
      if (v === '' || v == null) { if (f.required) bad('please choose one.'); return Array.isArray(f.from) && typeof (f.from[0] || [])[0] === 'number' ? fail(400, 'Bad choice.') : ''; }
      const okList = Array.isArray(f.from) ? f.from.map((x) => x[0]) : ctx.lists[f.from];
      if (!okList || !(okList.has ? okList.has(v) : okList.includes(v)) || (f.not || []).includes(v)) bad('please choose one from the list.');
      return v;
    }
    case 'many': { if (v == null) return []; if (!Array.isArray(v) || v.length > (f.max || 60)) bad('too many.'); const ok = ctx.lists[f.from]; const out = [...new Set(v.map((x) => (f.from === 'day' || f.from === 'pizzaSizeIndex' ? Number(x) : x)))]; if (out.some((x) => !ok || !ok.has(x))) bad('please choose from the list.'); return out; }
    case 'image': { if (v == null) return null; const a = v.asset; if (!ASSET.test(a || '')) bad('please upload the picture again.'); return { _type: 'image', asset: { _type: 'reference', _ref: a } }; }
    case 'list': {
      if (v == null) return []; if (!Array.isArray(v) || v.length > f.max) bad('too many lines.');
      return v.map((row) => {
        if (!row || typeof row !== 'object') bad('bad line.');
        const o = { _key: /^[a-z0-9]{6,20}$/i.test(row._key || '') ? row._key : key(), _type: 'row' };
        for (const k of Object.keys(f.of)) { const x = value(f.of[k], row[k], k, ctx); if (x !== null) o[k] = x; }
        for (const k of ['key', 'image']) if (typeof row[k] === 'string' && row[k]) o[k] = clean(row[k], 60);   // the built-in picture and the line's own id stay with it
        return o;
      });
    }
    default: fail(400, 'Unknown field.');
  }
}

// { field: value } -> { set, unset }, only fields the schema knows
function check(type, set, ctx) {
  const T = types[type]; if (!T) fail(400, 'Unknown kind.');
  const out = {}, un = [];
  for (const k of Object.keys(set || {})) {
    const f = T.fields[k]; if (!f) fail(400, 'Unknown field: ' + k);
    const v = value(f, set[k], k, ctx);
    if (v === null) un.push(k); else out[k] = v;
  }
  return { set: out, unset: un };
}

async function context() {
  const r = await query(`{"dish": *[_type == "dish" && !(_id in path("drafts.**")) && archived != true].key, "category": *[_type == "category" && !(_id in path("drafts.**")) && archived != true].key, "topping": *[_type == "topping" && !(_id in path("drafts.**")) && archived != true].key, "store": *[_type == "store" && !(_id in path("drafts.**")) && archived != true].key, "sauce": *[_id == "builder"][0].sauces[].name}`);
  const L = Object.fromEntries(Object.entries(r).map(([k, v]) => [k, new Set(v || [])]));
  L.dishOrLarge = new Set([...L.dish, '_large']); L.day = new Set([0, 1, 2, 3, 4, 5, 6]); L.pizzaSizeIndex = new Set([0, 1, 2, 3]); L.pizzaSizes = new Set();
  return { lists: L };
}

// what must be true of a whole document, so no edit can break the menu
function whole(type, d) {
  if (type === 'dish') {
    if (d.kind === 'pizza' && (!Array.isArray(d.prices) || d.prices.length !== 4 || d.prices.some((p) => !(p > 0)))) fail(400, 'Give the pizza a price for each of the four sizes.');
    if (d.kind === 'simple') {
      const sz = (d.sizes || []).filter((x) => x.name), ch = d.choices || [];
      if (sz.some((x) => !(x.price > 0)) && sz.length) fail(400, 'Every size needs a price.');
      if (!sz.length && !(ch[0] && ch[0].pick === 'one' && (ch[0].options || []).length && ch[0].options.every((o) => (o.prices || [])[0] > 0))) fail(400, 'Add at least one size with a price.');
      ch.forEach((g) => { if (!(g.options || []).length) fail(400, `Add answers to “${g.title}”, or remove it.`); });
    }
  }
  if (type === 'deal') {
    if (d.kind === 'bundle' && !(d.price > 0)) fail(400, 'Give the deal a price.');
    if (d.kind === 'code') {
      if (!d.code) fail(400, 'Give the code its word, for example PIZZA10.'); if (!d.rule) fail(400, 'Choose what the code does.');
      if (['bogo', 'free'].includes(d.rule) && !d.dish) fail(400, 'Choose the dish the code is for.');
      if (['percent', 'amount'].includes(d.rule) && !(d.percent > 0)) fail(400, 'Write how much the code takes off.');
    }
    if (d.starts && d.ends && d.ends < d.starts) fail(400, 'The deal ends before it starts.');
  }
  if (type === 'builder') { if ((d.sizes || []).length !== 4 || d.sizes.some((x) => !(x.price > 0))) fail(400, 'All four pizza sizes need a price.'); if (!(d.sauces || []).some((x) => !x.hidden)) fail(400, 'Keep at least one sauce.'); }
  if (type === 'catering' && ((d.tiers || []).length !== 3 || d.tiers.some((x) => !(x.price > 0)))) fail(400, 'All three group sizes need a price.');
  if (type === 'store') { if (!(Math.abs(d.lat) > 0) || !(Math.abs(d.lon) > 0)) fail(400, 'The store needs its place on the map (latitude and longitude).'); (d.hours || []).forEach((h) => { if (!h.closed && h.open === h.close) fail(400, 'Opening and closing time cannot be the same.'); }); }
}

module.exports = { send, handler, fail, guard, jsonBody, rawBody, newSession, endSession, setupError, query, mutate, patchDoc, sanity, dataset, key, check, context, whole, clean, types, DAYS, ASSET };
