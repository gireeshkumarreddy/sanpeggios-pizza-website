// GET  -> the messages sent from the website's forms, newest first (signed-in admin only)
// POST {id, read: true|false} marks one read or unread; POST {id, remove: true} deletes it (and its file)
const { handler, guard, jsonBody, send, query, mutate, fail } = require('../_lib/admin');

module.exports = handler(async (req, res) => {
  if (req.method === 'GET') {
    guard(req, 'GET');
    const list = await query('*[_type == "message" && _id in path("inbox.**")] | order(at desc) [0...300] { "id": _id, form, formName, page, at, read, fields[] { label, answer }, file }');
    return send(res, 200, { messages: list || [] });
  }
  guard(req, 'POST');
  const b = await jsonBody(req), id = String(b.id || '');
  if (!/^inbox\.[0-9a-f-]{36}$/.test(id)) fail(400, 'Bad request.');
  if (b.remove) await mutate([{ delete: { id } }]);
  else await mutate([{ patch: { id, set: { read: !!b.read } } }]);
  send(res, 200, { ok: true });
});
