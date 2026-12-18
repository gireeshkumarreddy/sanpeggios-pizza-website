// GET /api/geo?q=<street address> -> { ok, address, lat, lon } for a delivery address, or { ok: false } when there is no such
// address. Uses the US Census address finder (lib/geo.ts). The address is only looked up, never stored.
// { ok: false, down: true } means the finder did not answer, so the app can still take the order.
import { findAddress } from '@/lib/geo';

// a found address is kept (here for 30 days, at the edge for a day), so the same address answers at once next time
const send = (o: any) => Response.json(o, { headers: { 'cache-control': o.ok ? 'public, s-maxage=86400, stale-while-revalidate=604800' : 'no-store' } });


export async function GET(req: Request) {
  const r = await findAddress(String(new URL(req.url).searchParams.get('q') || ''), 4000);   // the app gives up after 5 s, so the finder gets 4
  if (r === 'down') return send({ ok: false, down: true });
  if (!r) return send({ ok: false });
  return send({ ok: true, ...r });
}
