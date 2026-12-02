// POST {password} -> signed session cookie for 30 days. Wrong tries are slowed down and capped per address.
import { everyMethod, send, jsonBody, fail, clientIp } from '@/lib/admin/http';
import { guard, newSession, samePassword } from '@/lib/admin/session';

export const dynamic = 'force-dynamic';

const tries = new Map<string, { n: number; t: number }>();   // address -> { n, t } (per server instance; with the delay it makes guessing impractical)
const WINDOW = 15 * 60e3, MAX = 6;

export const { GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS } = everyMethod(async (req) => {
  guard(req, 'POST', { auth: false });
  const ip = clientIp(req);
  const now = Date.now(), rec = tries.get(ip), live = !!rec && now - rec.t < WINDOW;
  if (live && rec!.n >= MAX) fail(429, 'Too many wrong tries. Wait 15 minutes and try again.');
  const { password } = await jsonBody(req);
  if (typeof password !== 'string' || !samePassword(password, String(process.env.ADMIN_PASSWORD))) {
    if (tries.size > 5000) tries.clear();
    tries.set(ip, { n: live ? rec!.n + 1 : 1, t: live ? rec!.t : now });
    await new Promise((r) => setTimeout(r, 900));
    fail(401, 'That password is not right.');
  }
  tries.delete(ip);
  return send(200, { ok: true }, { 'set-cookie': newSession() });
});
