// GET -> everything the admin page edits, the form definitions, and the editable words and pictures of every page
import { everyMethod, send } from '@/lib/admin/http';
import { guard } from '@/lib/admin/session';
import { types, PAGES } from '@/lib/admin/check';
import { load } from '@/lib/cms/store';
import { allCodes, usage } from '@/lib/admin/promo';
import { normalDeal } from '@/lib/cms/deal';

export const dynamic = 'force-dynamic';

export const { GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS } = everyMethod(async (req) => {
  guard(req, 'GET');
  const [content, codes, uses] = await Promise.all([load({ fresh: true, token: process.env.SANITY_WRITE_TOKEN }), allCodes(), usage()]);
  // each deal in today's shape, with its own codes (only the admin gets to see those) and how often it was used
  content.deals = content.deals.map((d: any) => ({ ...normalDeal(d), codes: (codes[d.key] || []).map(({ _key, code, note, starts, ends, single, off }) => ({ _key, code, note: note || '', starts: starts || '', ends: ends || '', single: !!single, off: !!off })) }));
  const images = {};   // the pictures an owner put on pages, with their store ids
  return send(200, { content, types, pages: PAGES, images, uses });
});
