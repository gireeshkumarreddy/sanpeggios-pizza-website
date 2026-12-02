/* The ordering app's menu, stores, deals and prices (a copy of the old js/app-data.js), so the brand pages price the bag
   exactly the way the ordering app does. makeSP(content) reads the CMS content into it; without content it keeps the
   built-in copy. Only the bag on the brand pages uses it (lib/site/bag.ts), and it is loaded only when the bag is needed. */
export function makeSP(cms) {
  const T = (k, n, byo = true) => ({ k, n, byo });
  const tops = [T('pepperoni', 'Pepperoni'), T('sausage', 'Sausage'), T('beef', 'Beef'), T('ham', 'Ham'), T('bacon', 'Bacon'), T('chicken', 'Chicken'),
    T('meatballs', 'Meatballs'), T('mushrooms', 'Mushrooms'), T('onions', 'Onions'), T('green-peppers', 'Green peppers'), T('black-olives', 'Black olives'),
    T('green-olives', 'Green olives'), T('sun-dried-tomatoes', 'Sun-dried tomatoes'), T('spinach', 'Spinach'), T('pineapple', 'Pineapple'),
    T('jalapenos', 'Jalapeños'), T('banana-peppers', 'Banana peppers'), T('hot-peppers', 'Hot peppers'), T('tomatoes', 'Tomatoes', false)];
  const sizes = [{ in: '7”', n: 'Small' }, { in: '12”', n: 'Medium' }, { in: '14”', n: 'Large' }, { in: '16”', n: 'X-Large' }];
  const house = [10.99, 17.99, 20.99, 23.99];
  const P = (id, n, d, img, tops, o = {}) => ({ id, cat: 'pizza', kind: 'pizza', n, d, img, tops, prices: house.map(p => +(p + (o.plus || 0)).toFixed(2)), ...o });
  const S = (id, cat, sec, n, d, img, groups, o = {}) => ({ id, cat, sec, kind: 'simple', n, d, img, groups, ...o });
  const one = p => [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Regular', p }] }];
  const flavours = { k: 'flav', n: 'Flavour', one: true, ch: ['Mild Buffalo', 'Hot Buffalo', 'Parmesan Garlic', 'Lemon Pepper', 'Mango Habanero'].map(n => ({ n })) };
  const dress = { k: 'dress', n: 'Dressing', one: true, ch: [{ n: 'Ranch' }, { n: 'Greek' }] };
  const saladAdd = { k: 'add', n: 'Add to it', ch: [{ n: 'Chicken', p: [2.49, 2.99] }, { n: 'Extra feta', p: [1.00, 1.75] }, { n: 'Extra dressing', p: [.75, .75] }] };
  const pastaAdd = { k: 'add', n: 'Add meat', ch: [{ n: 'Meatball', p: 3.99 }, { n: 'Chicken', p: 4.49 }] };
  const soda = { k: 'flav', n: 'Drink', one: true, ch: ['Coca-Cola', 'Diet Coke', 'Coca-Cola Zero Sugar', 'Sprite', 'Pibb Extra', 'Minute Maid Lemonade', 'Dasani Water'].map(n => ({ n })) };
  const subAdd = { k: 'add', n: 'Extras', ch: [{ n: 'Extra cheese', p: 2.00 }] };

  const items = [
    // pizza: the two classics are build-your-own pizzas with a preset
    { id: 'pepperoni', cat: 'pizza', sec: 'Homestyle Pizza', kind: 'byo', n: 'Pepperoni', d: 'Hand-tossed New York-style crust, homemade sauce, cheese medley and pepperoni.', img: 'pepperoni', preset: ['pepperoni'] },
    { id: 'cheese', cat: 'pizza', sec: 'Homestyle Pizza', kind: 'byo', n: 'Cheese', d: 'Our homemade sauce and a melty cheese medley on hand-tossed dough.', img: 'cheese', preset: [] },
    P('superduper', 'Super-Duper Supreme', 'Pepperoni, mushrooms, green peppers, onions, beef, sausage, black olives, bacon, ham & pineapple.', 'superduper', ['pepperoni', 'mushrooms', 'green-peppers', 'onions', 'beef', 'sausage', 'black-olives', 'bacon', 'ham', 'pineapple'], { sec: 'Specialty Pizzas', plus: 1, tag: '10 toppings' }),
    P('mr-meaty', 'Mr. Meaty', 'Pepperoni, ham, bacon, beef & sausage.', 'mr-meaty', ['pepperoni', 'ham', 'bacon', 'beef', 'sausage'], { sec: 'Specialty Pizzas', tag: '5 meats' }),
    P('supreme', 'Supreme', 'Pepperoni, beef & sausage, mushrooms, green peppers & onion.', 'supreme', ['pepperoni', 'beef', 'sausage', 'mushrooms', 'green-peppers', 'onions'], { sec: 'Specialty Pizzas' }),
    P('veggie', 'Very Veggie', 'Mushroom, onions, green peppers, black olives & tomatoes.', 'veggie', ['mushrooms', 'onions', 'green-peppers', 'black-olives', 'tomatoes'], { sec: 'Specialty Pizzas', tag: 'Meat-free' }),
    P('tikka', 'Chicken Tikka Masala', 'Signature tikka masala sauce, tikka masala chicken, red onions, jalapeños and arugula.', 'tikka', ['chicken', 'onions', 'jalapenos'], { sec: 'Gourmet Pizzas', plus: 2, sauce: 'Tikka masala', tag: 'Spicy' }),
    P('hawaiian', 'Hawaiian Punch', 'A melted medley of cheeses and sauce, topped with ham & pineapple.', 'hawaiian', ['ham', 'pineapple'], { sec: 'Gourmet Pizzas' }),
    P('fajita', 'Fajita Fiesta', 'Cheese medley and sauce topped with fajita chicken, green peppers & onions.', 'fajita', ['chicken', 'green-peppers', 'onions'], { sec: 'Gourmet Pizzas' }),
    P('meatballs', 'Chef’s Meatballs', 'Pizza chef Dan’s favorite, with meatballs, spinach, mushrooms & red onions.', 'meatballs', ['meatballs', 'spinach', 'mushrooms', 'onions'], { sec: 'Gourmet Pizzas' }),
    P('bbq', 'BBQ Chicken', 'Barbecue sauce, cheese medley & chicken.', 'bbq', ['chicken'], { sec: 'Gourmet Pizzas', sauce: 'BBQ' }),
    P('buffalo', 'Buffalo Chicken', 'Mild buffalo sauce, cheese medley & chicken.', 'buffalo', ['chicken'], { sec: 'Gourmet Pizzas', sauce: 'Mild Buffalo' }),
    P('white', 'White', 'Alfredo sauce, cheese medley & garlic.', 'white', [], { sec: 'Gourmet Pizzas', sauce: 'Alfredo' }),
    P('alfredo', 'Spinach & Bacon Alfredo', 'Alfredo sauce, cheese medley, bacon & spinach.', 'alfredo', ['bacon', 'spinach'], { sec: 'Gourmet Pizzas', sauce: 'Alfredo' }),
    P('pesto', 'Pesto', 'Fresh pesto sauce and sun-dried tomatoes, topped with cheese medley.', 'pesto', ['sun-dried-tomatoes'], { sec: 'Gourmet Pizzas', sauce: 'Pesto' }),
    // build your own
    { id: 'byo', cat: 'build', sec: 'Build Your Own', kind: 'byo', n: 'Build Your Own Pizza', d: 'Your size, your crust, your sauce and up to 18 toppings. Half-and-half welcome.', img: 'byo', preset: [] },
    // wings & sides
    S('wings', 'wings', 'Wings', 'Traditional Wings', 'Mild or hot, enough to share. Served with Ranch.', 'wings-mild', [{ k: 'size', n: 'Size', one: true, ch: [{ n: '6 pcs', p: 9.99 }, { n: '12 pcs', p: 19.99 }] }, flavours]),
    S('boneless', 'wings', 'Wings', 'Boneless Wings', 'All the flavour, no bones. Served with Ranch.', 'boneless-mild', [{ k: 'size', n: 'Size', one: true, ch: [{ n: '6 pcs', p: 6.99 }, { n: '12 pcs', p: 12.99 }] }, flavours]),
    S('cheesebread', 'wings', 'Breads', 'Cheese Bread', 'Baked fresh in our ovens, with homemade sauce to dip.', 'breads', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Small', p: 8.99 }, { n: 'Large', p: 12.99 }] }]),
    S('breadsticks', 'wings', 'Breads', 'Breadsticks', 'Buttery, garlicky and baked fresh.', 'breadsticks', one(6.99)),
    S('greek', 'wings', 'Salads', 'Greek Salad', 'Crisp greens, fresh veggies and feta with house-made dressing.', 'salad', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Small', p: 6.99 }, { n: 'Large', p: 8.99 }] }, dress, saladAdd]),
    S('tossed', 'wings', 'Salads', 'Tossed Salad', 'Crisp greens and fresh veggies with house-made dressing.', 'tossed', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Small', p: 6.49 }, { n: 'Large', p: 8.49 }] }, dress, saladAdd]),
    S('dip', 'wings', 'Extras', 'Dip Cup (2 oz)', 'Ranch, marinara, Alfredo, Greek vinaigrette or garlic butter.', 'dip', [{ k: 'flav', n: 'Dip', one: true, ch: ['Ranch', 'Marinara', 'Alfredo', 'Greek vinaigrette', 'Garlic butter'].map(n => ({ n, p: .75 })) }], { small: true }),
    // pasta, calzones, subs
    S('spaghetti', 'pasta', 'Pastas', 'Spaghetti', 'Classic Italian, served with fresh-from-the-oven buttery garlic bread.', 'pasta', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Regular', p: 10.99 }] }, pastaAdd]),
    S('alfredo-pasta', 'pasta', 'Pastas', 'Fettuccine Alfredo', 'Creamy Alfredo, served with buttery garlic bread.', 'fettuccine', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Regular', p: 10.99 }] }, pastaAdd]),
    S('lasagna', 'pasta', 'Pastas', 'Lasagna', 'Layered and baked, served with buttery garlic bread.', 'lasagna', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Regular', p: 11.99 }] }, pastaAdd]),
    S('ziti', 'pasta', 'Pastas', 'Ziti', 'Baked ziti, served with buttery garlic bread.', 'ziti', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Regular', p: 10.99 }] }, pastaAdd]),
    S('kids', 'pasta', 'Pastas', 'Kid’s Spaghetti', 'A smaller plate for smaller people.', 'pasta', one(6.99)),
    S('cal-supreme', 'pasta', 'Calzones', 'Super Supreme Calzone', 'Folded pizza crust stuffed with cheese and toppings, with homemade sauce to dip.', 'calzone', one(11.99)),
    S('cal-veggie', 'pasta', 'Calzones', 'Veggie Calzone', 'Stuffed with cheese and veggies, with homemade sauce to dip.', 'cal-veggie', one(9.99)),
    S('cal-byo', 'pasta', 'Calzones', 'Build Your Own Calzone', 'Cheese inside; add toppings at $1.50 each.', 'calzone', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Cheese', p: 7.99 }] }, { k: 'add', n: 'Toppings, $1.50 each', ch: tops.filter(t => t.byo).map(t => ({ n: t.n, p: 1.50 })) }]),
    S('sub-italian', 'pasta', 'Subs', 'Italian Sub', 'Fresh bread topped with meats, cheese and veggies.', 'sub', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Regular', p: 10.99 }] }, subAdd]),
    S('sub-chicken', 'pasta', 'Subs', 'Chicken Sub', 'Fresh bread, chicken, cheese and veggies.', 'sub-chicken', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Regular', p: 10.99 }] }, subAdd]),
    S('sub-meatball', 'pasta', 'Subs', 'Meatball Sub', 'Meatballs, sauce and melted cheese.', 'sub-meatball', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Regular', p: 10.99 }] }, subAdd]),
    S('sub-ham', 'pasta', 'Subs', 'Ham & Cheese Sub', 'Fresh bread, ham, cheese and veggies.', 'sub-ham', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Regular', p: 10.99 }] }, subAdd]),
    S('sub-veggie', 'pasta', 'Subs', 'Veggie Sub', 'Fresh bread, cheese and crisp veggies.', 'sub-veggie', [{ k: 'size', n: 'Size', one: true, ch: [{ n: 'Regular', p: 8.99 }] }, subAdd]),
    // sweets & drinks
    S('cookie', 'sweets', 'Desserts', '8” Chocolate Chip Cookie', 'Warm, gooey and big enough to share.', 'desserts', one(10.99)),
    S('tiramisu', 'sweets', 'Desserts', 'Tiramisu', 'The Italian classic.', 'tiramisu', one(6.99)),
    S('limoncello', 'sweets', 'Desserts', 'Limoncello Mascarpone Cake', 'Bright lemon and creamy mascarpone.', 'limoncello', one(6.99)),
    S('two-litre', 'sweets', 'Beverages', '2 Litres Soda', 'For the whole table.', 'drinks', [{ k: 'size', n: 'Size', one: true, ch: [{ n: '2 litres', p: 4.79 }] }, soda]),
    S('bottle', 'sweets', 'Beverages', '20oz Drink', 'Ice-cold.', 'drinks', [{ k: 'size', n: 'Size', one: true, ch: [{ n: '20 oz', p: 3.29 }] }, soda]),
    S('tea', 'sweets', 'Beverages', 'Gold Peak Extra Sweet Tea', '18.5 oz bottle.', 'tea', one(3.29)),
    S('fountain', 'sweets', 'Beverages', 'Fountain Drink 16oz', 'At select locations.', 'drinks', one(3.49)),
  ];

  // the offers running on sanpeggiopizza.com/offers (22 Nov 2026), with the ad pictures from that page (/assets/img/ads)
  const deals = [
    { id: 'family', ad: 'family', img: 'superduper', price: 34.99, was: 54, title: 'Family night', tag: 'Save $19', line: '1 large specialty + 1 large 1-topping pizza + breadsticks + 2-litre soda. Feeds 4 to 6.',
      parts: [{ n: 'Large specialty pizza', kind: 'spec' }, { n: 'Large pizza', kind: 'top1' }, { n: '2-litre soda', kind: 'soda' }] },
    { id: 'duo', ad: 'duo', img: 'pepperoni', price: 24.00, title: '2 large 2-topping pizzas', tag: '$12 each', line: 'Get 2 large 2-topping pizzas at just $12 each. Website orders only.',
      parts: [{ n: 'Large pizza 1', kind: 'top2' }, { n: 'Large pizza 2', kind: 'top2' }] },
    { id: 'bogopasta', ad: 'bogo-pasta', img: 'fettuccine', code: 'BOGOPASTA', title: '2nd Alfredo pasta 50% off', tag: 'Code BOGOPASTA', line: 'Buy 1 Alfredo pasta, get the 2nd at 50% off. Website orders only.', adds: ['alfredo-pasta', 2] },
    { id: 'bogowings', ad: 'bogo-wings', img: 'wings', code: 'BOGOWINGS', title: '2nd 12 pc wings 50% off', tag: 'Code BOGOWINGS', line: 'Buy 12 pc traditional wings, get the 2nd at 50% off. Website orders only.', adds: ['wings', 2, { size: 1 }] },
    { id: 'bogopizza', ad: 'bogo-pizza', img: 'cheese', code: 'BOGOPIZZA', title: '2nd large pizza 50% off', tag: 'Code BOGOPIZZA', line: 'Buy 1 14” large cheese pizza, get the 2nd at 50% off. Toppings at extra. Website orders only.', adds: ['cheese', 2] },
    { id: 'freedel', ad: 'free-delivery', img: null, code: 'FREEDEL50', title: 'Free delivery over $40', tag: 'Code FREEDEL50', line: 'Free delivery on all orders above $40. Website orders only; cannot be combined with other offers.' },
    { id: 'breadsticks', ad: 'free-breadsticks', img: 'breads', code: 'FREEBRDSTKS', title: 'Free breadsticks', tag: 'Code FREEBRDSTKS', line: 'Free breadsticks on your first website order.', adds: ['breadsticks', 1] },
    { id: 'lunch', ad: 'lunch', img: 'pepperoni', dine: true, title: 'Lunch under $7, in under 7 minutes', tag: 'Dine-in', line: '2 slices + a 16 oz fountain drink for $6.99, or it’s free. Add a salad for $2.99. Monday to Thursday, 11 AM to 2 PM, dine-in at Valleydale, Hoover, Highway 280 and Chelsea.' },
  ];
  const large = l => !l.free && (l.kind === 'pizza' || l.kind === 'byo') && l.cfg.size === 2;
  const codes = {
    BOGOPIZZA: { n: '2nd large pizza 50% off', kind: 'bogo', need: 'a second large pizza', test: large },
    BOGOWINGS: { n: '2nd 12 pc traditional wings 50% off', kind: 'bogo', need: 'a second 12 pc traditional wings', test: l => !l.free && l.id === 'wings' && l.cfg.sel && l.cfg.sel.size === 1 },
    BOGOPASTA: { n: '2nd Fettuccine Alfredo 50% off', kind: 'bogo', need: 'a second Fettuccine Alfredo', test: l => !l.free && l.id === 'alfredo-pasta' },
    FREEDEL50: { n: 'Free delivery on orders over $40', kind: 'delivery' },
    FREEBRDSTKS: { n: 'Free breadsticks on your first website order', kind: 'free', item: 'breadsticks' },
  };

  const stores = [
    ['valleydale', 'Valleydale', '2657 Valleydale Rd', 'Hoover, AL 35244', '(205) 437-8300', 33.392, -86.763, 18],
    ['trussville', 'Trussville', '7270 Gadsden Hwy #100', 'Trussville, AL 35173', '(205) 655-3399', 33.612, -86.6, 20],
    ['chelsea', 'Chelsea', '50 Chelsea Rd', 'Chelsea, AL 35043', '(205) 678-6710', 33.34, -86.63, 15],
    ['five-points', 'Five Points South', '1024 20th St S #102', 'Birmingham, AL 35205', '(205) 623-2777', 33.5, -86.795, 22],
    ['hwy-150', 'Highway 150', '5250 Medford Dr', 'Hoover, AL 35244', '(205) 701-7920', 33.367, -86.836, 18],
    ['hwy-280', 'Highway 280', '1401 Doug Baker Blvd', 'Birmingham, AL 35242', '(205) 709-8585', 33.424, -86.68, 15],
    ['pelham', 'Pelham', '1948 Montgomery Hwy', 'Pelham, AL 35244', '(205) 354-6661', 33.33, -86.8, 17],
  ].map(([id, n, a, c, ph, lat, lon, prep]) => ({ id, n, a, c, ph, lat, lon, prep }));

  // the sections of the sanpeggiopizza.com menu, in its order, with its own lines
  const cats = [
    { k: 'build', n: 'Build Your Own', img: 'byo' },
    { k: 'homestyle', n: 'Homestyle Pizza', img: 'pepperoni', d: 'Hand-tossed, authentic New York-style crust, topped with homemade tomato sauce, high-quality meats, a medley of melty cheeses, and locally sourced veggies.' },
    { k: 'favorites', n: 'Neighborhood Favorites', img: 'superduper', d: 'Can’t decide? Try one of our most popular pies.' },
    { k: 'pastas', n: 'Pastas', img: 'pasta', d: 'Classic Italian dishes served with fresh-from-the-oven buttery garlic bread.' },
    { k: 'calzones', n: 'Calzones', img: 'calzone', d: 'Folded pizza crust stuffed with cheese, toppings & served with homemade sauce dip.' },
    { k: 'salads', n: 'Salads', img: 'salad', d: 'Crisp greens topped with fresh veggies and meats, plus house-made dressing.' },
    { k: 'subs', n: 'Subs', img: 'sub', d: 'Fresh bread topped with meats, cheese and veggies.' },
    { k: 'wings', n: 'Wings', img: 'wings', d: 'Mild or hot? Either way, get enough to share! Served with Ranch.' },
    { k: 'breads', n: 'Breads', img: 'breads', d: 'Baked fresh in our ovens.' },
    { k: 'desserts', n: 'Desserts', img: 'desserts', d: 'Delectable sweet treats.' },
    { k: 'extras', n: 'Extras', img: 'dip', d: 'Ranch, Marinara, Alfredo, Greek Vinaigrette or Garlic Butter.' },
    { k: 'beverages', n: 'Beverages', img: 'drinks', d: 'Ice-cold favorites.' },
  ];
  // the catering menu's three pizza tiers (catering.html has the whole menu); price is per 14” pizza
  const catering = [{ n: 'For the ‘Fam’', r: '5–10 people', p: '$11.99' }, { n: 'For the Gang', r: '11–20 people', p: '$10.99' }, { n: 'For the Clan', r: '21+ people', p: '$9.99' }];
  // which section an item belongs to
  const mcat = i => i.mc || (i.id === 'byo' ? 'build' : ({ 'Homestyle Pizza': 'homestyle', 'Specialty Pizzas': 'favorites', 'Gourmet Pizzas': 'favorites' })[i.sec] || i.sec.toLowerCase());

  const byo = { base: [8.49, 12.49, 14.49, 16.49], top: [1.50, 1.75, 2.25, 2.75], xcheese: [1.75, 2.00, 2.50, 3.00] };
  const crusts = [{ k: 'ny', n: 'New York style', add: 0 }, { k: 'thin', n: 'Thin & crispy', add: 2, only: [2, 3], note: '14” & 16”' }, { k: 'cauli', n: 'Cauliflower', add: 3, only: [1], note: '12”, gluten-free' }];

  // pricing, shared by the app and the brand pages (one bag everywhere)
  const ITEM = Object.fromEntries(items.map(i => [i.id, i])), DEAL = Object.fromEntries(deals.map(d => [d.id, d]));
  const r2 = n => Math.round(n * 100) / 100;
  const choiceP = (c, si) => c && c.p != null ? (Array.isArray(c.p) ? (c.p[si] ?? c.p[0]) : c.p) : 0;
  function pizzaCfg(it, size = 2) {
    const t = {}; (it.kind === 'pizza' ? it.tops : it.preset || []).forEach(k => { t[k] = { w: 'whole', x: 1 }; });
    return { size, crust: 'ny', sauce: it.sauce || 'Homemade red', cheese: 'Regular', tops: t };
  }
  const simpleCfg = it => ({ sel: Object.fromEntries(it.groups.map(g => [g.k, g.one ? 0 : []])) });
  function unit(l) {
    if (l.free) return 0;
    if (l.kind === 'fixed') return l.unit;
    if (l.kind === 'deal') return DEAL[l.id] ? DEAL[l.id].price : 0;
    const it = ITEM[l.id]; if (!it) return 0;
    if (l.kind === 'simple') {
      const sel = l.cfg.sel || {}, si = sel.size || 0; let p = 0;
      it.groups.forEach(g => { const v = sel[g.k]; if (g.one) p += choiceP(g.ch[v || 0], si); else (v || []).forEach(i => { p += choiceP(g.ch[i], si); }); });
      return r2(p);
    }
    const c = l.cfg, sz = c.size, house = it.kind === 'pizza';
    let p = house ? it.prices[sz] : byo.base[sz];
    const cr = crusts.find(x => x.k === c.crust); if (cr) p += cr.add;
    if (c.cheese === 'Extra') p += byo.xcheese[sz];
    const pre = new Set(house ? it.tops : []);
    for (const [k, v] of Object.entries(c.tops || {})) p += (pre.has(k) ? v.x - 1 : v.x) * byo.top[sz];
    return r2(p);
  }

  const SP = {
    items, tops, sizes, house, deals, codes, stores, cats, mcat, catering, byo, crusts, ITEM, DEAL, r2, choiceP, pizzaCfg, simpleCfg, unit,
    sauces: ['Homemade red', 'Alfredo', 'BBQ', 'Pesto', 'Mild Buffalo', 'Tikka masala'],
    cheeses: ['Regular', 'Light', 'Extra', 'None'],
    addons: ['cheesebread', 'wings', 'two-litre', 'cookie', 'breadsticks', 'greek'],
    // add-ons offered with each choice (dish id, deal id, or _group); the first one is what the chef suggests
    pairs: {
      _pizza: ['breadsticks', 'wings', 'two-litre'], _deal: ['dip', 'cookie', 'two-litre'],
      tikka: ['cheesebread', 'dip', 'tea'], buffalo: ['dip', 'cheesebread', 'tea'], fajita: ['cheesebread', 'dip', 'tea'], bbq: ['wings', 'breadsticks', 'two-litre'],
      veggie: ['greek', 'breadsticks', 'tea'], white: ['tossed', 'breadsticks', 'tea'], alfredo: ['tossed', 'breadsticks', 'tea'], pesto: ['greek', 'cheesebread', 'tea'],
      wings: ['dip', 'cheesebread', 'two-litre'], boneless: ['dip', 'breadsticks', 'two-litre'],
      cheesebread: ['dip', 'wings', 'two-litre'], breadsticks: ['dip', 'wings', 'two-litre'], dip: ['breadsticks', 'cheesebread', 'wings'],
      greek: ['breadsticks', 'tea', 'cookie'], tossed: ['breadsticks', 'tea', 'cookie'],
      _pasta: ['tossed', 'tiramisu', 'tea'], kids: ['cookie', 'fountain', 'breadsticks'],
      _calzone: ['dip', 'tossed', 'bottle'], _sub: ['bottle', 'cookie', 'tossed'],
      _dessert: ['tea', 'bottle', 'fountain'], cookie: ['two-litre', 'tiramisu', 'tea'],
      _drink: ['cookie', 'tiramisu', 'breadsticks'],
      family: ['wings', 'cookie', 'dip'], duo: ['breadsticks', 'two-litre', 'dip'], lunch: ['bottle', 'cookie', 'tossed'],
    },
    // a photo per wing flavour (keys of assets/img/app/<key>.webp), used in the sheet and the bag as soon as they exist
    flavImg: { wings: { 'Mild Buffalo': 'wings-mild', 'Hot Buffalo': 'wings-hot', 'Parmesan Garlic': 'wings-garlic', 'Lemon Pepper': 'wings-lemon', 'Mango Habanero': 'wings-mango' }, boneless: { 'Mild Buffalo': 'boneless-mild', 'Hot Buffalo': 'boneless-hot', 'Parmesan Garlic': 'boneless-garlic', 'Lemon Pepper': 'boneless-lemon', 'Mango Habanero': 'boneless-mango' } },
    // how the chefs name each add-on: "Add breadsticks? Great combo!"
    side: { breadsticks: 'breadsticks', cheesebread: 'cheese bread', wings: 'wings', boneless: 'boneless wings', dip: 'a dip cup', 'two-litre': 'a 2-litre soda', greek: 'a Greek salad', tossed: 'a tossed salad', cookie: 'the giant cookie', tiramisu: 'tiramisu', limoncello: 'limoncello cake', tea: 'sweet tea', bottle: 'a cold drink', fountain: 'a fountain drink' },
    rules: { tax: .10, fee: 3.99, freeOver: 40, deliveryExtra: 20, open: 11, close: 22, reward: 80, rewardOff: 5, rewardItem: '', deliveryMiles: 5 },
    // switches and wording that the owner can change in the CMS (the values here are the ones the site starts with)
    hiddenPages: [],
    set: { ordering: true, pausedText: '', noticeOn: false, notice: '', noticeLink: '', popDeal: true, popCatering: true, noteCatering: true, dotCatering: true, checkoutCombo: true, chefs: true, heroTitle: '', heroLine: '', heroPhoto: null, live: false },
    cater: { kicker: 'Birthdays, game days, office lunches', line: 'Feed 5 to 50+. 14” pizzas, wings by the 50, pans of pasta and salad.', popTitle: 'Party coming up?', note: 'Per 14” pizza. 24-hour notice preferred, pick up only.', photo: null },
  };

  // ---------- pictures: a built-in key (/assets/img/app/<key>.webp) or a photo the owner uploaded ("u:" + its address)
  const W = { '': 480, '-l': 1100, '-xl': 2000 };
  SP.pic = (k, size = '', dir = 'app') => typeof k === 'string' && k.startsWith('u:') ? `${k.slice(2)}?w=${W[size]}&fit=max&auto=format` : `/assets/img/${dir}/${k}${size}.webp`;

  // ---------- what day it is in Birmingham, for sold-out, deal dates and closed days
  const ct = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' });
  SP.today = (t = Date.now()) => ct.format(new Date(t));
  SP.wday = (t = Date.now()) => new Date(SP.today(t) + 'T12:00:00Z').getUTCDay();
  SP.soldOut = (x, store) => !!x && (x.out || []).some(o => o.day >= SP.today() && (o.store === 'all' || o.store === store));
  // opening hours of a store on a day, in hours (11, 22), or null when it is closed that day
  SP.hours = (store, t = Date.now()) => {
    const st = STORES[store] || null, d = { open: SP.rules.open, close: SP.rules.close }; if (!st) return d;
    if ((st.closed || []).includes(SP.today(t))) return null;
    const h = (st.hours || []).find(x => x.day === SP.wday(t)); if (!h) return d; if (h.closed) return null;
    const n = v => { const [a, b] = String(v).split(':'); return +a + (+b || 0) / 60; };
    const open = n(h.open), close = n(h.close); return { open, close: close <= open ? close + 24 : close };
  };
  let STORES = Object.fromEntries(stores.map(x => [x.id, x]));

  // ---------- the CMS content (makeSP(content)). Everything is read into new lists first and
  // only then swapped in, so a half-filled or broken answer can never leave the menu half changed.
  const fill = (a, list) => { a.length = 0; a.push(...list); };
  const same = (o, n) => { Object.keys(o).forEach(k => delete o[k]); Object.assign(o, n); };
  SP.apply = c => {
    const num = (v, d) => v != null && isFinite(v) ? +v : d, by = (a, b) => (a.order ?? 999) - (b.order ?? 999);
    const photo = (x, k) => x.photo && x.photo.url ? 'u:' + x.photo.url : k;
    const cs = [...c.categories].sort(by).map(x => ({ k: x.key, n: x.name, img: photo(x, x.image || 'cheese'), ...(x.line || x.key !== 'build' ? { d: x.line || '' } : {}), off: !!x.hidden }));
    const CAT = Object.fromEntries(cs.map(x => [x.k, x]));
    const LEG = { wings: 'wings', breads: 'wings', salads: 'wings', extras: 'wings', pastas: 'pasta', calzones: 'pasta', subs: 'pasta', desserts: 'sweets', beverages: 'sweets' };
    const its = [...c.dishes].sort(by).filter(d => CAT[d.section]).map(d => {
      const i = { id: d.key, cat: d.kind === 'simple' ? LEG[d.section] || 'wings' : d.key === 'byo' ? 'build' : 'pizza', mc: d.section, sec: d.group || CAT[d.section].n, kind: d.kind, n: d.name, d: d.description || '', img: photo(d, d.image || 'cheese'), off: !!d.hidden || CAT[d.section].off, out: d.soldOut || [] };
      if (d.photo && d.photo.opaque) i.flat = true; if (d.badge) i.tag = d.badge; if (d.small) i.small = true;
      if (d.kind === 'pizza') { i.tops = d.toppings || []; i.prices = d.prices.map(Number); if (d.sauce && d.sauce !== 'Homemade red') i.sauce = d.sauce; if (i.prices.length !== 4 || !i.prices.every(p => p > 0)) return null; }
      else if (d.kind === 'byo') i.preset = d.toppings || [];
      else {
        const sz = (d.sizes || []).filter(x => x.name); i.groups = [];
        if (sz.length) i.groups.push({ k: 'size', n: 'Size', one: true, ch: sz.map(x => ({ n: x.name, p: num(x.price, 0) })) });
        (d.choices || []).forEach((g, gi) => { const ch = (g.options || []).filter(o => o.name).map(o => ({ n: o.name, ...(o.prices && o.prices.length ? { p: o.prices.length === 1 ? +o.prices[0] : o.prices.map(Number) } : {}) })); if (ch.length) i.groups.push({ k: g.key || 'c' + gi, n: g.title, ...(g.pick === 'one' ? { one: true } : {}), ch }); });
        if (!i.groups.length || !i.groups[0].one || !i.groups[0].ch.some(x => choiceP(x, 0) > 0)) return null;
      }
      return i;
    }).filter(Boolean);
    const IT = Object.fromEntries(its.map(i => [i.id, i])); if (its.filter(i => !i.off).length < 5 || !IT.byo) throw new Error('menu too short');
    const tp = [...c.toppings].sort(by).map(t => ({ k: t.key, n: t.name, byo: t.inBuilder !== false, off: !!t.hidden, out: t.soldOut || [], ...(t.photo && t.photo.url ? { img: 'u:' + t.photo.url } : {}) }));
    const b = c.builder; if (b.sizes.length !== 4) throw new Error('sizes');
    const sz = b.sizes.map(x => ({ in: x.inches, n: x.name }));
    const cr = b.crusts.filter((x, n) => !n || !x.hidden).map(x => ({ k: x.key, n: x.name, add: num(x.add, 0), ...(x.only && x.only.length ? { only: x.only.map(Number) } : {}), ...(x.note ? { note: x.note } : {}) }));
    const day = SP.today(), wd = SP.wday();
    const large = l => !l.free && (l.kind === 'pizza' || l.kind === 'byo') && l.cfg.size === 2, cd = {};
    const ds = [...c.deals].sort(by).map(d => {
      const live = !d.hidden && (!d.starts || d.starts <= day) && (!d.ends || d.ends >= day) && (d.kind === 'dine' || !(d.days || []).length || d.days.map(Number).includes(wd));
      const x = { id: d.key, ad: d.photo && d.photo.url ? 'u:' + d.photo.url : d.ad || null, img: d.image || (d.kind === 'code' ? (IT[d.dish] || {}).img || null : 'pepperoni'), title: d.title, tag: d.tag || '', line: d.line || '', off: !live };
      if (d.price != null && d.kind !== 'code') x.price = +d.price; if (d.was) x.was = +d.was;
      if (d.kind === 'bundle') { x.parts = (d.parts || []).map(p => ({ n: p.name, kind: p.kind })); if (!(x.price > 0)) x.off = true; }
      if (d.kind === 'dine') { x.dine = true; x.days = (d.days || []).map(Number); }
      if (d.kind === 'code') {
        x.code = String(d.code || '').toUpperCase(); if (!x.code) x.off = true;
        const si = d.dishSize ? d.dishSize - 1 : null, di = d.dish === '_large' ? 'cheese' : d.dish;
        if (d.rule === 'bogo') x.adds = [di, 2, ...(si != null ? [{ size: si }] : [])]; else if (d.rule === 'free') x.adds = [di, 1];
        if (x.adds && !IT[di]) x.off = true;
        if (x.code && !x.off) cd[x.code] = d.rule === 'bogo' ? { n: d.codeName || d.title, kind: 'bogo', off: num(d.percent, 50) / 100, need: d.needs || 'a second one', test: d.dish === '_large' ? large : l => !l.free && l.id === d.dish && (si == null || (l.cfg.sel && l.cfg.sel.size === si)) }
          : d.rule === 'free' ? { n: d.codeName || d.title, kind: 'free', item: d.dish }
            : d.rule === 'delivery' ? { n: d.codeName || d.title, kind: 'delivery', over: num(d.minimum, num(c.settings.freeDeliveryOver, 40)) }
              : { n: d.codeName || d.title, kind: d.rule, amount: num(d.percent, 0), over: num(d.minimum, 0) };
      }
      return x;
    });
    const st = [...c.stores].sort(by).map(x => ({ id: x.key, n: x.name, a: x.address, c: x.city, ph: x.phone, lat: +x.lat, lon: +x.lon, prep: num(x.minutes, 18), off: !!x.hidden, hours: x.hours || [], closed: (x.closedDates || []).map(y => y.date || y), paused: !!x.paused, pausedText: x.pausedText || '', delivery: x.delivery !== false, cardOnly: !!x.cardOnly, payMax: num(x.payAtPickupMax, 0), busy: !!x.busy, busyMin: num(x.busyMinutes, 0) }));
    if (!st.some(x => !x.off)) throw new Error('no stores');
    const s = c.settings, k = c.catering, pr = {}, sd = {}, fi = {};
    c.dishes.forEach(d => { if (d.pairs && d.pairs.length) pr[d.key] = d.pairs.filter(p => IT[p]); if (d.sayAs) sd[d.key] = d.sayAs; const fl = (d.choices || []).find(g => g.key === 'flav'); if (fl && fl.options.some(o => o.image)) fi[d.key] = Object.fromEntries(fl.options.filter(o => o.image).map(o => [o.name, o.image])); });
    const dp = Object.fromEntries(Object.entries(SP.pairs).filter(([q]) => q[0] === '_' || !IT[q]));
    // everything read: swap it in
    fill(items, its.filter(i => !i.off)); same(ITEM, IT); fill(cats, cs.filter(x => !x.off && (x.k === 'build' || its.some(i => i.mc === x.k && !i.off)))); SP.CATS = CAT;
    fill(tops, tp.filter(t => !t.off)); same(SP.TOP, Object.fromEntries(tp.map(t => [t.k, t]))); fill(sizes, sz); fill(crusts, cr);
    byo.base = b.sizes.map(x => +x.price); byo.top = b.sizes.map(x => +x.topping); byo.xcheese = b.sizes.map(x => +x.extraCheese); fill(SP.sauces, b.sauces.filter(x => !x.hidden).map(x => x.name));
    fill(deals, ds.filter(d => !d.off)); same(DEAL, Object.fromEntries(ds.map(d => [d.id, d]))); same(codes, cd);
    fill(stores, st.filter(x => !x.off)); same(SP.STORE, Object.fromEntries(st.map(x => [x.id, x]))); STORES = SP.STORE;
    same(SP.pairs, { ...dp, ...pr }); same(SP.side, sd); same(SP.flavImg, fi);
    fill(catering, k.tiers.map(x => ({ n: x.name, r: x.people + ' people', p: '$' + (+x.price).toFixed(2) }))); Object.assign(SP.cater, { kicker: k.kicker || '', line: k.line || '', popTitle: k.popTitle || 'Catering', note: k.note || '', photo: k.photo && k.photo.url || null });
    Object.assign(SP.rules, { tax: num(s.taxPercent, 10) / 100, fee: num(s.deliveryFee, 3.99), freeOver: num(s.freeDeliveryOver, 40), deliveryExtra: num(s.deliveryExtraMinutes, 20), deliveryMiles: num(s.deliveryMiles, 5), reward: num(s.rewardPoints, 80), rewardOff: num(s.rewardOff, 0), rewardItem: IT[s.rewardDish] ? s.rewardDish : '' }); if (!(SP.rules.rewardOff > 0) && !SP.rules.rewardItem) SP.rules.rewardOff = 5;
    ['ordering', 'popDeal', 'popCatering', 'noteCatering', 'dotCatering', 'checkoutCombo', 'chefs'].forEach(q => { SP.set[q] = s[q] !== false; });
    ['pausedText', 'notice', 'noticeLink', 'heroTitle', 'heroLine'].forEach(q => { SP.set[q] = s[q] || ''; }); SP.set.noticeOn = !!s.noticeOn; SP.set.live = s.live === true; SP.set.heroPhoto = s.heroPhoto && s.heroPhoto.url || null;
    SP.hiddenPages = Object.entries(c.pages || {}).filter(([, p]) => p && p.hidden).map(([q]) => q); SP.version = c.version || '';
  };
  SP.TOP = Object.fromEntries(tops.map(x => [x.k, x])); SP.STORE = STORES;
  if (cms) try { SP.apply(cms); } catch (e) { console.warn('menu: using the built-in copy', e && e.message); }
  return SP;
}
