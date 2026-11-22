/* Brand pages share the ordering app's bag: the phone tab bar, the header's bag total, and "add to bag" from the
   Menu page and the classic builder. Reads and writes the same localStorage key as js/app.js. Needs js/app-data.js. */
(() => {
  const D = window.SP; if (!D || document.body.classList.contains('app')) return;
  const KEY = 'sp-app', reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  const store = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* private mode */ } };
  const money = n => '$' + (Math.round(n * 100) / 100).toFixed(2);
  const totals = s => { const c = s.cart || []; return { count: c.reduce((a, l) => a + (l.qty || 1), 0), sub: c.reduce((a, l) => a + D.unit(l) * (l.qty || 1), 0) }; };
  const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const I = {
    menu: '<path d="M3.5 7.5c5.5-3.3 11.5-3.3 17 0L12 21.5 3.5 7.5z"/><path d="M5 10c4.6-2.4 9.4-2.4 14 0"/>',
    deals: '<path d="M3 12V4h8l10 10-8 8L3 12z"/><circle cx="7.5" cy="8" r="1.6"/>',
    bag: '<path d="M5 8h14l-1.2 13H6.2L5 8z"/><path d="M9 10V6.5a3 3 0 016 0V10"/>',
    orders: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3z"/><path d="M9 8h6M9 12h6"/>',
    more: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
  };

  // phone tab bar, same as the app's
  const bar = document.createElement('nav'); bar.className = 'abar'; bar.setAttribute('aria-label', 'Order');
  bar.innerHTML = `<a href="index.html#menu">${ic(I.menu)}Menu</a><a href="index.html#deals">${ic(I.deals)}Deals</a><a class="abar-bag" href="index.html#bag">${ic(I.bag)}<span>Order</span><em hidden></em></a><a href="index.html#orders">${ic(I.orders)}Orders</a><a href="index.html#more">${ic(I.more)}More</a>`;
  document.body.append(bar); document.body.classList.add('has-abar');
  const pill = document.querySelector('.bar-cta .pill-cream');
  function paint() {
    const t = totals(load()), b = bar.querySelector('.abar-bag');
    b.classList.toggle('full', t.count > 0); b.querySelector('span').textContent = t.count ? money(t.sub) : 'Order';
    const n = b.querySelector('em'); n.hidden = !t.count; n.textContent = t.count;
    b.setAttribute('aria-label', t.count ? `Bag, ${t.count} item${t.count > 1 ? 's' : ''}, ${money(t.sub)}` : 'Start an order');
    b.href = t.count ? 'index.html#bag' : 'index.html';
    if (pill) { pill.textContent = t.count ? `Bag · ${money(t.sub)}` : 'Order now'; pill.href = t.count ? 'index.html#bag' : 'index.html'; }
  }
  addEventListener('storage', e => { if (e.key === KEY) paint(); });
  paint();

  // a small "added" note with a link to the bag
  const note = document.createElement('div'); note.className = 'abar-toast'; note.setAttribute('role', 'status'); document.body.append(note);
  let nt;
  const toast = (t, s) => { clearTimeout(nt); note.innerHTML = `<span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span><a href="index.html#bag">View bag</a>`; note.classList.add('on'); nt = setTimeout(() => note.classList.remove('on'), 3800); };
  function fly(from, src) {
    const tgt = getComputedStyle(bar).display !== 'none' ? bar.querySelector('.abar-bag') : pill;
    if (!from || !tgt || reduce) return;
    const r = from.getBoundingClientRect(), t = tgt.getBoundingClientRect(), s = Math.min(Math.max(r.width, 60), 180);
    const im = new Image(); im.src = src; im.alt = ''; im.className = 'abar-fly'; Object.assign(im.style, { width: s + 'px', height: s + 'px', left: r.left + r.width / 2 - s / 2 + 'px', top: r.top + r.height / 2 - s / 2 + 'px' });
    document.body.append(im);
    const dx = t.left + t.width / 2 - (r.left + r.width / 2), dy = t.top + t.height / 2 - (r.top + r.height / 2);
    im.animate([{ transform: 'none' }, { offset: .5, transform: `translate(${dx * .45}px, ${Math.min(dy * .35, 0) - 90}px) scale(.6) rotate(180deg)` }, { transform: `translate(${dx}px, ${dy}px) scale(.15) rotate(340deg)`, opacity: .6 }], { duration: 760, easing: 'cubic-bezier(.45,0,.55,1)' }).onfinish = () => { im.remove(); tgt.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }); };
  }
  window.SPBag = {
    add(line, from, label) {
      const s = load(); s.cart = s.cart || [];
      const sig = l => l.kind + '|' + l.id + '|' + JSON.stringify(l.cfg || {}) + (l.kind === 'fixed' ? l.n + l.unit : '');
      const ex = s.cart.find(l => sig(l) === sig(line) && !l.free);
      if (ex) ex.qty += 1; else s.cart.push({ ...line, qty: 1, uid: Math.random().toString(36).slice(2, 9) });
      store(s); paint(); fly(from, line.kind === 'fixed' ? line.img : `assets/img/app/${(D.ITEM[line.id] || {}).img || 'cheese'}.webp`);
      toast(`Added: ${label || line.n || (D.ITEM[line.id] || {}).n}`, s.store ? '' : 'Pick your store when you check out');
      setTimeout(() => { if (window.Crew) window.Crew.added(line.id, label || line.n || (D.ITEM[line.id] || {}).n); }, 450);
    },
  };

  // the classic builder page: "Order it" puts that exact pizza in the bag
  const total = document.getElementById('mb-total');
  if (total) {
    const go = total.parentElement.querySelector('a');
    go.textContent = 'Add to bag'; go.removeAttribute('rel');
    go.addEventListener('click', e => {
      e.preventDefault();
      const size = +(document.querySelector('#sizes [aria-pressed="true"]') || { dataset: { i: 2 } }).dataset.i;
      const crust = ['ny', 'thin', 'cauli'][+(document.querySelector('#crusts [aria-pressed="true"]') || { dataset: { crust: 0 } }).dataset.crust];
      const tops = {};
      document.querySelectorAll('#mb-tops [aria-pressed="true"]').forEach(c => { const t = D.tops.find(x => x.n.toLowerCase() === c.textContent.trim().toLowerCase()); if (t) tops[t.k] = { w: 'whole', x: 1 }; });
      window.SPBag.add({ kind: 'byo', id: 'byo', cfg: { size, crust: D.crusts.find(c => c.k === crust && (!c.only || c.only.includes(size))) ? crust : 'ny', sauce: 'Homemade red', cheese: 'Regular', tops } }, document.getElementById('mb-pie'), 'your pizza');
    });
  }
})();
