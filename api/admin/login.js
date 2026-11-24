// POST {password} -> signed session cookie for 30 days. Wrong tries are slowed down and capped per address.
const crypto = require('crypto');
const { handler, guard, jsonBody, send, newSession, fail } = require('../_lib/admin');

const tries = new Map();   // address -> { n, t } (per server instance; with the delay it makes guessing impractical)
const WINDOW = 15 * 60e3, MAX = 6;
const same = (a, b) => { const h = (s) => crypto.createHash('sha256').update(String(s)).digest(); return crypto.timingSafeEqual(h(a), h(b)); };

module.exports = handler(async (req, res) => {
  guard(req, 'POST', { auth: false });
  const ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || '').split(',')[0].trim();
  const now = Date.now(), rec = tries.get(ip), live = rec && now - rec.t < WINDOW;
  if (live && rec.n >= MAX) fail(429, 'Too many wrong tries. Wait 15 minutes and try again.');
  const { password } = await jsonBody(req);
  if (typeof password !== 'string' || !same(password, process.env.ADMIN_PASSWORD)) {
    if (tries.size > 5000) tries.clear();
    tries.set(ip, { n: live ? rec.n + 1 : 1, t: live ? rec.t : now });
    await new Promise((r) => setTimeout(r, 900));
    fail(401, 'That password is not right.');
  }
  tries.delete(ip);
  send(res, 200, { ok: true }, { 'set-cookie': newSession() });
});
