// GET -> everything the admin page edits, the form definitions, and the editable words and pictures of every page
const { handler, guard, send } = require('../_lib/admin');
const { load } = require('../_lib/store');
const { types } = require('../_lib/schema');
const PAGES = require('../_lib/page-fields.json');

module.exports = handler(async (req, res) => {
  guard(req, 'GET');
  const content = await load({ fresh: true, token: process.env.SANITY_WRITE_TOKEN });
  const images = {};   // the pictures an owner put on pages, with their store ids
  send(res, 200, { content, types, pages: PAGES, images });
});
