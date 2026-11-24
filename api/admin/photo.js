// POST with the photo bytes (the page shrinks it first) -> stored; the answer is the picture to put in a field and save
const { handler, guard, rawBody, send, fail, sanity, dataset } = require('../_lib/admin');

function kind(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['image/jpeg', 'jpg'];
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return ['image/png', 'png'];
  if (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') return ['image/webp', 'webp'];
  return null;
}

module.exports = handler(async (req, res) => {
  guard(req, 'POST');
  const name = String(new URL(req.url, 'http://x').searchParams.get('name') || 'photo').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'photo';
  const buf = await rawBody(req, 4.2 * 1024 * 1024), k = kind(buf);
  if (!k) fail(400, 'Use a JPG, PNG or WebP picture.');
  const up = await sanity(`/assets/images/${dataset()}?filename=${encodeURIComponent(name + '.' + k[1])}`, { method: 'POST', headers: { 'content-type': k[0] }, body: buf });
  const a = up && up.document;
  if (!a || !a._id) fail(502, 'The picture could not be saved. Try again.');
  const d = (a.metadata && a.metadata.dimensions) || {};
  send(res, 200, { asset: a._id, url: a.url, opaque: a.metadata ? a.metadata.isOpaque !== false : true, width: d.width, height: d.height });
});
