// POST {op, ...} -> every change the admin page can make. Each field is checked against schema.js, then the whole document.
//   set     {type, key, set}          edit
//   new     {type, set}               add (a dish, topping, deal, store or menu section)
//   remove  {type, key} / restore     take away (kept in the store, so it can be brought back)
//   order   {type, keys}              new order
//   soldout {type, key, store, on}    sold out for today in one store, or in all of them
//   page    {key, set, texts, images} words and pictures of a page
import { everyMethod, send, jsonBody, fail } from '@/lib/admin/http';
import { guard } from '@/lib/admin/session';
import { query, mutate, patchDoc, key } from '@/lib/admin/sanity';
import { check, context, whole, clean, types, PAGES, ASSET } from '@/lib/admin/check';
import { codesOf, saveCodes, takenCode, type Code } from '@/lib/admin/promo';

export const dynamic = 'force-dynamic';

const idOf = (type: string, k: string) => (types[type].single ? type : `${type}-${k}`);
const slug = (s: string) => String(s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'item';
const KEY = /^[a-z0-9][a-z0-9-]{0,60}$/;
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const HOURS = [1, 2, 3, 4, 5, 6, 0].map((day) => ({ _key: 'd' + day + 'hours', _type: 'row', day, open: '11:00', close: '22:00', closed: false }));
// what a new document starts with
const START: Record<string, Record<string, unknown>> = {
  dish: { kind: 'simple', description: '', group: '', badge: '', sizes: [], choices: [], pairs: [], sayAs: '', soldOut: [], hidden: true },
  topping: { inBuilder: true, hidden: false, soldOut: [] },
  category: { line: '', note: '', extras: [], hidden: true },
  deal: { kind: 'bundle', tag: '', line: '', parts: [], days: [], auto: false, combine: false, hidden: true },
  store: { hours: HOURS, closedDates: [], paused: false, pausedText: '', minutes: 18, delivery: true, hidden: true },
};

async function find(type: string, k: string) {
  if (!types[type]) fail(400, 'Unknown kind.');
  if (!types[type].single && !KEY.test(k || '')) fail(400, 'Bad request.');
  const d = await query('*[_id == $id][0]', { id: idOf(type, k) });
  if (!d) fail(404, 'That was not found. Refresh the page.');
  return d;
}

// a deal's extra codes are kept apart from it (privately); here they are taken out of what is saved and checked
async function dealCodes(set: Record<string, any>, next: Record<string, any>, deal: string, unset: string[] = []): Promise<{ codes: Code[]; changed: boolean }> {
  const changed = 'codes' in set, codes: Code[] = changed ? set.codes : deal ? await codesOf(deal) : []; delete set.codes; delete next.codes;
  if ('modes' in set) { set.deliveryOnly = false; next.deliveryOnly = false; }   // the older switch, now one of the order types
  if ('buyItems' in set && next.rule === 'bogo') for (const k of ['dish', 'dishSize']) { delete set[k]; delete next[k]; unset.push(k); }   // the older single dish
  const main = next.kind === 'code' ? String(next.code || '') : '', l = codes.map((c) => c.code), twice = l.find((c, i) => l.indexOf(c) !== i || c === main);
  if (changed && twice) fail(400, `The code ${twice} is there twice.`);
  if (changed) codes.forEach((c) => { if (c.starts && c.ends && c.ends < c.starts) fail(400, `The code ${c.code} ends before it starts.`); });
  if (next.kind === 'code') { const t = await takenCode([...(main ? [main] : []), ...(changed ? l : [])], deal || '-'); if (t) fail(400, `Another deal already uses the code ${t}.`); }
  return { codes, changed };
}

export const { GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS } = everyMethod(async (req) => {
  guard(req, 'POST');
  const b = await jsonBody(req), T = types[b.type];

  if (b.op === 'set') {
    const doc = await find(b.type, b.key), { set, unset } = check(b.type, b.set, await context());
    if (!Object.keys(set).length && !unset.length) fail(400, 'Nothing to save.');
    const next = { ...doc, ...set }; unset.forEach((k) => delete next[k]);
    const pc = b.type === 'deal' ? await dealCodes(set, next, doc.key, unset) : null;
    whole(b.type, next, pc ? pc.codes.length : 0);
    if (b.type === 'category' && next.hidden && doc.key === 'homestyle') fail(400, 'The first section has to stay.');
    if (b.type === 'dish' && next.hidden && doc.key === 'byo') fail(400, 'Build Your Own has to stay on the menu.');
    if (b.type === 'store' && next.hidden && !(await query('count(*[_type == "store" && archived != true && hidden != true && _id != $id && !(_id in path("drafts.**"))])', { id: doc._id }))) fail(400, 'Keep at least one store.');
    if (pc && pc.changed) await saveCodes(doc.key, pc.codes);
    if (Object.keys(set).length || unset.length) await patchDoc(doc._id, set, unset);
    return send(200, { ok: true });
  }

  if (b.op === 'new') {
    if (!T || !T.add) fail(400, 'Unknown kind.');
    const { set } = check(b.type, b.set, await context()), name = set[T.label];
    if (!name) fail(400, 'Give it a name.');
    if (b.type === 'dish' && !set.section) fail(400, 'Choose the menu section.');
    const taken = new Set(await query('*[_type == $t].key', { t: b.type })), base = slug(name); let k = base, n = 2;
    while (taken.has(k) || (b.type === 'category' && k === 'build')) k = `${base.slice(0, 36)}-${n++}`;
    const pc = b.type === 'deal' ? await dealCodes(set, set, '') : null;
    if (pc) whole('deal', { ...START.deal, ...set }, pc.codes.length);   // a deal is checked at once: the form says what is missing
    const max = await query('math::max(*[_type == $t && !(_id in path("drafts.**"))].order)', { t: b.type });
    const doc = { ...START[b.type], ...set, hidden: true, _id: idOf(b.type, k), _type: b.type, key: k, order: (max || 0) + 1 };   // stays off the site until it is switched on
    if (pc && pc.codes.length) await saveCodes(k, pc.codes);
    await mutate([{ create: doc }]);
    return send(200, { ok: true, key: k });
  }

  if (b.op === 'remove' || b.op === 'restore') {
    if (!T || !T.add) fail(400, 'This cannot be removed. You can hide it instead.');
    const doc = await find(b.type, b.key);
    if (b.op === 'remove') {
      if (b.type === 'dish' && ['byo', 'pepperoni', 'cheese'].includes(doc.key)) fail(400, 'This one is part of the pizza builder. You can change it, but not remove it.');
      if (b.type === 'category' && (['build', 'homestyle', 'favorites'].includes(doc.key) || await query('count(*[_type == "dish" && section == $k && archived != true && !(_id in path("drafts.**"))])', { k: doc.key }))) fail(400, 'Move its dishes to another section first. You can also hide the section.');
      if (b.type === 'store' && !(await query('count(*[_type == "store" && archived != true && hidden != true && _id != $id && !(_id in path("drafts.**"))])', { id: doc._id }))) fail(400, 'Keep at least one store.');
    }
    await patchDoc(doc._id, { archived: b.op === 'remove' });
    return send(200, { ok: true });
  }

  if (b.op === 'order') {
    if (!T || !T.sort || !Array.isArray(b.keys) || b.keys.length > 300 || b.keys.some((k: unknown) => !KEY.test(k as string))) fail(400, 'Bad request.');
    const have: any[] = await query('*[_type == $t && archived != true && !(_id in path("drafts.**"))]{_id, key, order}', { t: b.type }), by = new Map(have.map((x) => [x.key, x]));
    const list: string[] = b.keys.filter((k: string) => by.has(k)), slots = list.map((k) => by.get(k).order).sort((x, y) => x - y);   // the same places, in the new order
    const uniq = new Set(slots).size === slots.length;
    const m = list.map((k, i) => ({ patch: { id: by.get(k)._id, set: { order: uniq ? slots[i] : i + 1 } } })).filter((x, i) => by.get(list[i]).order !== x.patch.set.order);
    if (m.length) await mutate(m);
    return send(200, { ok: true });
  }

  if (b.op === 'soldout') {
    if (!T || !T.soldOut) fail(400, 'Unknown kind.');
    const doc = await find(b.type, b.key), stores: string[] = await query('*[_type == "store" && archived != true && !(_id in path("drafts.**"))].key');
    if (b.store !== 'all' && !stores.includes(b.store)) fail(400, 'Unknown store.');
    const day = today(), set = new Set<string>((doc.soldOut || []).filter((x: any) => x.day >= day).flatMap((x: any) => (x.store === 'all' ? stores : [x.store])));
    (b.store === 'all' ? stores : [b.store]).forEach((s: string) => (b.on ? set.add(s) : set.delete(s)));
    await patchDoc(doc._id, { soldOut: [...set].map((store) => ({ _key: key(), _type: 'row', store, day })) });
    return send(200, { ok: true, soldOut: [...set].map((store) => ({ store, day })) });
  }

  if (b.op === 'page') {
    const P = PAGES[b.key]; if (!P) fail(404, 'That page was not found.');
    const id = 'page-' + b.key, doc = (await query('*[_id == $id][0]', { id })) || {}, { set, unset } = check('page', b.set || {}, { lists: {} });
    if (set.hidden && ['menu', 'locations', 'shared'].includes(b.key)) fail(400, 'This page has to stay.');
    const texts = new Map<string, string>((doc.texts || []).map((x: any) => [x.k, x.v])), images = new Map<string, unknown>((doc.images || []).map((x: any) => [x.k, x.photo]));
    for (const [k, v] of Object.entries(b.texts || {})) {
      const f = P.fields.find((x) => x.k === k && x.type === 'text'); if (!f) return fail(400, 'Unknown text.');
      const s = v == null ? '' : clean(v, Math.max(140, Math.round(f.v.length * 1.6) + 60), true);
      if (!s || s === f.v) texts.delete(k); else texts.set(k, s);   // empty = the starting text again
    }
    for (const [k, v] of Object.entries<any>(b.images || {})) {
      if (!P.fields.some((x) => x.k === k && x.type === 'image')) fail(400, 'Unknown picture.');
      if (v == null) images.delete(k); else { if (!ASSET.test(v.asset || '')) fail(400, 'Please upload the picture again.'); images.set(k, { _type: 'image', asset: { _type: 'reference', _ref: v.asset } }); }
    }
    const row = (k: string, x: Record<string, unknown>) => ({ _key: k, _type: 'row', k, ...x });
    await mutate([{ createIfNotExists: { _id: id, _type: 'page', key: b.key, name: P.name } }]);
    await patchDoc(id, { ...set, texts: [...texts].map(([k, v]) => row(k, { v })), images: [...images].map(([k, photo]) => row(k, { photo })) }, unset);
    return send(200, { ok: true });
  }

  return fail(400, 'Bad request.');
});
