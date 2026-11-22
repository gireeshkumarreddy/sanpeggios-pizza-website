/* The three chefs from the Sanpeggio's logo, as playful helpers on every page.
   They stand behind the tab bar on phones (behind the bottom edge on desktop, behind the top of a sheet when one is open),
   peek, stroll across, cheer, and pop up to react when you choose something: "Chicken Tikka Masala? Spicy pick, good choice!"
   Each chef is a puppet built from the logo film's own drawings (assets/sprites/*.webp): body, eyes that blink, brows,
   a hat that tips and, for the middle chef, the arm with the pizza peel that waves. Tap a chef and they do a trick.
   API: Crew.react(text), Crew.choose(id, name), Crew.added(id, name), Crew.cheer(text), Crew.pick(el, text, onTap), Crew.hush() */
(() => {
  if (window.Crew) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const app = document.body.classList.contains('app');
  // stage coordinates of each drawing (from assets/sprites/sprites.json): x, y, w, h
  const P = { 'L-brow1': [611, 402, 22, 14], 'L-brow2': [572, 425, 18, 19], 'L-eye': [593, 432, 16, 27], 'L-hat': [445, 243, 238, 202], 'L-base': [420, 319, 346, 542],
    'M-brow1': [809, 340, 25, 12], 'M-brow2': [858, 347, 24, 15], 'M-eye': [856, 359, 18, 25], 'M-arm': [893, 105, 295, 417], 'M-hat': [751, 208, 265, 147], 'M-base': [637, 290, 318, 506],
    'R-brow1': [1093, 410, 26, 12], 'R-brow2': [1139, 432, 16, 28], 'R-eye': [1112, 444, 24, 23], 'R-hat': [1072, 262, 244, 211], 'R-base': [891, 365, 322, 485] };
  const CHEFS = {
    L: { parts: ['L-base', 'L-brow1', 'L-brow2', 'L-eye', 'L-hat'], hat: [585, 372], box: [420, 243, 346, 618], slot: .06 },
    M: { parts: ['M-base', 'M-brow1', 'M-brow2', 'M-eye', 'M-arm', 'M-hat'], hat: [852, 318], arm: [914, 484], box: [637, 105, 551, 691], slot: .36 },
    R: { parts: ['R-base', 'R-brow1', 'R-brow2', 'R-eye', 'R-hat'], hat: [1150, 418], box: [891, 262, 425, 588], slot: .7 },
  };
  const LINES = {
    tikka: 'Chicken Tikka Masala? Spicy pick, good choice!', superduper: 'Ten toppings! You mean business.', 'mr-meaty': 'Mr. Meaty! A person of taste.',
    supreme: 'Supreme? Supremely good choice!', veggie: 'Very Veggie, very good!', hawaiian: 'Hawaiian Punch! Sweet one.', fajita: 'Fajita Fiesta! Olé!',
    meatballs: 'Chef Dan’s favorite. Good one!', bbq: 'BBQ Chicken, smoky and good!', buffalo: 'Buffalo Chicken? Brave and tasty!', white: 'The White! Garlic lovers unite.',
    alfredo: 'Spinach & Bacon Alfredo, creamy pick!', pesto: 'Pesto! Fresh choice.', pepperoni: 'The classic. Respect!', cheese: 'Simple and perfect.',
    byo: 'Build it your way, chef!', wings: 'Wings! Mild or hot?', boneless: 'Boneless, no mess. Nice!', cheesebread: 'Cheese bread is always a yes.',
    breadsticks: 'Breadsticks, the perfect sidekick.', greek: 'A Greek salad! Good balance.', tossed: 'Fresh and crunchy, good one!', dip: 'Extra dip? Smart.',
    spaghetti: 'Spaghetti night!', 'alfredo-pasta': 'Fettuccine Alfredo, so creamy!', lasagna: 'Lasagna! Layers of love.', ziti: 'Baked ziti, comfort food!',
    kids: 'One for the little chef!', 'cal-supreme': 'Calzone! Pizza’s cozy cousin.', 'cal-veggie': 'Veggie calzone, good one!', 'cal-byo': 'Your own calzone? Nice!',
    'sub-italian': 'The Italian sub, bellissimo!', 'sub-chicken': 'Chicken sub, good choice!', 'sub-meatball': 'Meatball sub, yes chef!', 'sub-ham': 'Ham & cheese, a classic!',
    'sub-veggie': 'Veggie sub, crisp pick!', cookie: 'Cookie for dessert? Smart.', tiramisu: 'Tiramisu! Sweet finish.', limoncello: 'Limoncello cake, so fresh!',
    'two-litre': 'Drinks for the table!', bottle: 'Ice cold, good call.', tea: 'Sweet tea, very Alabama!', fountain: 'Refreshing!',
    family: 'Family night! Everyone’s happy.', duo: 'Two pizzas at $12 each. Deal!', bogopizza: 'Second pizza half off. Smart!', bogopasta: 'Pasta for two, half off!',
    bogowings: 'Double wings, half off the second!', freedel: 'Free delivery over $40!', breadsticks_deal: 'Free breadsticks, yes please!', lunch: 'Lunch in 7 minutes. We’re fast!',
  };
  const GOOD = ['Good choice!', 'Good one!', 'Ooh, nice pick!', 'Great taste!', 'Yes, chef!', 'That one’s a favorite!'];
  const ADDED = ['In the bag!', 'Great pick!', 'Coming right up!', 'Good one!', 'Into the oven soon!'];
  const TAPS = ['Hey! Hungry?', 'Fresh dough, every day.', 'Hand-tossed, just for you.', 'Hee hee, that tickles!', 'Pizza time?', 'Happiness is handmade!', 'Try the Super-Duper!', 'We’re the chefs from the logo!'];
  const WALK = ['Hot pizza coming through!', 'Just checking the oven…', 'Dough’s rising!', '', '', ''];
  const pick = a => a[Math.floor(Math.random() * a.length)];

  let layer, chefs = {}, ready = false, busy = 0, lastWho = 'R', lastUser = Date.now(), hideT = {};
  const k = () => innerWidth >= 1024 ? .26 : innerWidth >= 640 ? .24 : .2;

  function puppet(c, onTap) {
    const d = CHEFS[c], [bx, by, bw, bh] = d.box;
    const el = document.createElement('div'); el.className = `chef chef-${c}`; el.dataset.c = c;
    el.innerHTML = '<div class="cf-bob"><div class="cf-flip"><div class="cf-fig"></div></div></div><div class="cf-say" role="status" aria-live="polite"></div>';
    const fig = el.querySelector('.cf-fig'); fig.style.width = bw + 'px'; fig.style.height = bh + 'px';
    for (const p of d.parts) {
      const [x, y, w, h] = P[p], im = new Image(); im.src = `assets/sprites/${p}.webp`; im.alt = ''; im.draggable = false; im.decoding = 'async';
      im.className = 'cf-' + p.slice(2).replace(/\d$/, '');
      Object.assign(im.style, { left: x - bx + 'px', top: y - by + 'px', width: w + 'px', height: h + 'px' });
      if (p.endsWith('hat')) im.style.transformOrigin = `${d.hat[0] - x}px ${d.hat[1] - y}px`;
      if (p === 'M-arm') im.style.transformOrigin = `${d.arm[0] - x}px ${d.arm[1] - y}px`;
      fig.append(im);
    }
    el.style.setProperty('--bd', (Math.random() * 3).toFixed(2) + 's');
    fig.addEventListener('click', e => { e.stopPropagation(); onTap ? onTap() : trick(c); });
    return el;
  }
  // where the chefs stand: behind the top edge of an open sheet, the toast, the tab bar, or the bottom of the window
  function anchor() {
    const sh = document.getElementById('sheet');
    if (sh && !sh.hidden && document.body.classList.contains('sheet-open')) { const r = sh.getBoundingClientRect(); return { b: innerHeight - r.top - 2, z: 95, l: r.left, r: r.right, peek: r.top < 210 }; }
    const t = document.querySelector('.toast.on:not(.top), .abar-toast.on');
    if (t) { const r = t.getBoundingClientRect(); return { b: innerHeight - r.top - 2, z: app ? 109 : 59, l: r.left, r: r.right, under: true }; }
    // bars pinned to the bottom of a screen (the builder's Add bar, the bag's Checkout bar): stand behind them, never over the button
    for (const [sel, z] of [['#b-foot', 29], ['.foot-bar', 19]]) {
      const f = document.querySelector(sel); if (!f || !f.offsetParent) continue;
      const r = f.getBoundingClientRect(); if (r.top < innerHeight - 20 && r.bottom > innerHeight - 220) return { b: innerHeight - r.top - 2, z, l: r.left, r: r.right };
    }
    const tabs = document.querySelector('#tabs, .abar');
    if (tabs && getComputedStyle(tabs).display !== 'none') { const r = tabs.getBoundingClientRect(); return { b: innerHeight - r.top - 6, z: app ? 69 : 47, l: 0, r: innerWidth }; }
    const v = document.getElementById('view'); const r = v ? v.getBoundingClientRect() : { left: 0, right: innerWidth };
    return { b: 0, z: 60, l: Math.max(0, r.left), r: Math.min(innerWidth, r.right) };
  }
  function place(c, a, x) {
    const el = chefs[c], kk = k(), w = CHEFS[c].box[2] * kk;
    el.style.setProperty('--k', kk); el.style.width = w + 'px'; el.style.height = CHEFS[c].box[3] * kk + 'px';
    if (x == null) x = a.l + (a.r - a.l) * CHEFS[c].slot;
    el.style.left = Math.max(a.l + 4, Math.min(a.r - w - 4, x)) + 'px';
    layer.style.bottom = a.b + 'px'; layer.style.zIndex = a.z;
  }
  function bubble(c, text, onTap) {
    const el = chefs[c], say = el.querySelector('.cf-say');
    say.textContent = text || ''; say.classList.toggle('on', !!text); say.classList.toggle('tap', !!onTap);
    say.onclick = onTap ? e => { e.stopPropagation(); onTap(); hide(c); } : null;
    say.style.setProperty('--sx', '0px');
    if (text && el.classList.contains('side')) { const r = el.getBoundingClientRect(); say.style.maxWidth = Math.max(140, Math.min(260, innerWidth - r.right - 4)) + 'px'; }
    else say.style.maxWidth = '';
    if (text && !el.classList.contains('side')) { const r = el.getBoundingClientRect(), bw = say.offsetWidth, x0 = r.left + r.width / 2 - bw / 2; let sx = 0; if (x0 < 8) sx = 8 - x0; if (x0 + bw > innerWidth - 8) sx = innerWidth - 8 - (x0 + bw); say.style.setProperty('--sx', sx + 'px'); }
  }
  function show(c, mode, text, ms = 2800, onTap) {
    if (!ready) return;
    const el = chefs[c]; clearTimeout(hideT[c]);
    el.classList.remove('walking', 'is-peek', 'is-pop', 'is-hide'); void el.offsetWidth;
    el.classList.add(mode === 'peek' ? 'is-peek' : 'is-pop');
    if (mode !== 'peek') { el.classList.remove('talk', 'hop'); void el.offsetWidth; el.classList.add('talk', 'hop'); }
    bubble(c, text, onTap);
    hideT[c] = setTimeout(() => hide(c), ms);
  }
  function hide(c) { const el = chefs[c]; if (!el) return; clearTimeout(hideT[c]); el.classList.remove('is-peek', 'is-pop', 'talk', 'hop', 'walking', 'side'); el.classList.add('is-hide'); bubble(c, ''); }
  function next() { const order = ['L', 'M', 'R']; lastWho = order[(order.indexOf(lastWho) + 1) % 3]; return lastWho; }
  function trick(c) {
    lastUser = Date.now();
    const el = chefs[c]; el.classList.remove('talk', 'hop', 'spin'); void el.offsetWidth; el.classList.add('talk', Math.random() < .3 ? 'spin' : 'hop');
    bubble(c, pick(TAPS)); clearTimeout(hideT[c]); hideT[c] = setTimeout(() => hide(c), 2600);
  }

  const Crew = {
    react(text, o = {}) {
      if (!ready) return;
      const a = anchor(), c = o.who || next();
      ['L', 'M', 'R'].forEach(x => { if (x !== c) hide(x); });
      // little room above a tall sheet: the chef stands at its left edge and talks sideways
      chefs[c].classList.toggle('side', !!a.peek);
      place(c, a, a.peek ? a.l + 10 : o.x); show(c, 'pop', text, o.ms || 2800, o.onTap); busy = Date.now();
    },
    choose(id, name) { Crew.react(LINES[id] || `${name}? ${pick(GOOD)}`); },
    added(id, name) { Crew.react(`${pick(ADDED)}${name ? ` ${name} is in your bag.` : ''}`); },
    deal(id) { Crew.react(LINES[id === 'breadsticks' ? 'breadsticks_deal' : id] || pick(GOOD)); },
    cheer(text, tries = 0) {
      if (!ready) return;
      // the three of them need room: wait until any open sheet is closed
      if (document.body.classList.contains('sheet-open')) { if (tries < 8) setTimeout(() => Crew.cheer(text, tries + 1), 1500); return; }
      const a = anchor();
      ['L', 'M', 'R'].forEach((c, i) => { place(c, a); setTimeout(() => show(c, 'pop', c === 'M' ? text : '', 3000), i * 140); });
      busy = Date.now();
    },
    pick(el, text, onTap) {
      if (!ready || !el) return; const a = anchor(), r = el.getBoundingClientRect(), c = next();
      place(c, a, r.left + r.width / 2 - CHEFS[c].box[2] * k() / 2);
      el.classList.add('chef-pick'); setTimeout(() => el.classList.remove('chef-pick'), 5200);
      show(c, 'pop', text, 5000, onTap); busy = Date.now();
    },
    hush() { ['L', 'M', 'R'].forEach(hide); },
    // a chef for a scene inside the page (the order tracker): place it yourself; el.say(text), el.act('hop' | 'spin')
    make(c, kk = .2) {
      let el;
      el = puppet(c, () => { el.say(pick(TAPS)); el.act(Math.random() < .3 ? 'spin' : 'hop'); });
      el.classList.add('chef-scene'); el.style.setProperty('--k', kk); el.style.width = CHEFS[c].box[2] * kk + 'px'; el.style.height = CHEFS[c].box[3] * kk + 'px';
      const say = el.querySelector('.cf-say');
      el.say = (t, ms = 2600) => { say.textContent = t; say.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => say.classList.remove('on'), ms); };
      el.act = cls => { el.classList.remove('talk', 'hop', 'spin'); void el.offsetWidth; el.classList.add('talk', cls || 'hop'); };
      return el;
    },
  };
  window.Crew = Crew;

  // idle life: a chef peeks, strolls across, or (in the app's menu) points out a chef's pick
  function stroll() {
    const a = anchor(), c = pick(['L', 'M', 'R']), el = chefs[c], w = CHEFS[c].box[2] * k(), ltr = Math.random() < .5;
    place(c, a, ltr ? a.l - w - 10 : a.r + 10);
    el.classList.remove('is-hide', 'is-pop'); el.classList.add('is-peek', 'walking'); el.classList.toggle('flip', ltr === (c === 'R'));
    el.style.transition = 'none'; void el.offsetWidth; el.style.transition = '';
    const dur = Math.max(5, (a.r - a.l) / 70);
    el.style.setProperty('--walk', dur + 's');
    requestAnimationFrame(() => { el.style.left = (ltr ? a.r + 10 : a.l - w - 10) + 'px'; });
    const line = pick(WALK); if (line) setTimeout(() => bubble(c, line), dur * 300);
    clearTimeout(hideT[c]); hideT[c] = setTimeout(() => { bubble(c, ''); el.classList.remove('walking', 'flip'); hide(c); }, dur * 1000 + 100);
  }
  function chefsPick() {
    const view = document.body.dataset.view;
    if (!app || (view && view !== 'menu')) return false;
    const cards = [...document.querySelectorAll('.item[data-id]:not(.wide)')].filter(el => { const r = el.getBoundingClientRect(); return r.top > 90 && r.bottom < innerHeight - 140 && r.width; });
    if (!cards.length) return false;
    const el = pick(cards), name = el.querySelector('h3') ? el.querySelector('h3').textContent : 'this one';
    Crew.pick(el, `Chef’s pick: ${name}! Tap to see it.`, () => { const b = el.querySelector('.item-hit'); b && b.click(); });
    return true;
  }
  function idle() {
    const quiet = Date.now() - lastUser > 5000 && Date.now() - busy > 9000;
    const sheetOpen = document.body.classList.contains('sheet-open'), view = document.body.dataset.view || '';
    if (quiet && !sheetOpen && !document.hidden && !['checkout', 'order', 'build'].includes(view) && !document.getElementById('intro')) {
      const r = Math.random();
      if (r < .2 && chefsPick()) { /* done */ } else if (r < .55 && !reduce) stroll(); else { const c = pick(['L', 'M', 'R']); place(c, anchor()); show(c, 'peek', '', 3200); }
    }
    setTimeout(idle, 12000 + Math.random() * 9000);
  }
  ['pointerdown', 'keydown', 'scroll', 'wheel'].forEach(t => addEventListener(t, () => { lastUser = Date.now(); }, { passive: true }));

  function init() {
    if (ready) return;
    layer = document.createElement('div'); layer.id = 'crew'; layer.setAttribute('aria-label', 'The Sanpeggio’s chefs');
    for (const c of ['L', 'M', 'R']) { chefs[c] = puppet(c); chefs[c].classList.add('is-hide'); layer.append(chefs[c]); }
    document.body.append(layer); ready = true;
    const a = anchor(); ['L', 'M', 'R'].forEach(c => place(c, a));
    addEventListener('resize', () => { const a2 = anchor(); ['L', 'M', 'R'].forEach(c => { if (!chefs[c].classList.contains('walking')) place(c, a2); }); });
    // first time this visit in the app: the three of them say hello
    let hi = true; try { hi = !sessionStorage.getItem('sp:crew-hi'); sessionStorage.setItem('sp:crew-hi', '1'); } catch (e) { /* */ }
    if (app && hi) setTimeout(() => Crew.cheer('Hi! We’re the Sanpeggio’s chefs. Pick something tasty!'), 700);
    setTimeout(idle, 9000);
  }
  const start = () => (window.requestIdleCallback ? requestIdleCallback(init, { timeout: 2000 }) : setTimeout(init, 900));
  if (document.getElementById('intro') && !document.documentElement.classList.contains('no-intro')) document.addEventListener('sp:intro-done', start, { once: true });
  else if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  // if the intro is skipped, start anyway
  setTimeout(() => { if (!ready && !document.getElementById('intro')) start(); }, 6000);
})();
