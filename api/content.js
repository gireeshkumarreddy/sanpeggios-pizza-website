// GET /api/content      -> the whole menu, prices, deals, stores, catering and settings as JSON (public, read only)
// GET /api/content?js=1 -> the same for the website, as a script that sets window.SP_CMS
// Kept at the network edge for 10 seconds, so an edit shows within about a minute. If the content store cannot be
// reached, the last copy goes out; with no copy at all, the website simply uses the menu that is built into it.
const { load, BUILT_IN } = require('./_lib/store');

const LINE = new RegExp('[' + String.fromCharCode(0x2028, 0x2029) + ']', 'g');   // line separators break a script

module.exports = async (req, res) => {
  const js = /[?&]js=1/.test(req.url || '');
  let c, ok = true;
  try { c = await load({ wait: js ? 2500 : 6000 }); } catch (e) { console.error('content', e && e.message); ok = false; c = BUILT_IN; }
  const pages = Object.fromEntries(Object.entries(c.pages || {}).map(([k, p]) => [k, js ? { hidden: p.hidden } : p]));
  const body = JSON.stringify({ ...c, pages }).replace(/</g, '\\u003c').replace(LINE, ' ');
  res.statusCode = 200;
  res.setHeader('content-type', js ? 'text/javascript; charset=utf-8' : 'application/json; charset=utf-8');
  res.setHeader('cache-control', ok ? 'public, max-age=0, s-maxage=10, stale-while-revalidate=30, stale-if-error=604800' : 'public, max-age=0, s-maxage=5');
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('x-robots-tag', 'noindex');
  res.end(js ? (ok ? `window.SP_CMS=${body};` : '/* content store not reachable: the built-in menu is used */') : body);
};
