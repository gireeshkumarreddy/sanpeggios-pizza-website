// GET -> everything the admin page edits, the form definitions, and the editable words and pictures of every page
import { fillBuilder } from '@/lib/cms/builder';
import { everyMethod, send } from '@/lib/admin/http';
import { guard } from '@/lib/admin/session';
import { fillDealSetup } from '@/lib/cms/presets';
import { canMenu, atStore, meOf, team, ROLES, canTeam } from '@/lib/admin/people';
import { types, PAGES } from '@/lib/admin/check';
import { load } from '@/lib/cms/store';
import { allCodes, allMains, usage } from '@/lib/admin/promo';
import { normalDeal } from '@/lib/cms/deal';
import { createMenu } from '@/lib/order/menu-data';

export const dynamic = 'force-dynamic';

// what the shop makes of the saved menu: the built-in copy when it cannot be used, and dishes that do not show
const WHY: Record<string, string> = {
  'menu too short': 'Fewer than 5 dishes are on the menu, or Build Your Own Pizza is hidden.',
  sizes: 'The pizza builder needs its 4 sizes.',
  'no stores': 'No store is taking orders.',
};
function shopCheck(c: any) {
  const m = createMenu(); let fallback = '';
  try { m.apply(JSON.parse(JSON.stringify(c))); } catch (e) { const k = (e as Error).message; fallback = WHY[k] || `Part of the menu could not be read (${k}).`; }
  const missing = fallback ? [] : (c.dishes || []).filter((d: any) => d && !d.hidden && d.name && !m.ITEM[d.key] && !(m.deals || []).some((x: any) => x.id === d.key)).map((d: any) => d.name);
  return { fallback, missing };
}

export const { GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS } = everyMethod(async (req) => {
  const who = await guard(req, 'GET'), menu = canMenu(who);
  const [content, codes, mains, uses, people] = await Promise.all([load({ fresh: true, token: process.env.SANITY_WRITE_TOKEN }), menu ? allCodes() : {}, menu ? allMains() : {}, menu ? usage() : {}, who.role === 'staff' ? [] : team()]);
  // each deal in today's shape, with its own codes (only the admin gets to see those) and how often it was used
  // (a main code the website does not show is kept with those codes: the form shows it in its place)
  content.deals = content.deals.map((d: any) => ({ ...normalDeal(d), ...(d.kind === 'code' && !d.code && (mains as Record<string, string>)[d.key] ? { code: (mains as Record<string, string>)[d.key] } : {}), codes: (codes[d.key] || []).map(({ _key, code, note, starts, ends, single, off }) => ({ _key, code, note: note || '', starts: starts || '', ends: ends || '', single: !!single, off: !!off })) }));
  // a store's team sees its own stores only (their stock and settings); the menu and deals are shared, to look at
  if (!menu) { content.stores = content.stores.filter((x: any) => atStore(who, x.key)); content.stock = content.stock.filter((x: any) => atStore(who, x.store)); }
  // the team accounts this person may manage (never a password)
  const ppl = (people as any[]).filter((p) => canTeam(who, p.role, p.stores || []) || p.key === who.id).map((p) => ({ key: p.key, name: p.name, login: p.login, role: p.role, stores: p.stores || [], off: !!p.off, self: p.key === who.id }));
  content.dealSetup = fillDealSetup(content.dealSetup);
  content.shopCheck = shopCheck(content);   // before the admin's own fill-ins, as the shop reads it
  content.builder = fillBuilder(content.builder);   // the builder's choices as made today, until they are first changed   // the built-in deal lists until they are first changed
  const images = {};   // the pictures an owner put on pages, with their store ids
  return send(200, { content, types, pages: PAGES, images, uses, me: meOf(who), people: ppl, roles: ROLES });
});
