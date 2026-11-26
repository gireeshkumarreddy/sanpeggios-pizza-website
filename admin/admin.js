// Sanpeggio's admin. Talks only to /api/admin/* (the content store's key never reaches the browser).
// The forms are drawn from the same definitions the server checks against (api/_lib/schema.js).
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = n => `<svg aria-hidden="true"><use href="#a-${n}"/></svg>`;
  const money = n => '$' + (Math.round(Number(n) * 100) / 100).toFixed(2), clone = o => JSON.parse(JSON.stringify(o ?? null)), eq = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const view = $('#view'), sheet = $('#sheet'), scrim = $('#scrim'), toastEl = $('#toast');
  const SECTIONS = [['today', 'Today'], ['menu', 'Menu'], ['deals', 'Deals'], ['stores', 'Stores'], ['builder', 'Pizza builder'], ['catering', 'Catering'], ['pages', 'Pages'], ['inbox', 'Inbox'], ['settings', 'Settings']];
  let INBOX = [];
  let D = null, cur = 'today', E = null, cat = null, soldStore = 'all', q = '', move = false;

  // ---------------------------------------------------------------- server
  async function api(path, opts = {}) {
    let r;
    try { r = await fetch('/api/admin/' + path, { method: opts.method || 'GET', headers: { 'x-admin': '1', ...(opts.headers || {}) }, body: opts.body, credentials: 'same-origin', cache: 'no-store' }); } catch (e) { throw new Error('No connection. Check the internet and try again.'); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401 && path !== 'login') { showLogin(path === 'data' ? '' : 'Please sign in again.'); const e = new Error(''); e.status = 401; throw e; }
    if (!r.ok) { const e = new Error(j.error || 'Something went wrong. Try again.'); e.status = r.status; throw e; }
    return j;
  }
  const post = (path, body) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) });
  const save = body => post('save', body);
  async function load() { D = await api('data'); if (!cat || !D.content.categories.some(c => c.key === cat)) cat = 'homestyle'; }
  async function refresh() { await load(); render(true); }

  let toastT;
  function toast(msg, o = {}) { clearTimeout(toastT); toastEl.className = o.bad ? 'bad' : ''; toastEl.innerHTML = `<span>${esc(msg)}</span>${o.undo ? '<button type="button">Undo</button>' : ''}`; if (o.undo) $('button', toastEl).addEventListener('click', () => { toastEl.classList.remove('on'); o.undo(); }); requestAnimationFrame(() => toastEl.classList.add('on')); toastT = setTimeout(() => toastEl.classList.remove('on'), o.bad ? 6000 : o.undo ? 6000 : 2800); }
  const oops = e => { if (e && e.status !== 401) toast(e.message || 'Something went wrong. Try again.', { bad: true }); };

  // ---------------------------------------------------------------- sign in
  function showLogin(msg) { $('#app').hidden = true; closeSheet(true); $('#login').hidden = false; $('#loginErr').textContent = msg || ''; setTimeout(() => $('#pw').focus(), 50); }
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); const b = $('#loginForm button'); b.disabled = true; $('#loginErr').textContent = '';
    try { await post('login', { password: $('#pw').value }); $('#pw').value = ''; await start(); } catch (er) { $('#loginErr').textContent = er.message; }
    b.disabled = false;
  });
  async function start() { await load(); $('#login').hidden = true; $('#app').hidden = false; go(); }

  // ---------------------------------------------------------------- lists and names
  const C = () => D.content, LISTS = { dish: 'dishes', category: 'categories', topping: 'toppings', deal: 'deals', store: 'stores' };
  const all = t => C()[LISTS[t]] || [], get = (t, k) => D.types[t].single ? C()[t] : all(t).find(x => x.key === k);
  const by = (a, b) => (a.order ?? 999) - (b.order ?? 999), sorted = t => [...all(t)].sort(by);
  const BUILT = { dish: d => `/assets/img/app/${d.image || 'cheese'}.webp`, category: d => `/assets/img/app/${d.image || 'cheese'}.webp`, topping: d => `/assets/img/app/top/${d.image || d.key}.webp`, deal: d => d.ad ? `/assets/img/ads/${d.ad}-s.webp` : '', block: d => d.image ? `/assets/img/${d.image}.webp` : '' };
  const thumb = (url, w = 240) => url ? (url.startsWith('http') ? `${url}?w=${w}&fit=max&auto=format` : url) : '';
  const pic = (t, d) => d && d.photo && d.photo.url ? thumb(d.photo.url) : (t !== 'topping' || d.image) && (t === 'dish' && !d.image ? '' : BUILT[t] ? BUILT[t](d) : '') || '';
  const isOut = (d, s) => { const L = (d.soldOut || []).filter(x => x.day >= today()).map(x => x.store); return s === 'all' ? L.length > 0 && C().stores.filter(x => !x.hidden).every(x => L.includes(x.key)) : L.includes(s); };
  const outCount = d => new Set((d.soldOut || []).filter(x => x.day >= today()).map(x => x.store)).size;
  const priceOf = d => d.kind === 'pizza' ? `from ${money(Math.min(...(d.prices || [0])))}` : d.kind === 'byo' ? 'by size' : (d.sizes || []).length ? (d.sizes.length > 1 ? 'from ' : '') + money(Math.min(...d.sizes.map(x => x.price || 0))) : ((d.choices || [])[0] || { options: [] }).options.length ? money(((d.choices[0].options[0] || {}).prices || [0])[0] || 0) : '';
  const OPT = {
    category: () => sorted('category').map(c => [c.key, c.name]), dish: () => sorted('category').flatMap(c => sorted('dish').filter(d => d.section === c.key).map(d => [d.key, d.name])), topping: () => sorted('topping').map(t => [t.key, t.name]),
    sauce: () => C().builder.sauces.map(s => [s.name, s.name]), dishOrLarge: () => [['_large', 'Any large pizza'], ...OPT.dish()], day: () => [[1, 'Monday'], [2, 'Tuesday'], [3, 'Wednesday'], [4, 'Thursday'], [5, 'Friday'], [6, 'Saturday'], [0, 'Sunday']], pizzaSizeIndex: () => C().builder.sizes.map((s, i) => [i, `${s.inches} ${s.name}`]),
  };
  const options = f => (Array.isArray(f.from) ? f.from : OPT[f.from]()).filter(x => !(f.not || []).includes(x[0]));

  // ---------------------------------------------------------------- shell
  function go(h) { const k = (h || location.hash.slice(1)).split('/')[0]; cur = SECTIONS.some(s => s[0] === k) || k === 'more' ? k : 'today'; q = ''; move = false; render(); scrollTo(0, 0); }
  addEventListener('hashchange', () => { if (D && !$('#app').hidden) { if (E && !closeSheet()) { history.back(); return; } go(); } });
  function render(keep) {
    const y = scrollY; const tabs = [['today', 'Today'], ['menu', 'Menu'], ['deals', 'Deals'], ['stores', 'Stores'], ['more', 'More']];
    $('#nav').innerHTML = SECTIONS.map(([k, n]) => `<a href="#${k}" class="${k === cur ? 'on' : ''}"${k === cur ? ' aria-current="page"' : ''}>${ic(k)}${n}</a>`).join('');
    $('#tabs').innerHTML = tabs.map(([k, n]) => `<a href="#${k}" class="${k === cur || (k === 'more' && !tabs.some(t => t[0] === cur)) ? 'on' : ''}">${ic(k)}${n}</a>`).join('');
    $('#title').textContent = cur === 'more' ? 'More' : (SECTIONS.find(s => s[0] === cur) || [])[1];
    V[cur](); if (keep) scrollTo(0, y);
  }
  const sw = (on, attrs, label, cls = '') => `<label class="sw ${cls}"><input type="checkbox"${on ? ' checked' : ''} ${attrs} aria-label="${esc(label)}"><i></i></label>`;
  const moveBtns = (i, n, k) => `<span class="mv"><button class="ib" type="button" data-do="move" data-k="${k}" data-d="-1" aria-label="Move up"${i ? '' : ' disabled'}>${ic('up')}</button><button class="ib" type="button" data-do="move" data-k="${k}" data-d="1" aria-label="Move down"${i < n - 1 ? '' : ' disabled'}>${ic('down')}</button></span>`;
  const th = (src, cls = '') => src ? `<img class="th ${cls}" src="${esc(src)}" alt="" loading="lazy">` : `<span class="th none ${cls}">No photo</span>`;

  const V = {
    today() {
      const st = sorted('store').filter(s => !s.hidden), s = C().settings, L = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'America/Chicago' });
      const items = [...sorted('dish').filter(d => !d.hidden && d.key !== 'byo').map(d => ['dish', d]), ...sorted('topping').filter(d => !d.hidden).map(d => ['topping', d])].filter(([, d]) => !q || d.name.toLowerCase().includes(q.toLowerCase()));
      const gone = items.filter(([, d]) => outCount(d)), shown = q ? items : gone;
      view.innerHTML = `<p class="lead">${L}. Changes show on the website in about a minute.</p><div class="two"><div>
        <section class="card"><h2>Sold out today</h2><p class="hint">Comes back by itself tomorrow.</p>
          <div class="chips" role="tablist" aria-label="Store">${[['all', 'All stores'], ...st.map(x => [x.key, x.name])].map(([k, n]) => `<button class="chip${soldStore === k ? ' on' : ''}" type="button" data-do="sold-store" data-k="${k}" role="tab" aria-selected="${soldStore === k}">${esc(n)}</button>`).join('')}</div>
          <input class="search" id="q" type="search" placeholder="Find a dish or topping" aria-label="Find a dish or topping" value="${esc(q)}">
          <ul class="rows" id="sold">${shown.slice(0, 60).map(([t, d]) => soldRow(t, d)).join('') || `<li class="empty">${q ? 'Nothing found.' : 'Nothing is sold out. Search for a dish to switch it off for today.'}</li>`}</ul></section></div><div>
        <section class="card"><h2>Stores taking orders</h2>${st.map(x => `<div class="line"><span><b>${esc(x.name)}</b><small>${x.paused ? '<span style="color:var(--redd);font-weight:600">Not taking online orders</span>' : `${x.minutes} minutes`}</small></span>${sw(!x.paused, `data-do="pause" data-k="${x.key}"`, x.name + ' takes online orders')}</div>`).join('')}</section>
        <section class="card"><h2>On the app</h2>
          ${[['ordering', 'Online orders', 'Off stops checkout in every store'], ['noticeOn', 'Message at the top', s.notice ? s.notice : 'Write the message in Settings first'], ['popDeal', 'Deal pop-up'], ['popCatering', 'Catering pop-up'], ['noteCatering', 'Catering notification']].map(([k, n, h]) => `<div class="line"><span><b>${n}</b>${h ? `<small>${esc(h)}</small>` : ''}</span>${sw(s[k], `data-do="setting" data-k="${k}"${k === 'noticeOn' && !s.notice ? ' disabled' : ''}`, n)}</div>`).join('')}</section></div></div>`;
    },
    menu() {
      const cats = sorted('category').filter(c => c.key !== 'build'), list = sorted('dish').filter(d => q ? d.name.toLowerCase().includes(q.toLowerCase()) : d.section === cat && d.key !== 'byo');
      let last = null; const n = list.length;
      view.innerHTML = `<div class="bar"><div class="grow"><input class="search" id="q" type="search" placeholder="Find a dish" aria-label="Find a dish" value="${esc(q)}"></div><button class="btn red" type="button" data-do="new" data-t="dish">${ic('plus')}New dish</button></div>
        <div class="chips" role="tablist" aria-label="Menu sections">${cats.map(c => `<button class="chip${c.key === cat && !q ? ' on' : ''}" type="button" data-do="cat" data-k="${c.key}" role="tab" aria-selected="${c.key === cat && !q}">${esc(c.name)}<em>${all('dish').filter(d => d.section === c.key).length}</em></button>`).join('')}</div>
        <section class="card"><div class="bar"><p class="hint grow">The switch takes a dish off the menu. Tap the name to change everything else.</p>${q ? '' : `<button class="btn sm" type="button" data-do="reorder">${move ? 'Done' : 'Reorder'}</button><button class="btn sm" type="button" data-do="edit" data-t="category" data-k="${cat}">Edit section</button>`}</div>
        <ul class="rows">${list.map((d, i) => { const g = q ? (get('category', d.section) || {}).name : d.group || '', head = g && g !== last ? `<li class="row grp">${esc(g)}</li>` : ''; last = g; const one = d.kind === 'simple' && (d.sizes || []).length === 1;
          return head + `<li class="row${d.hidden ? ' off' : ''}"><button class="open" type="button" data-do="edit" data-t="dish" data-k="${d.key}">${th(pic('dish', d))}<span class="tx"><b>${esc(d.name)}</b><small>${d.hidden ? '<span class="bad">Off the menu</span>' : outCount(d) ? `<span class="bad">Sold out today in ${outCount(d)} store${outCount(d) > 1 ? 's' : ''}</span>` : one ? esc(d.description) : esc(priceOf(d))}</small></span></button>${move ? moveBtns(i, n, d.key) : `${one ? `<label class="price">$<input inputmode="decimal" value="${Number(d.sizes[0].price || 0).toFixed(2)}" data-do="price" data-k="${d.key}" aria-label="Price of ${esc(d.name)}"></label>` : ''}${sw(!d.hidden, `data-do="onmenu" data-t="dish" data-k="${d.key}"`, d.name + ' on the menu')}`}</li>`; }).join('') || '<li class="empty">No dishes here yet.</li>'}</ul></section>
        <section class="card"><h2>Menu sections</h2><ul class="rows">${cats.map((c, i) => `<li class="row${c.hidden ? ' off' : ''}"><button class="open" type="button" data-do="edit" data-t="category" data-k="${c.key}">${th(pic('category', c))}<span class="tx"><b>${esc(c.name)}</b><small>${c.hidden ? '<span class="bad">Hidden</span>' : (n => n + (n === 1 ? ' dish' : ' dishes'))(all('dish').filter(d => d.section === c.key).length)}</small></span></button>${moveBtns(i, cats.length, c.key).replace(/data-do="move"/g, 'data-do="move" data-t="category"')}</li>`).join('')}</ul><div style="padding-top:12px"><button class="btn sm" type="button" data-do="new" data-t="category">${ic('plus')}New section</button></div></section>`;
    },
    deals() {
      const l = sorted('deal');
      view.innerHTML = `<div class="bar"><p class="lead grow" style="margin:0">Deals and promo codes, in the order they show.</p><button class="btn red" type="button" data-do="new" data-t="deal">${ic('plus')}New deal</button></div><section class="card"><ul class="rows">${l.map((d, i) => { const t = today(), ended = d.ends && d.ends < t, later = d.starts && d.starts > t;
        return `<li class="row${d.hidden || ended ? ' off' : ''}"><button class="open" type="button" data-do="edit" data-t="deal" data-k="${d.key}">${th(pic('deal', d), 'tall')}<span class="tx"><b>${esc(d.title)}</b><small>${d.hidden ? '<span class="bad">Switched off</span>' : ended ? '<span class="bad">Ended ' + d.ends + '</span>' : later ? 'Starts ' + d.starts : d.kind === 'code' ? 'Code ' + esc(d.code) : d.kind === 'dine' ? 'Dine-in' : money(d.price || 0)}${d.ends && !ended ? ' · until ' + d.ends : ''}</small></span></button>${moveBtns(i, l.length, d.key).replace(/data-do="move"/g, 'data-do="move" data-t="deal"')}${sw(!d.hidden, `data-do="onmenu" data-t="deal" data-k="${d.key}"`, d.title + ' is on')}</li>`; }).join('')}</ul></section>`;
    },
    stores() {
      view.innerHTML = `<div class="bar"><p class="lead grow" style="margin:0">Address, hours, holidays and preparation time.</p><button class="btn" type="button" data-do="new" data-t="store">${ic('plus')}New store</button></div><section class="card"><ul class="rows">${sorted('store').map(s => `<li class="row${s.hidden ? ' off' : ''}"><button class="open" type="button" data-do="edit" data-t="store" data-k="${s.key}"><span class="tx"><b>${esc(s.name)}</b><small>${s.hidden ? '<span class="bad">Hidden</span>' : s.paused ? '<span class="bad">Not taking online orders</span>' : `${esc(s.address)}, ${esc(s.city)}`}<br>${esc(s.phone)} · ${s.minutes} minutes${s.delivery === false ? ' · pickup only' : ''}</small></span></button><span style="color:var(--mute)">${ic('right')}</span></li>`).join('')}</ul></section>`;
    },
    builder() {
      view.innerHTML = `<section class="card"><h2>Sizes, crusts and sauces</h2><p class="hint">${C().builder.sizes.map(s => `${esc(s.inches)} ${esc(s.name)} ${money(s.price)}`).join(' · ')}</p><button class="btn" type="button" data-do="edit" data-t="builder">Change prices, crusts and sauces</button></section>
        <section class="card"><h2>Build Your Own card</h2><ul class="rows">${(d => d ? `<li class="row"><button class="open" type="button" data-do="edit" data-t="dish" data-k="byo">${th(pic('dish', d))}<span class="tx"><b>${esc(d.name)}</b><small>${esc(d.description)}</small></span></button><span style="color:var(--mute)">${ic('right')}</span></li>` : '')(get('dish', 'byo'))}</ul></section>
        <section class="card"><div class="bar"><h2 class="grow">Toppings</h2><button class="btn sm" type="button" data-do="new" data-t="topping">${ic('plus')}New topping</button></div><ul class="rows">${sorted('topping').map((t, i, l) => `<li class="row${t.hidden ? ' off' : ''}"><button class="open" type="button" data-do="edit" data-t="topping" data-k="${t.key}">${th(pic('topping', t))}<span class="tx"><b>${esc(t.name)}</b><small>${t.hidden ? '<span class="bad">Hidden</span>' : outCount(t) ? `<span class="bad">Sold out today in ${outCount(t)} store${outCount(t) > 1 ? 's' : ''}</span>` : t.inBuilder ? 'In Build Your Own' : 'Only on house pizzas'}</small></span></button>${moveBtns(i, l.length, t.key).replace(/data-do="move"/g, 'data-do="move" data-t="topping"')}${sw(!t.hidden, `data-do="onmenu" data-t="topping" data-k="${t.key}"`, t.name)}</li>`).join('')}</ul></section>`;
    },
    catering() {
      const k = C().catering;
      view.innerHTML = `<section class="card"><h2>Pizza prices</h2><ul class="rows">${k.tiers.map(t => `<li class="row"><span class="tx grow"><b>${esc(t.name)}</b><small>${esc(t.people)} people</small></span><span class="price ro">${money(t.price)}</span></li>`).join('')}</ul></section><section class="card"><h2>Catering menu</h2><ul class="rows">${k.blocks.map(b => `<li class="row">${th(b.photo && b.photo.url ? thumb(b.photo.url) : BUILT.block(b))}<span class="tx grow"><b>${esc(b.name)}</b><small>${(b.rows || []).map(r => `${esc(r.name)} ${esc(r.price)}`).join(' · ')}</small></span></li>`).join('')}</ul></section><button class="btn red" type="button" data-do="edit" data-t="catering">Edit catering</button>`;
    },
    inbox() {
      view.innerHTML = '<p class="lead">Messages from the website’s forms: contact, catering plans, franchise interest and job applications.</p><p class="hint">Loading…</p>';
      api('inbox').then(r => {
        if (cur !== 'inbox') return; INBOX = r.messages || [];
        const when = t => new Date(t).toLocaleString('en-US', { timeZone: 'America/Chicago', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
        view.innerHTML = `<p class="lead">Messages from the website’s forms: contact, catering plans, franchise interest and job applications.</p>${INBOX.length ? INBOX.map(m => `<section class="card msg${m.read ? '' : ' new'}"><div class="msg-h"><b>${esc(m.formName || m.form)}</b><small>${esc(when(m.at))}${m.read ? '' : ' · <span class="bad">New</span>'}</small></div><dl>${(m.fields || []).map(f => `<dt>${esc(f.label)}</dt><dd>${esc(f.answer).replace(/\n/g, '<br>')}</dd>`).join('')}</dl>${m.file && m.file.url ? `<p><a class="lnk" href="${esc(m.file.url)}?dl=${encodeURIComponent(m.file.name || 'file')}" target="_blank" rel="noopener">${ic('pages')}${esc(m.file.name || 'Attached file')}</a></p>` : ''}<div class="msg-a"><button class="btn sm" type="button" data-do="msg-read" data-id="${esc(m.id)}" data-v="${m.read ? 0 : 1}">${m.read ? 'Mark as new' : 'Mark as read'}</button><button class="btn sm warn" type="button" data-do="msg-del" data-id="${esc(m.id)}">Delete</button></div></section>`).join('') : '<section class="card"><p class="hint">No messages yet. When someone sends a form on the website, it shows up here.</p></section>'}`;
      }, e => { if (cur === 'inbox') view.innerHTML = `<section class="card"><p class="err">${esc(e.message || 'Could not load the messages.')}</p></section>`; });
    },
    pages() {
      view.innerHTML = `<p class="lead">The words and pictures of every page.</p><section class="card"><ul class="rows">${Object.entries(D.pages).map(([k, p]) => { const o = C().pages[k] || {}, n = Object.keys(o.texts || {}).length + Object.keys(o.images || {}).length; return `<li class="row${o.hidden ? ' off' : ''}"><button class="open" type="button" data-do="page" data-k="${k}"><span class="tx"><b>${esc(p.name)}</b><small>${o.hidden ? '<span class="bad">Hidden</span> · ' : ''}${p.fields.length} pieces${n ? ` · ${n} changed` : ''}</small></span></button><span style="color:var(--mute)">${ic('right')}</span></li>`; }).join('')}</ul></section>`;
    },
    settings() {
      const s = C().settings, T = D.types.settings;
      const show = (f, v) => f.type === 'bool' ? (v ? 'On' : 'Off') : f.type === 'image' ? (v && v.url ? 'Your picture' : 'The original') : f.money ? (v == null ? '' : money(v)) : f.type === 'select' ? ((options(f).find(o => o[0] === v) || [])[1] || '') : String(v ?? '');
      view.innerHTML = T.sections.map(([n, keys]) => `<section class="card"><div class="bar"><h2 class="grow">${esc(n)}</h2><button class="btn sm" type="button" data-do="edit" data-t="settings" data-sec="${esc(n)}">Change</button></div>${keys.map(k => `<div class="line"><span><small>${esc(T.fields[k].label)}</small><b style="overflow-wrap:anywhere">${esc(show(T.fields[k], s[k])) || '<span style="color:var(--mute);font-weight:400">Empty</span>'}</b></span></div>`).join('')}</section>`).join('') + `<button class="btn warn" type="button" data-do="signout">${ic('out')}Sign out</button>`;
    },
    more() { view.innerHTML = `<div class="moregrid">${[['inbox', 'Inbox'], ['builder', 'Pizza builder'], ['catering', 'Catering'], ['pages', 'Pages'], ['settings', 'Settings']].map(([k, n]) => `<a href="#${k}">${ic(k)}${n}</a>`).join('')}</div><div style="padding-top:18px"><a class="lnk" href="/" target="_blank" rel="noopener">${ic('eye')}View the site</a><button class="lnk" type="button" data-do="signout">${ic('out')}Sign out</button></div>`; },
  };
  function soldRow(t, d) { const on = isOut(d, soldStore), n = outCount(d); return `<li class="row">${th(pic(t, d))}<span class="tx grow"><b>${esc(d.name)}</b><small>${t === 'topping' ? 'Topping' : esc((get('category', d.section) || {}).name)}${n ? ` · <span class="bad">${n === C().stores.filter(s => !s.hidden).length ? 'All stores' : C().stores.filter(s => (d.soldOut || []).some(x => x.store === s.key && x.day >= today())).map(s => esc(s.name)).join(', ')}</span>` : ''}</small></span>${sw(on, `data-do="sold" data-t="${t}" data-k="${d.key}"`, d.name + ' sold out', 'redon')}</li>`; }

  // ---------------------------------------------------------------- editor
  // E = { type, key, isNew, orig, val, keys (fields shown), title }
  function closeSheet(force) {
    if (!E) return true;
    if (!force && dirty() && !confirm('Leave without saving?')) return false;
    E = null; sheet.hidden = true; scrim.hidden = true; document.body.style.overflow = ''; document.body.classList.remove('editing'); if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true }); return true;
  }
  let lastFocus = null;
  function openSheet() { lastFocus = document.activeElement; sheet.hidden = false; scrim.hidden = false; grow(); document.body.style.overflow = 'hidden'; document.body.classList.add('editing'); $('.sh-in', sheet).scrollTop = 0; setTimeout(() => { const x = $('[data-do="close"]', sheet); x && x.focus({ preventScroll: true }); }, 30); }
  const changed = () => Object.fromEntries(E.keys.filter(k => !eq(pack(E.val[k]), pack(E.orig[k]))).map(k => [k, pack(E.val[k])]));
  // pictures go back as their id only; empty rows are dropped
  function pack(v) { if (Array.isArray(v)) return v.map(pack); if (v && typeof v === 'object') { if ('asset' in v && ('url' in v || Object.keys(v).length === 1)) return { asset: v.asset }; return Object.fromEntries(Object.entries(v).filter(([k]) => k[0] !== '_').map(([k, x]) => [k, pack(x)])); } return v; }
  const dirty = () => E && (E.page ? Object.keys(E.texts).length || Object.keys(E.images).length || Object.keys(changed()).length : Object.keys(changed()).length > 0);
  function blank(of) { return Object.fromEntries(Object.entries(of).map(([k, f]) => [k, f.type === 'list' || f.type === 'many' || f.type === 'nums' ? [] : f.type === 'bool' ? false : f.type === 'select' && Array.isArray(f.from) ? f.from[0][0] : f.type === 'num' ? null : ''])); }
  function edit(type, key, o = {}) {
    const T = D.types[type], doc = o.isNew ? { kind: type === 'deal' ? 'bundle' : 'simple', section: cat, ...(type === 'dish' ? { sizes: [{ name: 'Regular', price: null }], choices: [], pairs: [] } : {}), ...(type === 'deal' ? { parts: [], days: [] } : {}) } : get(type, key); if (!doc) return;
    const secs = T.sections ? T.sections.filter(([n]) => !o.sec || n === o.sec) : [['', Object.keys(T.fields)]];
    E = { type, key, isNew: !!o.isNew, orig: o.isNew ? {} : clone(doc), val: clone(doc), secs, keys: secs.flatMap(x => x[1]), title: o.isNew ? `New ${T.title.toLowerCase()}` : o.sec || (T.single ? T.title : doc[T.label]) };
    E.keys.forEach(k => { const f = T.fields[k]; if ((f.type === 'list' || f.type === 'many' || f.type === 'nums') && !Array.isArray(E.val[k])) E.val[k] = []; });
    if (!E.isNew) E.orig = clone(E.val);
    draw(); openSheet();
  }
  const visible = (f, val) => (!f.only || f.only.includes(E.val.kind)) && (!f.when || f.when[1].includes(val[f.when[0]])) && !(f.type === 'list' && f.of && false);
  function draw() {
    const T = D.types[E.type], y = ($('.sh-in', sheet) || {}).scrollTop || 0;
    const body = E.secs.map(([n, keys]) => { const h = keys.filter(k => visible(T.fields[k], E.val)).map(k => field(T.fields[k], E.val[k], k, E.val)).join(''); return h ? `<section class="sec">${n && E.secs.length > 1 ? `<h3>${esc(n)}</h3>` : ''}${h}</section>` : ''; }).join('');
    const canRemove = !E.isNew && T.add && !(E.type === 'dish' && ['byo', 'pepperoni', 'cheese'].includes(E.key)) && !(E.type === 'category' && ['build', 'homestyle', 'favorites'].includes(E.key));
    sheet.innerHTML = `<div class="sh-top"><h2 id="sheetT">${esc(E.title)}</h2><button class="ib" type="button" data-do="close" aria-label="Close">${ic('x')}</button></div><form class="sh-in" novalidate>${body}</form><div class="sh-bot">${canRemove ? `<button class="btn warn" type="button" data-do="remove">Remove</button>` : ''}<button class="btn" type="button" data-do="close">Cancel</button><button class="btn red" type="button" data-do="save">${E.isNew ? 'Add' : 'Save'}</button></div>`;
    grow(); $('.sh-in', sheet).scrollTop = y;
  }
  // boxes are as tall as their text
  function grow(t) { (t ? [t] : $$('textarea', sheet)).forEach(x => { x.style.height = 'auto'; x.style.height = Math.max(48, x.scrollHeight + 3) + 'px'; }); }
  const labels = (f, root) => f.labels === 'pizzaSizes' ? C().builder.sizes.map(s => `${s.inches} ${s.name}`) : f.labels === 'dishSizes' ? ((root.sizes || []).length > 1 ? root.sizes.map(s => s.name || 'Size') : ['']) : [''];
  // one field; path like "choices.0.options.2.name" tells the editor where its value lives
  function field(f, v, path, root, inList) {
    const help = f.help ? `<p class="hint">${esc(f.help)}</p>` : '', p = `data-p="${esc(path)}"`, req = f.required ? ' aria-required="true"' : '';
    if (f.type === 'text') return `<label class="f"><span>${esc(f.label)}</span>${f.rows ? `<textarea rows="${f.rows}" maxlength="${f.max}" ${p}>${esc(v)}</textarea>` : `<input ${p} maxlength="${f.max}" value="${esc(v)}"${req}${f.upper ? ' autocapitalize="characters" spellcheck="false"' : ''}>`}${help}</label>`;
    if (f.type === 'long') return `<label class="f"><span>${esc(f.label)}</span><textarea rows="3" maxlength="${f.max}" ${p}>${esc(v)}</textarea>${help}</label>`;
    if (f.type === 'num') return `<label class="f"><span>${esc(f.label)}</span><span class="${f.money ? 'cash' : ''}" style="display:block;margin:0;font-weight:400"><input ${p} data-n="1" inputmode="decimal" value="${v == null ? '' : f.money ? Number(v).toFixed(2) : esc(v)}"${req}></span>${help}</label>`;
    if (f.type === 'bool') return `<div class="tog"><span><b>${esc(f.label)}</b>${f.help ? `<small>${esc(f.help)}</small>` : ''}</span><label class="sw"><input type="checkbox" ${p}${v ? ' checked' : ''} aria-label="${esc(f.label)}"><i></i></label></div>`;
    if (f.type === 'date') return `<label class="f"><span>${esc(f.label)}</span><input type="date" ${p} value="${esc(v)}">${help}</label>`;
    if (f.type === 'time') return `<label class="f"><span>${esc(f.label)}</span><input type="time" ${p} value="${esc(v)}" step="900">${help}</label>`;
    if (f.type === 'select') { const o = options(f), num = typeof (o[0] || [])[0] === 'number'; return `<label class="f"><span>${esc(f.label)}</span><select ${p}${num ? ' data-n="1"' : ''}>${f.required && v ? '' : `<option value="">${f.required ? 'Choose' : 'None'}</option>`}${o.map(([k, n]) => `<option value="${esc(k)}"${k === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>${help}</label>`; }
    if (f.type === 'nums') { const l = labels(f, root); return l.length < 2 ? `<label class="f"><span>${esc(f.label)}</span><span class="cash" style="display:block;margin:0;font-weight:400"><input ${p} data-ni="0" inputmode="decimal" value="${(v || [])[0] == null ? '' : Number(v[0]).toFixed(2)}"></span>${help}</label>` : `<fieldset class="f"><legend>${esc(f.label)}</legend><div class="cols">${l.map((n, i) => `<label class="f"><span style="color:var(--mute)">${esc(n)}</span><span class="cash" style="display:block;margin:0;font-weight:400"><input ${p} data-ni="${i}" inputmode="decimal" value="${(v || [])[i] == null ? '' : Number(v[i]).toFixed(2)}"></span></label>`).join('')}</div>${help}</fieldset>`; }
    if (f.type === 'many') {
      const o = options(f), sel = v || [];
      if (['day', 'pizzaSizeIndex'].includes(f.from)) return `<fieldset class="f"><legend>${esc(f.label)}</legend><div class="chips wrap" style="padding:0">${o.map(([k, n]) => `<button class="chip${sel.includes(k) ? ' on' : ''}" type="button" data-do="pick" ${p} data-v="${k}" aria-pressed="${sel.includes(k)}">${esc(n)}</button>`).join('')}</div><p class="hint">${sel.length ? '' : f.from === 'day' ? 'None chosen = every day.' : 'None chosen = every size.'}</p></fieldset>`;
      return `<fieldset class="f"><legend>${esc(f.label)}</legend><div class="pick">${sel.map(k => `<span class="tag">${esc((o.find(x => x[0] === k) || [k, k])[1])}<button type="button" data-do="unpick" ${p} data-v="${esc(k)}" aria-label="Remove">${ic('x')}</button></span>`).join('')}</div>${sel.length < (f.max || 30) ? `<select data-do-change="pickadd" ${p} aria-label="Add to ${esc(f.label)}"><option value="">Add…</option>${o.filter(x => !sel.includes(x[0])).map(([k, n]) => `<option value="${esc(k)}">${esc(n)}</option>`).join('')}</select>` : ''}${help}</fieldset>`;
    }
    if (f.type === 'image') {
      const own = v && v.url ? v.url : '', def = f.builtIn ? '/' + f.builtIn : f.builtInFrom ? (inList ? BUILT.block(inList) : E.isNew ? '' : BUILT[E.type] ? BUILT[E.type](E.val) : '') : '', src = own ? thumb(own) : E.type === 'dish' && !E.val.image ? '' : def;
      return `<span class="lb">${esc(f.label)}</span><div class="pic${E.type === 'catering' || E.type === 'settings' ? ' dark' : ''}"><span class="box">${src ? `<img src="${esc(src)}" alt="">` : 'No photo'}</span><span class="acts"><label class="btn sm">${own || src ? 'Change picture' : 'Choose picture'}<input type="file" accept="image/*" data-up="${esc(path)}"></label>${own ? `<button class="btn sm warn" type="button" data-do="nopic" ${p}>${def ? 'Back to the original' : 'Remove picture'}</button>` : ''}${f.help ? `<small class="hint">${esc(f.help)}</small>` : ''}</span></div>`;
    }
    if (f.type === 'list') return listField(f, v || [], path, root);
    return '';
  }
  function listField(f, v, path, root) {
    const K = Object.keys(f.of), hours = K.includes('open') && K.includes('close'), flat = K.length <= 3 && K.every(k => ['text', 'num', 'date', 'nums', 'bool'].includes(f.of[k].type)) && !hours && !K.some(k => f.of[k].type === 'nums' && labels(f.of[k], root).length > 1);
    const ctl = i => f.fixed ? '' : `<button class="ib" type="button" data-do="lup" data-p="${path}" data-i="${i}" aria-label="Move up"${i ? '' : ' disabled'}>${ic('up')}</button><button class="ib" type="button" data-do="ldown" data-p="${path}" data-i="${i}" aria-label="Move down"${i < v.length - 1 ? '' : ' disabled'}>${ic('down')}</button><button class="ib" type="button" data-do="lrm" data-p="${path}" data-i="${i}" aria-label="Remove">${ic('x')}</button>`;
    const item = (r, i) => {
      if (hours) return `<div class="it"><b>${esc((OPT.day().find(x => x[0] === r.day) || [])[1])}</b><div class="tog"><span><small>Closed</small></span><label class="sw redon"><input type="checkbox" data-p="${path}.${i}.closed" data-redraw="1"${r.closed ? ' checked' : ''} aria-label="Closed"><i></i></label></div>${r.closed ? '' : field(f.of.open, r.open, `${path}.${i}.open`, root) + field(f.of.close, r.close, `${path}.${i}.close`, root)}</div>`;
      const inner = K.map(k => field(f.of[k], r[k], `${path}.${i}.${k}`, root, r)).join('');
      if (flat) return `<div class="it">${inner}${f.fixed ? '' : `<button class="ib rm" type="button" data-do="lrm" data-p="${path}" data-i="${i}" aria-label="Remove">${ic('x')}</button>`}</div>`;
      if (K.length <= 6 && K.every(k => ['text', 'num'].includes(f.of[k].type))) return `<div class="it"><header><b>${esc(r[K.find(k => f.of[k].type === 'text')] || '')}</b>${ctl(i)}</header><div class="cols">${inner}</div></div>`;
      return `<div class="it"><header><b>${esc(r[K.find(k => f.of[k].type === 'text')] || '')}</b>${ctl(i)}</header>${inner}</div>`;
    };
    return `<div class="lst${hours ? ' hours' : flat ? ' flat' : ''}"><span class="lb">${esc(f.label)}</span>${v.map(item).join('')}${f.fixed || v.length >= f.max ? '' : `<button class="btn sm" type="button" data-do="ladd" data-p="${path}">${ic('plus')}${esc(f.addLabel || 'Add')}</button>`}${f.help ? `<p class="hint" style="margin-top:6px">${esc(f.help)}</p>` : ''}</div>`;
  }
  // where a path points: [object, last key]
  function at(path) { const a = path.split('.'), k = a.pop(); let o = E.val; a.forEach(x => { o = o[x]; }); return [o, k]; }
  function spec(path) { const a = path.split('.'); let f = D.types[E.type].fields[a.shift()]; while (a.length) { const x = a.shift(); if (/^\d+$/.test(x)) continue; f = f.of[x]; } return f; }
  const toNum = s => { const t = String(s).replace(/[$,\s]/g, ''); return t === '' ? null : Number(t); };

  // ---------------------------------------------------------------- pictures: shrunk here first; clear backgrounds are kept
  async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
      const im = new Image(); im.src = url; await im.decode();
      const k = Math.min(1, 2000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
      const toB = (t, ql) => new Promise(r => c.toBlob(r, t, ql));
      for (const [t, ql] of [['image/webp', .9], ['image/webp', .8], ['image/png'], ['image/jpeg', .88], ['image/jpeg', .75]]) { const b = await toB(t, ql); if (b && b.type === t && b.size < 4e6) return b; }
      throw new Error('This picture is too big.');
    } catch (e) { throw new Error(e.message && /big/.test(e.message) ? e.message : 'This picture cannot be opened. Try a JPG or PNG.'); } finally { URL.revokeObjectURL(url); }
  }
  async function upload(file, name) { const b = await shrink(file); return api('photo?name=' + encodeURIComponent(name || 'photo'), { method: 'POST', headers: { 'content-type': b.type }, body: b }); }

  // ---------------------------------------------------------------- pages
  function openPage(k) {
    const P = D.pages[k], o = C().pages[k] || { texts: {}, images: {} };
    E = { type: 'page', page: k, key: k, orig: { title: o.title || P.title, description: o.description || P.description, hidden: !!o.hidden }, val: { title: o.title || P.title, description: o.description || P.description, hidden: !!o.hidden }, keys: k === 'shared' ? [] : ['title', 'description', 'hidden'], texts: {}, images: {}, title: P.name };
    drawPage(); openSheet();
  }
  const nice = s => ({ top: 'Top of the page', order: 'Bottom of every page', 'build-teaser': 'Build Your Own card', plan: 'Form', cmenu: 'Menu', foot: 'Footer' }[s] || (s ? s.replace(/^(s|m)-/, '').replace(/[-_]/g, ' ').replace(/^./, c => c.toUpperCase()) : 'Page'));
  function drawPage() {
    const k = E.page, P = D.pages[k], o = C().pages[k] || { texts: {}, images: {} }, T = D.types.page, y = ($('.sh-in', sheet) || {}).scrollTop || 0;
    const parts = [...new Set(P.fields.map(f => f.part))];
    const piece = f => {
      if (f.type === 'image') { const up = E.images[f.k], own = up === null ? '' : up ? up.url : (o.images || {})[f.k]; return `<div class="pt"><span class="lb">${esc(f.alt || 'Picture')}</span><div class="pic"><span class="box"><img src="${esc(own ? thumb(own) : '/' + f.v)}" alt="" loading="lazy"></span><span class="acts"><label class="btn sm">Change picture<input type="file" accept="image/*" data-pup="${f.k}"></label>${own ? `<button class="btn sm warn" type="button" data-do="pnopic" data-k="${f.k}">Back to the original</button>` : ''}</span></div></div>`; }
      const was = (o.texts || {})[f.k], v = f.k in E.texts ? (E.texts[f.k] ?? f.v) : was ?? f.v, ch = v !== f.v, name = { h1: 'Headline', h2: 'Headline', h3: 'Small headline', h4: 'Small headline', a: 'Button or link', button: 'Button', img: 'Picture' }[f.tag] || 'Text';
      return `<div class="pt${ch ? ' ch' : ''}"><label class="f" style="margin-bottom:4px"><span>${name}</span><textarea rows="${Math.max(1, Math.min(7, Math.ceil(v.length / 52) + (v.match(/\n/g) || []).length))}" data-t="${f.k}" maxlength="${Math.max(140, Math.round(f.v.length * 1.6) + 60)}">${esc(v)}</textarea></label>${ch ? `<button class="rs" type="button" data-do="ptreset" data-k="${f.k}">Back to: ${esc(f.v.length > 60 ? f.v.slice(0, 58) + '…' : f.v)}</button>` : ''}</div>`;
    };
    sheet.innerHTML = `<div class="sh-top"><h2 id="sheetT">${esc(P.name)}</h2>${k === 'shared' ? '' : `<a class="ib" href="/${k}?v=${Date.now()}" target="_blank" rel="noopener" aria-label="Open the page">${ic('eye')}</a>`}<button class="ib" type="button" data-do="close" aria-label="Close">${ic('x')}</button></div><form class="sh-in" novalidate>
      <p class="hint" style="margin-bottom:14px">*word* makes a word stand out. Empty a box to get the original words back. Prices, dishes and stores come from their own screens.</p>
      ${E.keys.length ? `<section class="sec"><h3>Google</h3>${['title', 'description'].map(x => field(T.fields[x], E.val[x], x, E.val)).join('')}${['menu', 'locations'].includes(k) ? '' : field(T.fields.hidden, E.val.hidden, 'hidden', E.val)}</section>` : ''}
      ${parts.map(p => `<section class="sec"><h3>${esc(nice(p))}</h3>${P.fields.filter(f => f.part === p).map(piece).join('')}</section>`).join('')}</form>
      <div class="sh-bot"><button class="btn" type="button" data-do="close">Cancel</button><button class="btn red" type="button" data-do="save">Save</button></div>`;
    grow(); $('.sh-in', sheet).scrollTop = y;
  }

  // ---------------------------------------------------------------- what the buttons do
  async function quick(btn, body, msg, undo) {
    const row = btn.closest('.row, .line'); row && row.classList.add('saving');
    try { await save(body); await refresh(); toast(msg, { undo: undo && (async () => { try { await save(undo); await refresh(); toast('Put back.'); } catch (e) { oops(e); } }) }); } catch (e) { oops(e); await refresh().catch(() => {}); }
  }
  async function saveEditor(btn) {
    btn.disabled = true; const label = btn.textContent; btn.textContent = 'Saving…';
    try {
      if (E.page) {
        const set = changed(), P = D.pages[E.page]; if (set.title === P.title) set.title = ''; if (set.description === P.description) set.description = '';
        const images = Object.fromEntries(Object.entries(E.images).map(([k, v]) => [k, v ? { asset: v.asset } : null]));
        if (!Object.keys(set).length && !Object.keys(E.texts).length && !Object.keys(images).length) { closeSheet(true); return; }
        await save({ op: 'page', key: E.page, set, texts: E.texts, images });
      } else {
        const set = changed(); if (!Object.keys(set).length && !E.isNew) { closeSheet(true); return; }
        if (E.isNew) { const full = Object.fromEntries(E.keys.filter(k => visible(D.types[E.type].fields[k], E.val) && E.val[k] != null && E.val[k] !== '').map(k => [k, pack(E.val[k])])); delete full.hidden; const r = await save({ op: 'new', type: E.type, set: full }); const t = E.type; if (t === 'dish') cat = E.val.section; closeSheet(true); await refresh(); toast(`Added. It is switched off until you turn it on.`); if (t === 'category') cat = r.key; return; }
        await save({ op: 'set', type: E.type, key: E.key, set });
      }
      closeSheet(true); await refresh(); toast('Saved. It shows on the website in about a minute.');
    } catch (e) { oops(e); } finally { if (document.contains(btn)) { btn.disabled = false; btn.textContent = label; } }
  }
  const DO = {
    'msg-read': async b => { try { await post('inbox', { id: b.dataset.id, read: b.dataset.v === '1' }); V.inbox(); } catch (e) { oops(e); } },
    'msg-del': async b => { if (!confirm('Delete this message? It cannot be brought back.')) return; try { await post('inbox', { id: b.dataset.id, remove: true }); toast('Deleted'); V.inbox(); } catch (e) { oops(e); } },
    signout: async () => { await post('logout').catch(() => {}); D = null; showLogin(); },
    cat: b => { cat = b.dataset.k; q = ''; move = false; render(true); },
    reorder: () => { move = !move; render(true); },
    'sold-store': b => { soldStore = b.dataset.k; const x = $('.chips', view).scrollLeft; render(true); $('.chips', view).scrollLeft = x; },
    edit: b => edit(b.dataset.t, b.dataset.k, { sec: b.dataset.sec }), new: b => edit(b.dataset.t, null, { isNew: true }), page: b => openPage(b.dataset.k), close: () => closeSheet(), save: b => saveEditor(b),
    move: async b => {
      const t = b.dataset.t || 'dish', list = (t === 'dish' ? sorted('dish').filter(d => d.section === cat && d.key !== 'byo') : sorted(t).filter(x => t !== 'category' || x.key !== 'build')).map(x => x.key), i = list.indexOf(b.dataset.k), j = i + Number(b.dataset.d); if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]]; const objs = all(t), ord = list.map(k => objs.find(x => x.key === k).order).sort((a, c) => a - c); list.forEach((k, n) => { objs.find(x => x.key === k).order = ord[n]; }); render(true);
      try { await save({ op: 'order', type: t, keys: list }); toast('Order saved.'); } catch (e) { oops(e); await refresh().catch(() => {}); }
    },
    remove: async () => { const T = D.types[E.type], n = E.val[T.label]; if (!confirm(`Remove “${n}”? It goes off the website.`)) return; const body = { type: E.type, key: E.key }; try { await save({ op: 'remove', ...body }); closeSheet(true); await refresh(); toast(`${n} removed.`, { undo: async () => { try { await save({ op: 'restore', ...body }); await refresh(); toast('Brought back.'); } catch (e) { oops(e); } } }); } catch (e) { oops(e); } },
    ladd: b => { const [o, k] = at(b.dataset.p); (o[k] = o[k] || []).push(blank(spec(b.dataset.p).of)); draw(); },
    lrm: b => { const [o, k] = at(b.dataset.p); o[k].splice(+b.dataset.i, 1); draw(); },
    lup: b => { const [o, k] = at(b.dataset.p), i = +b.dataset.i; [o[k][i - 1], o[k][i]] = [o[k][i], o[k][i - 1]]; draw(); },
    ldown: b => { const [o, k] = at(b.dataset.p), i = +b.dataset.i; [o[k][i + 1], o[k][i]] = [o[k][i], o[k][i + 1]]; draw(); },
    pick: b => { const [o, k] = at(b.dataset.p), v = Number(b.dataset.v), s = new Set(o[k] || []); s.has(v) ? s.delete(v) : s.add(v); o[k] = [...s]; draw(); },
    unpick: b => { const [o, k] = at(b.dataset.p); o[k] = (o[k] || []).filter(x => x !== b.dataset.v); draw(); },
    nopic: b => { const [o, k] = at(b.dataset.p); o[k] = null; draw(); },
    pnopic: b => { E.images[b.dataset.k] = null; drawPage(); },
    ptreset: b => { E.texts[b.dataset.k] = null; drawPage(); },
  };
  document.addEventListener('click', e => { const b = e.target.closest('button[data-do], a[data-do]'); if (b && DO[b.dataset.do]) { e.preventDefault(); DO[b.dataset.do](b); } });
  scrim.addEventListener('click', () => closeSheet());
  addEventListener('keydown', e => { if (e.key === 'Escape' && E) closeSheet(); if (e.key === 'Enter' && E && e.target.matches('.sheet input:not([type=file])')) e.preventDefault(); if (e.key === 'Tab' && E) { const f = $$('button:not([disabled]), input:not([type=file]), select, textarea, a[href]', sheet).filter(x => x.offsetParent); if (!f.length) return; if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); } } });
  addEventListener('beforeunload', e => { if (dirty()) { e.preventDefault(); e.returnValue = ''; } });
  // typing in the editor
  sheet.addEventListener('input', e => {
    const t = e.target; if (!E) return; if (t.tagName === 'TEXTAREA') grow(t);
    if (t.dataset.t !== undefined && E.page) { const f = D.pages[E.page].fields.find(x => x.k === t.dataset.t), was = ((C().pages[E.page] || {}).texts || {})[f.k] ?? f.v, v = t.value.trim(); if (v === was) delete E.texts[f.k]; else E.texts[f.k] = v === '' || v === f.v ? null : v; return; }
    if (!t.dataset.p || t.type === 'file' || t.dataset.doChange) return;
    const [o, k] = at(t.dataset.p);
    if (t.type === 'checkbox') o[k] = t.checked; else if (t.dataset.ni !== undefined) { const a = Array.isArray(o[k]) ? [...o[k]] : []; a[+t.dataset.ni] = toNum(t.value); o[k] = a.every(x => x == null) ? [] : Array.from(a, x => x ?? null); } else if (t.dataset.n) o[k] = toNum(t.value); else o[k] = t.value;
  });
  sheet.addEventListener('change', async e => {
    const t = e.target; if (!E) return;
    if (t.dataset.doChange === 'pickadd') { if (t.value) { const [o, k] = at(t.dataset.p); o[k] = [...(o[k] || []), t.value]; draw(); } return; }
    if (t.dataset.redraw || (t.tagName === 'SELECT' && !E.page)) return draw();
    if (t.type === 'file' && t.files[0]) {
      const lab = t.closest('label'), keep = lab.firstChild.textContent, target = t.dataset.up, pk = t.dataset.pup, file = t.files[0]; lab.firstChild.textContent = 'Sending…'; lab.classList.add('saving');
      try { const r = await upload(file, (E.val && (E.val.name || E.val.title)) || E.page || E.type); if (!E) return; if (pk) { E.images[pk] = r; drawPage(); } else { const [o, k] = at(target); o[k] = { asset: r.asset, url: r.url, opaque: r.opaque }; draw(); } toast('Picture ready. Tap Save to use it.'); } catch (er) { oops(er); if (document.contains(lab)) { lab.firstChild.textContent = keep; lab.classList.remove('saving'); } }
    }
  });
  // search, switches and prices on the screens
  view.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; const pos = e.target.selectionStart; render(true); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); } });
  view.addEventListener('change', e => {
    const t = e.target, k = t.dataset.k;
    if (t.dataset.do === 'sold') { const d = get(t.dataset.t, k), where = soldStore === 'all' ? 'every store' : get('store', soldStore).name; quick(t, { op: 'soldout', type: t.dataset.t, key: k, store: soldStore, on: t.checked }, t.checked ? `${d.name} is sold out today in ${where}.` : `${d.name} is back in ${where}.`, { op: 'soldout', type: t.dataset.t, key: k, store: soldStore, on: !t.checked }); }
    if (t.dataset.do === 'pause') { const s = get('store', k); quick(t, { op: 'set', type: 'store', key: k, set: { paused: !t.checked } }, t.checked ? `${s.name} takes orders again.` : `${s.name} stopped taking online orders.`, { op: 'set', type: 'store', key: k, set: { paused: t.checked } }); }
    if (t.dataset.do === 'setting') quick(t, { op: 'set', type: 'settings', set: { [k]: t.checked } }, 'Saved.', { op: 'set', type: 'settings', set: { [k]: !t.checked } });
    if (t.dataset.do === 'onmenu') { const ty = t.dataset.t, d = get(ty, k), n = d.name || d.title; quick(t, { op: 'set', type: ty, key: k, set: { hidden: !t.checked } }, t.checked ? `${n} is on.` : `${n} is off.`, { op: 'set', type: ty, key: k, set: { hidden: t.checked } }); }
    if (t.dataset.do === 'price') { const d = get('dish', k), v = toNum(t.value), old = d.sizes; if (v == null || !(v > 0) || v > 999.99) { t.value = Number(old[0].price).toFixed(2); return toast('A price must be a number above 0.', { bad: true }); } if (v === old[0].price) { t.value = v.toFixed(2); return; } quick(t, { op: 'set', type: 'dish', key: k, set: { sizes: [{ ...old[0], price: v }] } }, `${d.name} is now ${money(v)}.`, { op: 'set', type: 'dish', key: k, set: { sizes: old } }); }
  });
  view.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.price input')) e.target.blur(); });

  start().catch(e => { if (e.status !== 401) showLogin(e.message); });
  window.__admin = { get D() { return D; }, get E() { return E; } };
})();
