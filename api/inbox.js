// POST {form, page, fields: {label: answer}, file?: {name, type, data (base64)}, hp} -> the message is kept for the team, who read it
// in the admin (Inbox). Messages are stored with a private id ("inbox.…"), which the public content API never returns.
// A file (a resume) is stored with the content store's files; only someone with its long address can open it.
const crypto = require('crypto');
const { handler, fail, send, rawBody, sanity, mutate, dataset, clean } = require('./_lib/admin');

const FORMS = { contact: 'Contact', jobs: 'Join our team', franchise: 'Franchise', catering: 'Catering plan' };
const FILES = { 'application/pdf': 'pdf', 'application/msword': 'doc', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx' };
const recent = new Map();   // address -> times sent (per server instance)

module.exports = handler(async (req, res) => {
  if (req.method !== 'POST') fail(405, 'Not allowed.');
  const o = req.headers.origin; if (o) { let host = ''; try { host = new URL(o).host; } catch (e) { /* bad */ } if (host !== req.headers.host) fail(403, 'Not allowed.'); }
  const ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || '').split(',')[0].trim(), now = Date.now();
  const mine = (recent.get(ip) || []).filter((t) => now - t < 10 * 60e3); if (mine.length >= 6) fail(429, 'Too many messages. Please try again in a few minutes.');
  let b; try { b = JSON.parse((await rawBody(req, 4.3 * 1024 * 1024)).toString('utf8') || '{}'); } catch (e) { fail(400, 'Bad request.'); }
  if (b.hp) return send(res, 200, { ok: true });   // a robot filled the hidden box
  const form = FORMS[b.form] ? b.form : null; if (!form) fail(400, 'Bad request.');
  const fields = []; for (const [k, v] of Object.entries(b.fields || {}).slice(0, 30)) { const label = clean(k, 60), answer = clean(v, 3000, true); if (label && answer) fields.push({ _key: crypto.randomBytes(5).toString('hex'), _type: 'row', label, answer }); }
  if (!fields.length) fail(400, 'The form is empty.');
  const doc = { _id: 'inbox.' + crypto.randomUUID(), _type: 'message', form, formName: FORMS[form], page: clean(b.page || '', 80), at: new Date().toISOString(), read: false, fields };
  if (b.file && b.file.data) {
    const ext = FILES[b.file.type]; if (!ext) fail(400, 'Please send the file as PDF or Word.');
    const bytes = Buffer.from(String(b.file.data), 'base64'); if (!bytes.length || bytes.length > 3 * 1024 * 1024) fail(413, 'The file can be up to 3 MB.');
    const name = clean(b.file.name || 'file.' + ext, 80).replace(/[^\w. -]+/g, '_');
    const up = await sanity(`/assets/files/${dataset()}?filename=${encodeURIComponent(name)}`, { method: 'POST', headers: { 'content-type': b.file.type }, body: bytes });
    if (up && up.document) doc.file = { name, url: up.document.url, size: bytes.length };
  }
  await mutate([{ create: doc }]);
  mine.push(now); recent.set(ip, mine); if (recent.size > 5000) recent.clear();
  send(res, 200, { ok: true });
});
