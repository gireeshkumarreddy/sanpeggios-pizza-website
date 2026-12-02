// GET -> everything the admin page edits, the form definitions, and the editable words and pictures of every page
import { everyMethod, send } from '@/lib/admin/http';
import { guard } from '@/lib/admin/session';
import { types, PAGES } from '@/lib/admin/check';
import { load } from '@/lib/cms/store';

export const dynamic = 'force-dynamic';

export const { GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS } = everyMethod(async (req) => {
  guard(req, 'GET');
  const content = await load({ fresh: true, token: process.env.SANITY_WRITE_TOKEN });
  const images = {};   // the pictures an owner put on pages, with their store ids
  return send(200, { content, types, pages: PAGES, images });
});
