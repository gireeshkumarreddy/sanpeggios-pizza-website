// POST -> clears the session cookie
const { handler, guard, send, endSession } = require('../_lib/admin');

module.exports = handler(async (req, res) => {
  guard(req, 'POST', { auth: false });
  send(res, 200, { ok: true }, { 'set-cookie': endSession() });
});
