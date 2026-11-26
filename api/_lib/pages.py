"""Every inner page, drawn from the CMS content (use(content) first, then render(slug)).
The same code makes the static copies (tools/build_pages.py) and answers live requests (api/page.py)."""
import os, re, html, json

V = '42'                                   # bump to make browsers fetch fresh css/js
ORDER = 'index.html'
CATER_ORDER = ''
NAV_ALL = [('index.html#menu', 'Menu'), ('index.html#deals', 'Deals'), ('catering', 'Catering'), ('our-story', 'Our story'), ('franchise', 'Franchise')]
NAV, MORE, HIDDEN = [], [], set()
MORE_ALL = [('index.html#build', 'Build Your Own'), ('locations', 'Locations'), ('gift-cards', 'Gift cards'), ('menu', 'Full menu'), ('offers', 'Spin for a deal'), ('inside', 'Inside the kitchen'), ('contact-us', 'Contact us'), ('join-team', 'Join team'), ('loyalty', 'Loyalty')]
LOCS = []
e = html.escape
SITE = 'https://sanpeggios-pizza.vercel.app'


def meta(slug, title, desc):
    url = SITE + ('/' if slug == 'index' else f'/{slug}.html')
    return f'''<!-- @meta -->
<link rel="icon" type="image/png" href="assets/img/favicon.png">
<link rel="apple-touch-icon" href="assets/img/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Sanpeggio’s Pizza">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/assets/img/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The Sanpeggio’s Pizza logo next to a pepperoni pizza on red">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{e(title)}">
<meta name="twitter:description" content="{e(desc)}">
<meta name="twitter:image" content="{SITE}/assets/img/og.jpg">
<!-- /@meta -->'''


# ------------------------------------------------------------------ shared pieces
def header(active):
    def a(slug, label):
        cur = ' aria-current="page"' if slug == active else ''
        return f'<a href="{href(slug)}"{cur}>{label}</a>'
    links = ''.join(a(s, l) for s, l in NAV)
    more = ''.join(f'<a href="{href(s)}"{" aria-current=page" if s == active else ""}>{l}</a>' for s, l in MORE)
    return f'''<!-- @header -->
<header class="bar" id="bar">
  <a class="brand" href="index.html" aria-label="Sanpeggio's Pizza, home"><img src="assets/img/logo.png" alt="Sanpeggio's Pizza" width="1610" height="993"></a>
  <nav class="links" aria-label="Main">{links}</nav>
  <div class="bar-cta">
    <a class="pill pill-cream" href="{ORDER}" rel="noopener">Order now</a>
    <button class="pill pill-line menu-btn" type="button" aria-expanded="false" aria-controls="sheet"><span>Menu</span><i></i></button>
  </div>
</header>
<div class="sheet" id="sheet" hidden>
  <nav aria-label="Mobile">{links}<a href="{ORDER}" rel="noopener">Order now</a></nav>
  <p class="sheet-more">{more}</p>
</div>
<!-- /@header -->'''


def href(slug):
    return slug if '.html' in slug else f'{slug}.html'


def closing():
    big = ''.join(f'<a href="{href(s)}">{l}</a>' for s, l in NAV)
    more = ''.join(f'<li><a href="{href(s)}">{l}</a></li>' for s, l in MORE)
    return f'''  <!-- @closing -->
  <section class="order" id="order">
    <div class="wrap order-in">
      <h2 class="rv">Happiness is <em>handmade.</em></h2>
      <p class="rv">Delivery, takeout and catering, made to order.</p>
      <p class="pills rv"><a class="pill pill-red" href="{ORDER}" rel="noopener">Order now <b></b></a><a class="pill pill-ink" href="https://www.instagram.com/sanpeggiospizza" rel="noopener">@sanpeggiospizza</a></p>
      <p class="toy-hint rv">Psst, the toppings below are yours to toss around</p>
    </div>
    <footer class="foot wrap">
      <a class="foot-logo" href="index.html" aria-label="Home"><img src="assets/img/logo.png" alt="" width="1610" height="993" loading="lazy"></a>
      <nav aria-label="Footer">{big}</nav>
      <ul class="foot-more">{more}<li><a href="https://www.instagram.com/sanpeggiospizza" rel="noopener">@sanpeggiospizza</a></li></ul>
      <p>© 2026 by Sanpeggio's Pizza. Concept redesign for review; photography from sanpeggiopizza.com.</p>
    </footer>
  </section>
  <!-- /@closing -->'''


def page(slug, title, desc, body, extra=(), body_cls=''):
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="#E30613">
{meta(slug, title, desc)}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="css/site.css?v={V}">
<link rel="stylesheet" href="css/pages.css?v={V}">
<link rel="stylesheet" href="css/appbar.css?v={V}">
<link rel="stylesheet" href="css/crew.css?v={V}">
{"".join(f'<link rel="stylesheet" href="css/{x}.css?v={V}">' + chr(10) for x in extra)}<script src="js/fade.js?v={V}"></script>
</head>
<body class="page logo-landed page-{slug}{(" " + body_cls) if body_cls else ""}">

{header(slug)}

<main>
{body}
{closing()}
</main>

<script src="api/content?js=1"></script>
<script src="js/app-data.js?v={V}"></script>
<script src="js/pages.js?v={V}"></script>
<script src="js/play.js?v={V}"></script>
<script src="js/teaser.js?v={V}"></script>
{"".join(f'<script src="js/{x}.js?v={V}"></script>' + chr(10) for x in extra)}<script src="js/appbar.js?v={V}"></script>
<script src="js/crew.js?v={V}"></script>
</body>
</html>
'''


BADGE = '''<a class="badge-spin" href="#{target}" aria-label="{label}"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><path id="bp-{target}" d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0"/></defs><circle cx="100" cy="100" r="98" /><text><textPath href="#bp-{target}">{text}</textPath></text></svg><b>↓</b></a>'''


def phero(rows, kicker, h1, lede, pills, imgs, badge, short=False, extra=''):
    row = (e(rows) + '  ') * 8
    cards = ''.join(f'<div class="phero-float f{i + 1}"><figure class="phero-card"><img src="{src}" alt="{e(alt)}" {"fetchpriority=high" if i == 0 else "loading=lazy"} decoding="async"></figure></div>' for i, (src, alt) in enumerate(imgs))
    tops = ''.join(f'<img class="phero-top t{i}" src="assets/img/toppings/{t}.webp" alt="" aria-hidden="true">' for i, t in enumerate(['pepperoni-1', 'basil-2', 'mushroom-1', 'olive-2', 'tomato-1', 'pepper-2']))
    b = BADGE.format(target=badge[0], label=e(badge[1]), text=e(badge[2]))
    return f'''  <section class="phero{' phero--short' if short else ''}" id="top">
    <div class="phero-rows" aria-hidden="true"><div class="row fill">{row}</div><div class="row line">{row}</div><div class="row fill">{row}</div><div class="row line">{row}</div></div>
    <div class="wrap phero-in">
      <div class="phero-copy">
        <p class="kicker">{kicker}</p>
        <h1>{h1}</h1>
        <p class="lede">{lede}</p>
        <p class="pills">{pills}</p>
      </div>
      <div class="phero-art">{cards}{tops}{b}</div>
    </div>{extra}
  </section>'''


def head(kicker, h2, note=''):
    return f'<header class="sec-head rv"><p class="kicker">{kicker}</p><h2>{h2}</h2>{f"<p class=sec-note>{note}</p>" if note else ""}</header>'


def field(label, name, kind='text', req=False, opts=None, full=False, ph=''):
    r = ' required' if req else ''
    star = '<i>*</i>' if req else ''
    cls = ' class="full"' if full else ''
    if kind == 'textarea':
        ctl = f'<textarea name="{name}" rows="4"{r} placeholder="{e(ph)}"></textarea>'
    elif kind == 'select':
        ctl = f'<select name="{name}"{r}><option value="">{e(ph or "Choose")}</option>' + ''.join(f'<option>{e(o)}</option>' for o in opts) + '</select>'
    elif kind == 'chips':
        ctl = '<span class="fchips">' + ''.join(f'<label><input type="radio" name="{name}" value="{e(o)}"{r if i == 0 else ""}><span>{e(o)}</span></label>' for i, o in enumerate(opts)) + '</span>'
    elif kind == 'file':
        ctl = f'<span class="ffile"><input type="file" name="{name}" accept=".pdf,.doc,.docx"><span>Upload file</span></span>'
    else:
        ctl = f'<input type="{kind}" name="{name}"{r} placeholder="{e(ph)}"{" autocomplete=" + {"email": "email", "tel": "tel"}.get(kind, "name") if kind in ("email", "tel") or name == "name" else ""}>'
    return f'<label{cls}><span class="flabel">{e(label)}{star}</span>{ctl}</label>'


def form(fid, title, sub, fields, dest, button='Submit'):
    return f'''<form class="sform rv" id="{fid}" data-dest="{e(dest)}" novalidate>
        <h2>{title}</h2>{f"<p class=fsub>{sub}</p>" if sub else ""}
        <div class="fgrid">{''.join(fields)}</div>
        <button class="pill pill-red" type="submit">{button} <b></b></button>
        <p class="ferr" role="alert" hidden></p><input class="hp" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="fdone" hidden><strong>Thanks<span class="fname"></span>!</strong><p>We got your message and will get back to you soon.</p><button type="button" class="pill pill-cream freset">Send another</button></div>
      </form>'''


LOC_NAMES = []
money = lambda v: f'${v:,.2f}'


# ------------------------------------------------------------------ OUR STORY
def our_story():
    team = [('team-1', 'Amareshwari K', 'Chief Executive Officer'), ('team-2', 'Sravan Kumar', 'Chief Data Officer / Chief Technology Officer'),
            ('team-3', 'Angela Ortino', 'Training / Quality Control Director'), ('team-4', 'Tushar Kalawatia', 'Branding Director')]
    chapters = [
        ('Honest Craft', 'From the first day, we kept one promise: every pie would be made by hand. Dough is hand-tossed every morning. Sauce is simmered from recipes tested at the stove. Toppings are chosen for flavour and integrity. We never trade speed for care. That is how a simple pie becomes a memory.', 'assets/img/pages/story-branding.webp', 'A Sanpeggio’s team member holding up a slice with a long cheese pull', 'red'),
        ('The Neighborhood', 'Sanpeggio’s is not a faceless chain. We are your neighbors. We are the people who deliver your dinner, who remember your order, and who are proud to serve the community that raised us. Across seven locations, we focus on serving our neighborhoods well.', 'assets/img/pages/facade-banner.webp', 'A Sanpeggio’s Pizza restaurant building', 'green'),
        ('The promise', 'We make what matters: food that feels familiar yet special, made fresh daily, served with warmth, and always dependable. Happiness is handmade. That is the promise we bake into every pizza.', 'assets/img/toss-shirt.webp', 'A pizza maker in a Happiness is Handmade shirt tossing dough', 'cream'),
        ('Founders note', 'Pat, Mike, and Tim built this place from hunger and heart. Today, their belief guides us: make honest food, treat people well, and never stop caring about how a meal is made.', 'assets/img/pages/story-bg.webp', 'A newspaper clipping showing the founders Pat Sanford, Tim Pegg and Mike Sanford', 'ink'),
    ]
    stack = ''.join(f'''<article class="chap chap-{tone}" style="--i:{i}">
          <div class="chap-copy"><b>0{i + 1}</b><h2>{t}</h2><p>{p}</p></div>
          <figure class="chap-img"><img src="{src}" alt="{e(alt)}" loading="lazy"></figure>
        </article>''' for i, (t, p, src, alt, tone) in enumerate(chapters))
    cards = ''.join(f'''<li class="tcard rv" data-tilt><figure><img src="assets/img/pages/{img}.webp?v={V}" alt="{e(n)}" loading="lazy"></figure><div><h3 data-jump>{n}</h3><p>{t}</p></div></li>''' for img, n, t in team)
    intro = 'The story of Sanpeggio’s begins with a craving for something real. In 2000, brothers Pat and Mike Sanford and their friend Tim Pegg could not find the homestyle pizzas they missed. So they made it themselves. What started as one small pizzeria in Chelsea, Alabama, grew from a kitchen table idea into a neighborhood tradition.'
    body = phero('Our story', 'Our story · Chelsea, Alabama',
                 'Born in Chelsea. <em>Baked for neighbors.</em>',
                 'What started as one small pizzeria in Chelsea, Alabama, grew from a kitchen table idea into a neighborhood tradition.',
                 '<a class="pill pill-cream" href="#begin">Read the story <b></b></a><a class="pill pill-line" href="#team">Meet the team</a>',
                 [('assets/img/pages/story-chelsea.webp', 'An illustrated map of Chelsea, Alabama with the first Sanpeggio’s building'), ('assets/img/pages/story-bg.webp', 'A newspaper clipping about Sanpeggio’s adding a fourth site')],
                 ('begin', 'Read the story', 'HAPPINESS IS HANDMADE • SINCE 2000 • CHELSEA, AL • '))
    body += f'''
  <section class="s-intro" id="begin">
    <div class="wrap">
      <p class="kicker rv">Where it began</p>
      <p class="scrub" data-scrub>{e(intro)}</p>
    </div>
  </section>

  <section class="s-nums">
    <div class="wrap nums">
      <div class="num rv" data-tilt><strong data-count="2000" data-plain>2000</strong><span>The first pizzeria opens in Chelsea, Alabama</span></div>
      <div class="num rv" data-tilt><strong data-count="3">3</strong><span>Pat, Mike and Tim, who could not find the pizza they missed</span></div>
      <div class="num rv" data-tilt><strong data-count="7">7</strong><span>Neighborhood locations today</span></div>
      <div class="num rv" data-tilt><strong data-count="25">25</strong><span>Years of hand-tossed dough</span></div>
    </div>
  </section>

  <section class="s-chapters">
    <div class="wrap">
      {head('What we stand for', 'Made by hand, <em>every single day.</em>')}
      <div class="stack">{stack}</div>
    </div>
  </section>

  <section class="s-team" id="team">
    <div class="wrap">
      {head('Our team', 'The people behind <em>every pie.</em>')}
      <ul class="team">{cards}</ul>
    </div>
  </section>'''
    return page('our-story', 'Our Story | Sanpeggio’s Pizza | Handmade is Happiness', 'In 2000, brothers Pat and Mike Sanford and their friend Tim Pegg opened one small pizzeria in Chelsea, Alabama. Today: seven neighborhood locations.', body)


# ------------------------------------------------------------------ MENU
SIZES = TOPS = CRUSTS = GOURMET = SPECIALTY = LISTS = []


# ------------------------------------------------------------------ BUILD YOUR OWN: one preview block (Home, Menu, Catering) + its own page
def teaser(tone='paper'):
    return f'''
  <section class="teaser tz-{tone}" id="build-teaser">
    <div class="wrap">
      <a class="tz" href="index.html#build" aria-label="Build your own pizza. Open the builder">
        <div class="tz-copy">
          <p class="kicker">Make it yours</p>
          <h2>Build <em>your own.</em></h2>
          <p>4 sizes, {len(CRUSTS)} crusts, {len(TOPS)} toppings. Watch every topping land, then order it.</p>
          <span class="pill pill-cream">Open the builder <b></b></span>
        </div>
        <div class="tz-pie" aria-hidden="true"><div class="tz-spin"><img src="assets/img/cheese-pie.webp?v={V}" alt="" loading="lazy" width="1100" height="1106"><div class="tz-layer"></div></div></div>
        <div class="tz-steps" aria-hidden="true">
          <span class="tz-step"><i>1</i>Size<b>14”</b></span>
          <span class="tz-step"><i>2</i>Crust<b>NY</b></span>
          <span class="tz-step tz-on"><i>3</i>Toppings<b class="tz-n">0</b></span>
          <strong class="tz-price" data-base="{SIZES[2][2]}" data-top="{SIZES[2][3]}">{money(SIZES[2][2])}</strong>
        </div>
      </a>
    </div>
  </section>'''


def builder_block():
    sizes = ''.join(f'<button type="button" class="size" data-i="{i}" aria-pressed="{"true" if i == 2 else "false"}"><b>{s}</b><span>{n}</span><em>{money(p)}</em></button>' for i, (s, n, p, *_) in enumerate(SIZES))
    tops = ''.join(f'<button type="button" class="chip" aria-pressed="false">{t}</button>' for t in TOPS)
    return f'''<div class="wrap mb-grid">
      <div class="mb-stage">
        <div class="mb-ring" id="mb-ring"><img src="assets/img/cheese-pie.webp" alt="A cheese pizza that grows with the size you pick" id="mb-pie"><span class="mb-in" id="mb-in">14”</span></div>
        <div class="mb-layer" id="mb-layer" aria-hidden="true"></div>
      </div>
      <div class="mb-copy">
        <p class="mb-step">1 · Choose your size</p>
        <div class="sizes" id="sizes">{sizes}</div>
        <p class="mb-step">2 · Choose your crust</p>
        <div class="crusts" id="crusts">
          {''.join(f'<button type="button" class="chip" data-crust="{i}" data-k="{k}" aria-pressed="{"true" if not i else "false"}">{e(n)}{f" <small>{e(x)}</small>" if x else ""}</button>' for i, (k, n, x) in enumerate(CRUSTS))}
        </div>
        <p class="mb-step">3 · Choose your toppings <small id="tp-each">{money(SIZES[2][3])} each on a {SIZES[2][1]}</small></p>
        <div class="chips mb-tops" id="mb-tops">{tops}</div>
        <div class="mb-total"><span>Your pizza</span><strong id="mb-total">{money(SIZES[2][2])}</strong><a class="pill pill-red" href="{ORDER}" rel="noopener">Order it <b></b></a></div>
        <p class="mnote mnote-auto">Prices before tax. Topping prices: {", ".join(f"{n} {money(t)}" for _, n, _, t, _ in SIZES)}.</p>
      </div>
    </div>'''


def build_page():
    body = f'''
  <section class="m-build bd" id="top">
    <div class="wrap bd-head">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="menu.html">Menu</a><span aria-hidden="true">/</span><span aria-current="page">Build Your Own</span></nav>
      <h1>Build <em>your own.</em></h1>
      <p class="lede">Hand-tossed New York-style crust, homemade sauce and melty cheese. Pick a size and a crust, then pile it on.</p>
    </div>
    {builder_block()}
  </section>

  <section class="bd-more">
    <div class="wrap">
      {head('Not sure yet?', 'Or pick a <em>favourite.</em>')}
      <div class="bd-links">
        <a class="bd-link rv" href="menu.html#m-pies"><img src="assets/img/favs/supreme.webp?v=9" alt="" loading="lazy"><span><b>Specialty &amp; gourmet</b>{len(SPECIALTY) + len(GOURMET)} house pizzas, one price per size</span><i class="pill pill-red">Menu <b></b></i></a>
        <a class="bd-link rv" href="catering.html"><img src="assets/img/menu/wings.webp" alt="" loading="lazy"><span><b>Catering</b>Feeding a crowd? Party pizzas from {money(min(t[6] for t in C_TIERS))}</span><i class="pill pill-red">Catering <b></b></i></a>
        <a class="bd-link rv" href="offers.html"><img src="assets/img/pizza-m.webp" alt="" loading="lazy"><span><b>This week’s deals</b>Spin the pizza for 50% off and more</span><i class="pill pill-red">Offers <b></b></i></a>
      </div>
    </div>
  </section>'''
    return page('build', 'Build Your Own Pizza | Sanpeggio’s Pizza', 'Build your own Sanpeggio’s pizza: 4 sizes, 3 crusts and 18 toppings on hand-tossed New York-style dough.', body, body_cls='page-solid')


# ------------------------------------------------------------------ MENU: category wheel, rolling pizza lineup, category scenes, my picks
WHEEL = []
PIE_IMG = {'Fajita Fiesta': 'menu/fajita', 'BBQ Chicken': 'menu/bbq', 'Buffalo Chicken': 'menu/buffalo', 'White': 'menu/white',
           'Spinach & Bacon Alfredo': 'menu/alfredo', 'Pesto': 'menu/pesto', 'Super-Duper Supreme': 'menu/superduper'}
SCENE = {'pastas': ('menu/pasta', 'cream', 'A bowl of spaghetti with meatballs and garlic bread'), 'calzones': ('menu/calzone', 'red', 'A golden calzone cut open, with marinara dip'),
         'salads': ('menu/salad', 'green', 'A Greek salad with feta, olives and pepperoncini'), 'subs': ('menu/sub', 'paper', 'An Italian sub cut in half'),
         'wings': ('menu/wings', 'red', 'Buffalo wings with celery and ranch'), 'breads': ('menu/breads', 'cream', 'Cheese bread strips with marinara'),
         'desserts': ('menu/desserts', 'green', 'A giant chocolate chip cookie'), 'drinks': ('menu/drinks', 'red', 'An ice-cold fountain drink')}
BANDS = {}


def price_variants(p):
    """'S $6.49 · L $8.49' -> [('Small', '$6.49', 6.49), ('Large', '$8.49', 8.49)]; 'from $7.99' -> [('', 'from $7.99', 7.99)]"""
    parts = re.findall(r'(?:(S|L)\s)?\$(\d+\.\d\d)', p)
    if len(parts) > 1 and all(s for s, _ in parts):
        return [({'S': 'Small', 'L': 'Large'}[s], f'${v}', float(v)) for s, v in parts]
    v = parts[0][1]
    return [('', p, float(v))]


def pick_btn(name, sub, price, img, label=None):
    data = json.dumps({'n': name + (f' · {sub}' if sub else ''), 'p': price, 'i': img}, ensure_ascii=False)
    return f'<button type="button" class="dc-add" data-pick=\'{e(data)}\' aria-label="Add {e(label or name)}{(" " + sub) if sub else ""} to my picks"><span aria-hidden="true">+</span></button>'


def menu():
    ring = WHEEL
    wl = ''.join(f'<li><button type="button" data-i="{i}">{e(w[1])}</button></li>' for i, w in enumerate(ring))
    data = {'wheel': [{'ring': r, 'kick': k, 'title': t, 'desc': d, 'price': p, 'img': im, 'href': h, 'cta': c} for r, k, t, d, p, im, h, c in ring]}
    pies = []
    for grp, items in (('Specialty', SPECIALTY), ('Gourmet', GOURMET)):
        for n, d, x, img in items:
            src = img
            pies.append({'n': n, 'd': d, 'x': float(x.replace('+$', '')) if x else 0, 'g': grp, 'img': src})
    data['pies'] = pies
    data['sizes'] = [[SIZES[i][0], SIZES[i][1], HOUSE[i]] for i in range(4)] + CAULI
    track = ''.join(f'<button type="button" class="mpz-pie" data-i="{i}" tabindex="-1" aria-label="{e(p["n"])}"><img src="{p["img"]}" alt="" loading="{"eager" if i < 3 else "lazy"}" draggable="false"></button>' for i, p in enumerate(pies))
    sr_list = ''.join(f'<li>{e(p["n"])}{" (+$" + format(p["x"], "g") + ")" if p["x"] else ""}: {e(p["d"])}</li>' for p in pies)
    sizes = ''.join(f'<button type="button" class="mpz-size" data-s="{i}" aria-pressed="{"true" if i == 2 else "false"}"><b>{s}</b><span>{n}</span><em></em></button>' for i, (s, n, _) in enumerate(data['sizes']))

    scenes = ''
    num = 4
    for k, t, d, items, note in LISTS:
        if k == 'extras': continue
        img, tone, alt = SCENE_OF(k, t, num)
        cards = ''
        for n_i, (name, price) in enumerate(items):
            for sub, shown, val in price_variants(price):
                cards += f'<li class="dcard" style="--k:{len(cards.split("<li")) - 1}"><span class="dc-name">{e(name)}{f"<small>{sub}</small>" if sub else ""}</span><b class="dc-price">{e(shown)}</b>{pick_btn(name, sub, val, img)}</li>'
        extra = ''
        if k == 'breads':
            ex = next((x for x in LISTS if x[0] == 'extras'), None)
            extra = '' if not ex else '<div class="msc-extras"><p class="kicker">Extras · 2 oz each</p><div class="xchips">' + ''.join(f'<span class="xchip">{e(n)} <b>{p}</b>{pick_btn(n, "", float(p[1:]), img)}</span>' for n, p in ex[3]) + '</div></div>'
        band = f'<div class="msc-band" aria-hidden="true"><div class="msc-band-in">{(e(BANDS[k]) + " ") * 6}</div></div>' if k in BANDS else ''
        scenes += f'''
  <section class="msc msc-{tone}{" msc-flip" if num % 2 else ""}" id="m-{k}" data-scene>
    <div class="wrap msc-grid">
      <div class="msc-copy">
        <p class="kicker">{num:02d} / {TOTAL} · {e(t)}</p>
        <h2>{e(t)}</h2>
        <p class="msc-desc">{e(d)}</p>
        <ul class="dcards" data-nofade>{cards}</ul>{extra}
        {f'<p class="mnote">{e(note)}</p>' if note else ''}
      </div>
      <div class="msc-art"><button type="button" class="msc-dish" aria-label="Spin the {e(t.lower())} photo"><img src="{img}" alt="{e(alt)}" loading="lazy" draggable="false"></button><span class="msc-tip" aria-hidden="true">Drag to spin</span></div>
    </div>{band}
  </section>'''
        num += 1

    tabs = [('build-teaser', 'Build Your Own'), ('m-pies', FAV)] + [(f'm-{k}', t) for k, t, *_ in LISTS if k != 'extras']
    tabbar = ''.join(f'<a href="#{k}">{t}</a>' for k, t in tabs)
    body = f'''
  <section class="mw" id="top" aria-label="Menu categories">
    <div class="mw-rows" aria-hidden="true"><div>{"Menu " * 14}</div><div class="o">{"Menu " * 14}</div><div>{"Menu " * 14}</div><div class="o">{"Menu " * 14}</div></div>
    <div class="wrap mw-grid">
      <div class="mw-copy" aria-live="polite">
        <p class="kicker mw-kick"><span>Homestyle pizza since 2000</span></p>
        <h1 class="mw-title">Our <em>menu.</em></h1>
        <p class="mw-desc">Hand-tossed, authentic New York-style crust, homemade tomato sauce, high-quality meats, a medley of melty cheeses and locally sourced veggies.</p>
        <p class="mw-price"></p>
        <p class="pills mw-pills"><button type="button" class="pill pill-cream mw-spin">Spin the wheel <span aria-hidden="true">↻</span></button><a class="pill pill-line mw-go" href="#m-pies">See every pizza <b></b></a></p>
      </div>
      <div class="mw-wheel-wrap">
        <div class="mw-wheel" id="mw-wheel" tabindex="0" role="group" aria-roledescription="wheel" aria-label="Menu wheel. Use the left and right arrow keys to turn it.">
          <svg class="mw-ring" viewBox="0 0 600 600" aria-hidden="true"><defs><path id="mw-path" d="M300,562 a262,262 0 1,1 0.01,0"/></defs>
            <circle cx="300" cy="300" r="296" class="mw-disc"/><circle cx="300" cy="300" r="226" class="mw-dash"/>
            <g class="mw-labels">{''.join(f'<text class="mw-l" data-i="{i}"><textPath href="#mw-path" startOffset="{((i / len(ring) + .5) % 1) * 100:.3f}%" text-anchor="middle">{e(w[0].upper())}</textPath></text>' for i, w in enumerate(ring))}</g>
          </svg>
          <span class="mw-pointer" aria-hidden="true"></span>
          <div class="mw-dish"><img class="mw-img" src="assets/img/pizza.webp" alt="A pepperoni pizza" width="1300" height="1301" fetchpriority="high"></div>
        </div>
        <div class="mw-arrows"><button type="button" class="mw-prev" aria-label="Previous category"><span aria-hidden="true">‹</span></button><span class="mw-count" aria-hidden="true">Spin me</span><button type="button" class="mw-next" aria-label="Next category"><span aria-hidden="true">›</span></button></div>
      </div>
      <ol class="mw-list" aria-label="Categories">{wl}</ol>
    </div>
  </section>

  <nav class="mtabs" aria-label="Menu sections"><div class="mtabs-in">{tabbar}</div></nav>
{teaser('paper')}

  <section class="mpz" id="m-pies">
    <div class="wrap mpz-head">
      <p class="kicker mpz-kick">02 / {TOTAL} · {e(FAV)}</p>
      <h2 class="mpz-name">{e(pies[0]["n"])}</h2>
      <div class="mpz-groups" role="group" aria-label="Jump to"><button type="button" class="chip" data-go="0">Specialty Pizzas · {len(SPECIALTY)}</button><button type="button" class="chip" data-go="{len(SPECIALTY)}">Gourmet Pizzas · {len(GOURMET)}</button></div>
    </div>
    <div class="mpz-track" tabindex="0" aria-roledescription="carousel" aria-label="Specialty and gourmet pizzas. Use the arrow keys to roll them.">
      <div class="mpz-rail">{track}</div>
      <button type="button" class="mpz-arrow mpz-prev" aria-label="Previous pizza"><span aria-hidden="true">‹</span></button>
      <button type="button" class="mpz-arrow mpz-next" aria-label="Next pizza"><span aria-hidden="true">›</span></button>
    </div>
    <div class="wrap mpz-info">
      <p class="mpz-desc" aria-live="polite"></p>
      <div class="mpz-tops" aria-hidden="true"></div>
      <div class="mpz-sizes" role="group" aria-label="Size and price">{sizes}</div>
      <p class="mpz-cta"><button type="button" class="pill pill-ink mpz-watch">Watch it build <span aria-hidden="true">▶</span></button><button type="button" class="pill pill-red mpz-add">Add to my picks <span aria-hidden="true">+</span></button></p>
      <p class="mnote mnote-auto">One price, any pie. Extra cheese: {" · ".join(f"{n} {money(x)}" for _, n, _, _, x in SIZES)}. {" ".join(f"{e(n)} crust {e(x)}." for k, n, x in CRUSTS if k == "thin" and x)}</p>
      <ul class="sr">{sr_list}</ul>
    </div>
  </section>
{scenes}

  <dialog class="wib" id="wib" aria-labelledby="wib-title">
    <button type="button" class="wib-x" aria-label="Close"><span aria-hidden="true">×</span></button>
    <div class="wib-grid">
      <div class="wib-copy"><p class="kicker wib-kick"></p><h2 id="wib-title">Watch it <em>build.</em></h2><ol class="wib-steps"></ol></div>
      <div class="wib-stage"><img class="wib-base" src="assets/img/cheese-pie.webp" alt=""><canvas class="wib-canvas" width="900" height="900"></canvas><div class="wib-drop"></div></div>
      <div class="wib-side"><p class="wib-price"></p><p class="wib-size"></p><p class="pills"><button type="button" class="pill pill-red wib-add">Add to my picks <span aria-hidden="true">+</span></button><button type="button" class="pill pill-line wib-replay">Replay <span aria-hidden="true">↻</span></button></p></div>
    </div>
  </dialog>

  <aside class="picks" id="picks" aria-label="My picks" hidden>
    <div class="pk-list" id="pk-list" hidden><div class="pk-list-head"><b>My picks</b><button type="button" class="pk-clear">Clear all</button></div><ul></ul><p class="mnote">This is a design preview: your picks stay in this browser. Order online to check out.</p></div>
    <div class="pk-bar">
      <button type="button" class="pk-open" aria-expanded="false" aria-controls="pk-list"><span class="pk-thumbs" aria-hidden="true"></span><span class="pk-count">0 items</span></button>
      <strong class="pk-total">$0.00</strong>
      <a class="pill pill-red" href="{ORDER}" rel="noopener">Order online <b></b></a>
    </div>
  </aside>
  <script type="application/json" id="menu-data">{json.dumps(data, ensure_ascii=False)}</script>'''
    return page('menu', 'MENU | Sanpeggio’s Pizza | Pizza, Wings, Pasta & More', 'Homestyle pizza, neighborhood favorites, pastas, calzones, salads, subs, wings, breads and desserts.', body, extra=('menu',))


# ------------------------------------------------------------------ CATERING: scroll drives the rider; the box opens; the details come out of it
C_TIERS, C_BLOCKS, C_ADDS, C_NOTE = [], [], [], ''


def catering():
    rows = ('Catering ' * 6)
    signs = ''.join(f'<div class="sign s{i}"><div class="sign-card"><b>{t}</b><span>{r} people</span><strong>{p}</strong></div><i></i></div>' for i, (k, t, r, n, p, img, v) in enumerate(C_TIERS))
    packs = ''.join(f'<button type="button" class="pack p{i}" data-tab="pizzas"><img src="{img}" alt="" loading="lazy"><b>{t}</b><span>{r} people</span><strong>{p}</strong><em>per 14” pizza</em></button>' for i, (k, t, r, n, p, img, v) in enumerate(C_TIERS))
    tier_html = ''.join(f'''<button type="button" class="tier" data-n="{n}" aria-pressed="{"true" if i == 0 else "false"}"><span class="tier-name">{t}</span><span class="tier-range">{r} people</span><strong>{p}</strong><span class="tier-each">per 14” pizza</span><span class="tier-pies" aria-hidden="true"></span></button>''' for i, (k, t, r, n, p, img, v) in enumerate(C_TIERS))
    tabs = [('pizzas', 'Pizzas')] + [(k, t) for k, t, *_ in C_BLOCKS]
    tabbar = ''.join(f'<button type="button" role="tab" id="cmt-{k}" aria-controls="cmp-{k}" aria-selected="{"true" if i == 0 else "false"}" tabindex="{0 if i == 0 else -1}">{t}</button>' for i, (k, t) in enumerate(tabs))
    panels = f'''<div class="cm-panel" role="tabpanel" id="cmp-pizzas" aria-labelledby="cmt-pizzas">
          <div class="cm-art"><img src="assets/img/menu/superduper.webp" alt="A loaded Super-Duper Supreme pizza" loading="lazy"></div>
          <div class="cm-copy"><h3>14” pizzas, <em>per pizza.</em></h3><p>{e(C_NOTE)}</p>
            <div class="tiers">{tier_html}</div>
            <ul class="c-adds">{"".join(f"<li>{e(n)} <b>{e(p)}</b></li>" for n, p in C_ADDS)}</ul></div>
        </div>'''
    for k, t, h, img, note, rows_ in C_BLOCKS:
        cards = ''.join(f'<li class="ccard"><span>{e(n)}{f"<small>{e(s)}</small>" if s else ""}</span><b>{p}</b></li>' for n, s, p in rows_)
        panels += f'''<div class="cm-panel" role="tabpanel" id="cmp-{k}" aria-labelledby="cmt-{k}" hidden>
          <div class="cm-art"><img src="{img}" alt="" loading="lazy"></div>
          <div class="cm-copy"><h3>{e(h)}</h3><p>{e(note)}</p><ul class="ccards" data-nofade>{cards}</ul></div>
        </div>'''
    plan = form('plan-form', 'Let’s plan <em>your party.</em>', 'Tell us about your event and the nearest store will help you plan it.', [
        field('Name', 'name', req=True), field('Email', 'email', 'email', True), field('Phone', 'phone', 'tel', True), field('Company Name', 'company'),
        field('Pickup / Delivery', 'mode', 'chips', True, ['Pickup', 'Delivery']), field('Location', 'location', 'select', True, LOC_NAMES, ph='Choose Location'),
        field('Address', 'address', req=True, full=True), field('Event type', 'event', 'chips', False, ['Birthday', 'Game day', 'Office', 'Family', 'Other'], full=True),
        field('No. of people', 'people', 'number', True), field('Date and time', 'when', 'datetime-local', True)], 'the catering team', 'Send my plan')
    wheels = ''.join(f'<img class="wheel w-{w}" src="assets/img/wheel-{w}.webp" alt=""><img class="wheel w-{w} wblur" src="assets/img/wheel-{w}-blur.webp" alt="">' for w in ('rear', 'front'))
    rider = f'<div class="rider" aria-hidden="true"><span class="puffs"></span>{wheels}<img class="rb rb-shut" src="assets/img/rider-body.webp" alt="" width="1400" height="1208"><img class="rb rb-open" src="assets/img/rider-open-body.webp" alt="" width="1400" height="1208"><span class="steam"><i></i><i></i><i></i></span></div>'
    body = f'''
  <section class="ride" id="top" aria-label="Catering">
    <div class="ride-stage" data-nofade>
      <div class="ride-rows ink" aria-hidden="true"><div>{rows}</div><div class="o">{rows}</div><div>{rows}</div></div>
      <div class="ride-flood" aria-hidden="true"><div class="ride-rows cream"><div>{rows}</div><div class="o">{rows}</div><div>{rows}</div><div class="o">{rows}</div></div></div>
      <div class="ride-copy">
        <p class="kicker">On-demand catering menu</p>
        <h1>Bring the magic <em>to your celebrations.</em></h1>
        <p class="lede">Kids’ birthdays, game days, office lunches. Easy to plan, easy to serve, and always made with love.</p>
        <p class="pills"><a class="pill pill-red" href="#cmenu">See the catering menu <b></b></a><a class="pill pill-ink" href="#plan">Plan my party</a></p>
      </div>
      <div class="ride-signs" aria-hidden="true">{signs}</div>
      <div class="road" aria-hidden="true"><i class="road-dash"></i></div>
      <div class="streaks" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      {rider}
      <div class="ride-packs">{packs}</div>
      <div class="ride-feed"><p class="ride-shout">The more you feed, <br>the less you pay.</p><p class="ride-adds">{" · ".join(f"{e(n)} {e(p)}" for n, p in C_ADDS)}</p><a class="pill pill-cream" href="#cmenu">Open the full menu <b></b></a></div>
      <p class="ride-hint" aria-hidden="true">Scroll to ride <span>↓</span></p>
    </div>
  </section>

  <section class="cmenu" id="cmenu">
    <div class="wrap">
      <div class="cm-head"><p class="kicker">The catering menu</p><h2>Feed the <em>whole party.</em></h2><p>24-hour notice preferred · Pick up only · <a href="{CATER_ORDER}" rel="noopener">Order catering online</a></p></div>
      <div class="cm-tabs" role="tablist" aria-label="Catering menu" data-nofade>{tabbar}</div>
      <div class="cm-panels">{panels}</div>
    </div>
  </section>
{teaser('cream')}

  <section class="s-form" id="plan">
    <div class="wrap form-grid">
      <div class="form-side rv"><p class="kicker">Customize catering</p><h2>Easy to plan, <em>easy to serve.</em></h2><p>Tell us how many people are coming and we’ll suggest the pack. Prefer to order online? Use the catering order page and pick your nearest store.</p>
        <div class="plan-pack" id="plan-pack" aria-live="polite" data-tiers='{e(json.dumps([[t[1], t[3], t[6]] for t in C_TIERS], ensure_ascii=False))}'><img src="assets/img/favs/supreme.webp?v=9" alt=""><div><b>How many people?</b><span>Type a number in the form and we’ll size it up.</span></div><strong></strong></div>
        <p class="pills"><a class="pill pill-red" href="{CATER_ORDER}" rel="noopener">Order catering online <b></b></a></p>
        <div class="mini-road" aria-hidden="true"><div class="rider mini">{wheels}<img class="rb rb-shut" src="assets/img/rider-body.webp" alt="" loading="lazy"><span class="puffs"></span></div></div></div>
      {plan}
    </div>
  </section>'''
    return page('catering', 'Pizza Catering, Wings & Pasta Trays | Sanpeggio’s Pizza', f'On-demand catering: 14 inch pizzas from {money(min(t[6] for t in C_TIERS))}, wings by the 50 and 100, pans of pasta and salad, subs and desserts.', body, extra=('catering',), body_cls='page-solid')


# ------------------------------------------------------------------ OFFERS: spin the deal pizza
DEALS, ADS = [], []


def offers():
    rows = 'Offers ' * 8
    lst = ''.join(f'<li><button type="button" data-i="{i}"><span>{e(t)}</span><b>{e(big)} {e(small)}</b></button></li>' for i, (k, lab, t, d, codes, big, small, tone) in enumerate(DEALS))
    deals = ''
    for i, (k, lab, t, d, codes, big, small, tone) in enumerate(DEALS):
        code_html = ''.join(f'<button type="button" class="code" data-code="{c}"><span>{n}</span><b>{c}</b><i>Copy</i></button>' for n, c in codes)
        deals += f'''<article class="deal deal-{tone}" id="deal-{k}" data-i="{i}" hidden tabindex="-1" aria-label="Your deal: {e(t)}">
          <p class="kicker">Your slice · {i + 1} of {len(DEALS)}</p>
          <p class="deal-big"><strong>{e(big)}</strong><span>{e(small)}</span></p>
          <h2>{e(t)}</h2><p>{e(d)}</p>
          {f'<div class="codes">{code_html}</div>' if codes else ''}
          <p class="deal-fine">Valid on website orders only. T&amp;C apply.</p>
          <p class="pills"><a class="pill pill-red" href="{ORDER}" rel="noopener">Order now <b></b></a><button type="button" class="pill pill-ink deal-again">Spin again <span aria-hidden="true">↻</span></button></p>
        </article>'''
    slices = ''.join(f'<img class="sw-slice" data-i="{i}" src="assets/img/pizza.webp" alt="" draggable="false">' for i in range(len(DEALS)))
    cards = ''
    for k, lab, t, d, codes, big, small, tone in DEALS:
        code_html = ''.join(f'<button type="button" class="code" data-code="{c}"><span>{n}</span><b>{c}</b><i>Copy</i></button>' for n, c in codes)
        cards += f'''<article class="offer offer-{tone} rv" id="o-{k}">
          <div class="offer-in"><p class="offer-big"><strong>{big}</strong><span>{small}</span></p><h2>{t}</h2><p>{d}</p>{f"<div class=codes>{code_html}</div>" if codes else ""}<p class="offer-fine">Valid on website orders only. T&amp;C apply.</p>
          <a class="pill {"pill-cream" if tone in ("red", "green", "ink") else "pill-red"}" href="{ORDER}" rel="noopener">Order now <b></b></a></div>
          <canvas class="scratch" aria-hidden="true"></canvas><span class="scratch-hint" aria-hidden="true">Scratch to reveal</span>
        </article>'''
    body = f'''
  <section class="spin" id="top" aria-label="Spin for a deal">
    <div class="spin-rows" aria-hidden="true"><div>{rows}</div><div class="o">{rows}</div><div>{rows}</div><div class="o">{rows}</div></div>
    <div class="wrap spin-grid">
      <div class="spin-copy">
        <p class="kicker">This week · {len(DEALS)} deals</p>
        <h1>Spin for <em>a deal.</em></h1>
        <p class="lede">Flick the pizza or press spin. Wherever it stops, that slice is yours to save.</p>
        <p class="pills"><button type="button" class="pill pill-red spin-go">Spin it <span aria-hidden="true">↻</span></button><a class="pill pill-line" href="#deals">See every deal</a></p>
      </div>
      <div class="spin-wheel-wrap" data-nofade>
        <div class="spin-wheel" id="spin-wheel" role="button" tabindex="0" aria-label="The deal pizza. Press Enter to spin it, or drag it round.">
          <div class="sw-rot">
            <img class="sw-pie" src="assets/img/pizza.webp" alt="" draggable="false" fetchpriority="high">
            <svg class="sw-svg" viewBox="0 0 640 640" aria-hidden="true"><g class="sw-holes"></g><g class="sw-lines"></g></svg>
            {slices}
            <svg class="sw-svg" viewBox="0 0 640 640" aria-hidden="true"><g class="sw-labels"></g></svg>
          </div>
          <span class="sw-pointer" aria-hidden="true"></span>
          <span class="sw-hint" aria-hidden="true">Drag me</span>
        </div>
      </div>
      <div class="spin-side">
        <p class="kicker spin-side-k">The slices</p>
        <ol class="spin-list">{lst}</ol>
        <div class="deals">{deals}</div>
      </div>
    </div>
  </section>

  <section class="s-ads" id="ads">
    <div class="wrap">
      {head('All offers', 'This week at <em>Sanpeggio’s.</em>', 'The offers from our ads. Codes work on website and app orders; one code per order.')}
      <ul class="ads">{''.join(f'<li class="rv"><a href="{("locations.html" if cta == "Find a store" else "index.html#deals")}"><img src="{ad(k, "-s")}" srcset="{ad(k, "-s")} 360w, {ad(k, "")} 720w" sizes="(max-width: 599px) 46vw, 300px" alt="{e(c)}" width="360" height="450" loading="lazy"><span>{e(c)}</span><b>{e(cta)} →</b></a></li>' for k, c, cta in ADS)}</ul>
    </div>
  </section>

  <section class="s-offers" id="deals">
    <div class="wrap">
      {head('Every deal this week', 'Scratch, reveal, <em>save.</em>', 'Scratch with your mouse or finger. Prefer to skip it? Press the card and it opens.')}
      <div class="offers">{cards}</div>
    </div>
  </section>
  <script type="application/json" id="deal-data">{json.dumps([lab for k, lab, *_ in DEALS])}</script>'''
    return page('offers', 'Pizza, Wings & Pasta Deals | Sanpeggio’s Pizza', 'Sanpeggio’s offers: save $19 on family night, 2 large pizzas at $12 each, 50% off the 2nd pizza, wings or pasta, free delivery over $40 and free breadsticks.', body, extra=('offers',))


# ------------------------------------------------------------------ FRANCHISE: seven pins and yours; four pizza boxes
F_PINS = {'valleydale': 'veggie', 'trussville': 'supreme', 'chelsea': 'meatballs', 'five-points': 'mr-meaty', 'hwy-150': 'hawaiian', 'hwy-280': 'tikka', 'pelham': 'supreme'}


def map_html(cls, ghost_id):
    W, H = 790, 740
    P = lambda lat, lon: (40 + (lon + 86.92) / .38 * 720, 70 + (33.68 - lat) / .40 * 640)
    roads = [('I-65', [(33.72, -86.83), (33.52, -86.81), (33.40, -86.80), (33.24, -86.79)]), ('I-20/59', [(33.46, -86.95), (33.51, -86.80), (33.56, -86.71), (33.62, -86.60), (33.70, -86.52)]),
             ('US-280', [(33.51, -86.79), (33.46, -86.74), (33.43, -86.68), (33.37, -86.62), (33.28, -86.56)]), ('I-459', [(33.34, -86.95), (33.38, -86.82), (33.42, -86.72), (33.48, -86.66), (33.58, -86.62), (33.66, -86.62)])]
    svg = ''
    for n, pts in roads:
        pp = ' '.join('%.1f,%.1f' % P(*p) for p in pts)
        svg += f'<polyline points="{pp}" class="rd-b"/><polyline points="{pp}" class="rd"/>'
        x, y = P(*pts[1]); svg += f'<text x="{x + 14:.0f}" y="{y + 4:.0f}" class="rd-t">{n}</text>'
    pins = ''
    left = {'trussville', 'chelsea', 'hwy-280'}
    for i, (k, n, a, c, *_, lat, lon) in enumerate(LOCS):
        x, y = P(lat, lon)
        pins += f'<button type="button" class="fpin{" fl" if k in left else ""}" style="left:{x / W * 100:.2f}%;top:{y / H * 100:.2f}%;--d:{i * 110}ms" aria-label="{e(n)}: {e(a)}, {e(c)}"><i><img src="assets/img/favs/{F_PINS.get(k, "supreme")}.webp?v=9" alt=""></i><span><b>{e(n)}</b><small>{e(c)}</small></span></button>'
    ghost = f'<button type="button" class="fpin ghost" id="{ghost_id}" style="left:{150 / W * 100:.2f}%;top:{262 / H * 100:.2f}%;--d:900ms" aria-label="Your city? Register an interest"><i>?</i><span><b>Your city?</b></span></button>'
    return f'<div class="{cls}" data-nofade><svg viewBox="0 0 {W} {H}" aria-hidden="true">{svg}</svg>{pins}{ghost}<p class="fmap-note">Birmingham area · positions approximate</p></div>'


def franchise():
    why = [('Proven craft', '25 years of recipes, process, and product standards.'), ('Neighborhood-first model', 'We focus on take-home and delivery so our businesses fit local rhythms.'),
           ('Operational support', 'Comprehensive training, supply-chain guidance, and marketing templates to help you open and grow.'), ('Brand that matters', 'A simple, heartfelt proposition customers trust.')]
    look = ['Local operators who value craft and community.', 'Business partners committed to quality and service.', 'Financial readiness and local market understanding.']
    boxes = ''.join(f'''<li><button type="button" class="fbox" aria-expanded="false" aria-controls="fwhy-text" data-i="{i}">
          <span class="fb-in"><b>0{i + 1}</b><span>{e(t)}</span></span><span class="fb-lid"><img src="assets/img/logo.png" alt="" loading="lazy"></span></button><p class="fb-label">0{i + 1} · {e(t)}</p></li>''' for i, (t, p) in enumerate(why))
    texts = ''.join(f'<p data-i="{i}"{" hidden" if i else ""}><b>0{i + 1} · {e(t)}.</b> {e(p)}</p>' for i, (t, p) in enumerate(why))
    look_html = ''.join(f'<li class="tick rv"><span class="tick-box" aria-hidden="true"></span>{l}</li>' for l in look)
    reg = form('fr-form', 'Register <em>an interest.</em>', '<a href="mailto:franchising@sanpeggiopizza.com">franchising@sanpeggiopizza.com</a>', [
        field('Name', 'name', req=True), field('Email', 'email', 'email', True), field('Phone', 'phone', 'tel', True), field('City / Market', 'market', req=True),
        field('Short note about experience', 'note', 'textarea', True, full=True)], 'franchising@sanpeggiopizza.com')
    body = f'''
  <section class="fh" id="top" aria-label="Franchise with Sanpeggio’s">
    <div class="wrap fh-grid">
      <div class="fh-copy">
        <p class="kicker">Join Sanpeggio’s family</p>
        <h1>Seven stores. <em>Your city next?</em></h1>
        <p class="lede">Sanpeggio’s began as one neighborhood kitchen and grew because people love real food, made by real hands. If you share that belief, there is a place for you at our table.</p>
        <div class="fh-nums"><p><strong data-count="25">25</strong><span>years of craft</span></p><p><strong data-count="7">7</strong><span>stores</span></p><p><strong data-count="1">1</strong><span>family</span></p></div>
        <p class="pills"><a class="pill pill-red" href="#register">Drop your pin <b></b></a><a class="pill pill-ink" href="#why">Why franchise with us</a></p>
      </div>
      {map_html('fmap', 'ghost-pin')}
    </div>
  </section>

  <section class="fwhy" id="why">
    <div class="wrap">
      {head('Why franchise with us', 'Happiness is <em>handmade.</em>', 'Four reasons, four boxes. Tap one to open it.')}
      <ul class="fboxes">{boxes}</ul>
      <div class="fwhy-text" id="fwhy-text" aria-live="polite">{texts}</div>
    </div>
  </section>

  <section class="s-look">
    <div class="wrap look-grid">
      <figure class="look-img rv" data-tilt><img class="rise" src="assets/img/pages/facade-banner.webp" alt="A Sanpeggio’s restaurant building" loading="lazy"></figure>
      <div>{head('What we look for', 'Partners who <em>care.</em>')}<ul class="ticks">{look_html}</ul></div>
    </div>
  </section>

  <section class="s-form" id="register">
    <div class="wrap form-grid">
      <div class="form-side rv"><p class="kicker">Franchising</p><h2>Let’s talk about <em>your market.</em></h2><p>Type your city and watch your pin drop. Or write to us at <a href="mailto:franchising@sanpeggiopizza.com">franchising@sanpeggiopizza.com</a>.</p>
        {map_html('fmap fmap-mini', 'ghost-mini')}</div>
      {reg}
    </div>
  </section>'''
    return page('franchise', 'Franchise Opportunities | Sanpeggio’s Pizza', 'Join Sanpeggio’s family: 25 years of proven craft, a neighborhood-first model and full operational support.', body, extra=('franchise',), body_cls='page-solid')


# ------------------------------------------------------------------ LOCATIONS
def locations():
    la = [l[8] for l in LOCS]; lo = [l[9] for l in LOCS]
    def pos(lat, lon):
        x = 10 + (lon - min(lo)) / (max(lo) - min(lo)) * 80; y = 10 + (max(la) - lat) / (max(la) - min(la)) * 80
        return x, y
    pins = ''.join('<button type="button" class="pin" data-loc="{}" style="left:{:.1f}%;top:{:.1f}%" aria-label="{}"><span>{}</span></button>'.format(k, *pos(lat, lon), e(n), e(n)) for k, n, *_, lat, lon in LOCS)
    cards = ''.join(f'''<li class="loc rv" data-loc="{k}" tabindex="0">
          <h3 data-jump>{n}</h3>
          <p><a href="{m}" rel="noopener">{a}<br>{c}</a></p>
          <p><a class="loc-tel" href="tel:+1{re.sub(r"[^0-9]", "", ph)}">{ph}</a></p>
          <p class="loc-act"><a class="pill pill-red" href="index.html?store={k}">Order now</a><a class="pill pill-ink" href="{ca}" rel="noopener">Catering</a><a class="pill pill-ink" href="{m}" rel="noopener">Get directions</a></p>
        </li>''' for k, n, a, c, ph, o, ca, m, *_ in LOCS)
    body = phero('Locations', 'Seven neighborhood kitchens', 'Find your <em>Sanpeggio’s.</em>',
                 'Seven stores across the Birmingham area. Point at a store to find it on the map, then order, cater or get directions.',
                 f'<a class="pill pill-cream" href="#stores">See all stores <b></b></a><a class="pill pill-line" href="{ORDER}" rel="noopener">Order now</a>',
                 [('assets/img/pages/facade-banner.webp', 'A Sanpeggio’s Pizza restaurant building'), ('assets/img/pages/franchise-banner.webp', 'A Sanpeggio’s Pizza storefront')],
                 ('stores', 'See all stores', 'VALLEYDALE • TRUSSVILLE • CHELSEA • FIVE POINTS • HWY 150 • HWY 280 • PELHAM • '), short=True)
    body += f'''
  <section class="s-locs" id="stores">
    <div class="wrap locs-grid">
      <div class="map rv" id="map" aria-label="Where the seven stores are, roughly"><div class="map-in">{pins}<span class="map-note">Birmingham area · positions approximate</span></div></div>
      <ul class="locs">{cards}</ul>
    </div>
  </section>'''
    return page('locations', 'Locations | Sanpeggio’s Pizza', 'Seven Sanpeggio’s Pizza stores: Valleydale, Trussville, Chelsea, Five Points South, Highway 150, Highway 280 and Pelham.', body)


# ------------------------------------------------------------------ GIFT CARDS
def gift_cards():
    body = phero('Gift cards', 'Gift cards', 'Give a little <em>handmade happiness.</em>',
                 'A Sanpeggio’s gift card is good for pizza, wings, pasta and more. Pick one up, or check your balance, at any of our locations.',
                 '<a class="pill pill-cream" href="https://order.toasttab.com/egiftcards/sanpeggios-pizza-birmingham" target="_blank" rel="noopener">Buy now <b></b></a><a class="pill pill-line" href="https://www.toasttab.com/sanpeggios-pizza-birmingham/findcard" target="_blank" rel="noopener">Check balance</a>',
                 [('assets/img/pages/gift-banner.webp', 'A Sanpeggio’s gift card above a pizza'), ('assets/img/favs/hawaiian.webp?v=9', 'A Hawaiian Punch pizza')],
                 ('gift', 'See the gift card', 'GIFT CARDS • HAPPINESS IS HANDMADE • '), short=True)
    body += '''
  <section class="s-gift" id="gift">
    <div class="wrap gift-grid">
      <div class="gcard-wrap rv"><button type="button" class="gcard" id="gcard" aria-label="Flip the gift card">
        <span class="gface gfront"><img src="assets/img/logo.png" alt="" ><b>Gift card</b><i>Happiness is handmade</i></span>
        <span class="gface gback"><b>Good at all seven Sanpeggio’s locations</b><i>Pizza · Wings · Pasta · Catering</i><span class="gstripe"></span></span>
        <span class="gshine" aria-hidden="true"></span></button>
        <p class="gtip">Move over the card, tap it to flip</p></div>
      <div class="gift-copy rv"><p class="kicker">Gift cards</p><h2>The easiest <em>yes.</em></h2><p>Birthdays, thank-yous, game days and “just because”. Buy a card or check its balance at any of our stores.</p><p class="pills"><a class="pill pill-red" href="https://order.toasttab.com/egiftcards/sanpeggios-pizza-birmingham" target="_blank" rel="noopener">Buy now <b></b></a><a class="pill pill-ink" href="https://www.toasttab.com/sanpeggios-pizza-birmingham/findcard" target="_blank" rel="noopener">Check balance</a></p></div>
    </div>
  </section>'''
    return page('gift-cards', 'Gift Cards | Sanpeggio’s Pizza', 'Sanpeggio’s gift cards: buy one or check your balance at any of our seven locations.', body)


# ------------------------------------------------------------------ CONTACT
def contact():
    chips = ''.join(f'<button type="button" class="chip" data-tel="{ph}" data-href="tel:+1{re.sub(r"[^0-9]", "", ph)}" aria-pressed="false">{n}</button>' for k, n, a, c, ph, *_ in LOCS)
    f = form('contact-form', 'Send us <em>a message.</em>', '', [
        field('Name', 'name', req=True), field('Email', 'email', 'email', True), field('Phone', 'phone', 'tel', True), field('Location', 'location', 'select', True, LOC_NAMES, ph='Choose Location'),
        field('Message', 'message', 'textarea', full=True), field('Date and time', 'when', 'datetime-local')], 'the store you choose')
    body = phero('Contact us', 'Contact us', 'Say hello to <em>your neighbors.</em>',
                 'Questions, feedback or a special request? Send a note, or call your nearest store.',
                 '<a class="pill pill-cream" href="#write">Write to us <b></b></a><a class="pill pill-line" href="locations.html">Find a store</a>',
                 [('assets/img/pages/franchise-45.webp', 'Two smiling Sanpeggio’s team members'), ('assets/img/pages/facade-banner.webp', 'A Sanpeggio’s restaurant building')],
                 ('write', 'Write to us', 'SAY HELLO • WE’RE YOUR NEIGHBORS • '), short=True)
    body += f'''
  <section class="s-form" id="write">
    <div class="wrap form-grid">
      <div class="form-side rv"><p class="kicker">Call a store</p><h2>Rather <em>talk?</em></h2><p>Pick your store to see its number.</p><div class="chips tel-chips" id="tel-chips">{chips}</div><a class="tel-big" id="tel-big" href="locations.html">Pick a store</a>
        <p class="mnote">Jobs: <a href="mailto:hr@sanpeggiopizza.com">hr@sanpeggiopizza.com</a><br>Franchising: <a href="mailto:franchising@sanpeggiopizza.com">franchising@sanpeggiopizza.com</a></p></div>
      {f}
    </div>
  </section>'''
    return page('contact-us', 'CONTACT US | SANPEGGIO’S PIZZA', 'Contact Sanpeggio’s Pizza: send a message or call one of our seven stores.', body)


# ------------------------------------------------------------------ JOIN TEAM
def join_team():
    f = form('job-form', 'Apply <em>here.</em>', '', [
        field('Name', 'name', req=True), field('Email', 'email', 'email'), field('Phone', 'phone', 'tel'), field('Location', 'location', 'select', True, LOC_NAMES, ph='Choose Location'),
        field('Cover Letter', 'cover', 'textarea', True, full=True), field('Resumé', 'resume', 'file', full=True)], 'hr@sanpeggiopizza.com')
    body = phero('Join team', 'Work with us', 'We’d love to have you <em>join our team!</em>',
                 'Please use the form below to apply. Feel free to send in your resume even if you don’t see the position you’re looking for listed.',
                 '<a class="pill pill-cream" href="#apply">Apply now <b></b></a><a class="pill pill-line" href="mailto:hr@sanpeggiopizza.com">hr@sanpeggiopizza.com</a>',
                 [('assets/img/pages/franchise-45.webp', 'Two smiling Sanpeggio’s team members behind the counter'), ('assets/img/toss-shirt.webp', 'A pizza maker tossing dough')],
                 ('apply', 'Apply now', 'HAND-TOSSED • HAPPINESS IS HANDMADE • WORK WITH US • '), short=True)
    body += f'''
  <section class="s-form" id="apply">
    <div class="wrap form-grid">
      <div class="form-side rv"><p class="kicker">Careers</p><h2>Toss dough. <em>Make friends.</em></h2><p>Also email us at <a href="mailto:hr@sanpeggiopizza.com">hr@sanpeggiopizza.com</a>.</p><img class="form-pie" src="assets/img/favs/veggie.webp?v=9" alt="" aria-hidden="true" loading="lazy"></div>
      {f}
    </div>
  </section>'''
    return page('join-team', 'Pizza Restaurant Jobs & Careers | Sanpeggio’s Pizza', 'Work with us at Sanpeggio’s Pizza. Apply online or email hr@sanpeggiopizza.com.', body)


# ------------------------------------------------------------------ LOYALTY
def loyalty():
    signup = 'https://www.toasttab.com/sanpeggios-pizza-birmingham'
    check = 'https://www.toasttab.com/sanpeggios-pizza-birmingham/rewardsLookup'
    body = phero('Loyalty', 'Loyalty rewards', 'Your favorite pizza <em>now comes with rewards!</em>',
                 'Become a member of our exclusive Rewards program today and start earning points with every dollar you spend!',
                 f'<a class="pill pill-cream" href="{signup}" rel="noopener">Sign up <b></b></a><a class="pill pill-line" href="{check}" rel="noopener">Check rewards</a>',
                 [('assets/img/pages/loyalty-banner.webp', 'A pizza slice topped with gold coins'), ('assets/img/pages/loyalty-image.webp', 'The Sanpeggio’s chef mascot running with a slice among gold coins')],
                 ('game', 'Try the rewards game', 'EARN POINTS • 80 POINTS = $5 OFF • '), short=True)
    body += f'''
  <section class="s-loyal" id="game">
    <div class="wrap loyal-grid">
      <div class="loyal-copy rv"><p class="kicker">How it works</p><h2>80 points = <em>$5 off.</em></h2>
        <p>For every 80 points you collect, enjoy a $5 discount on your next purchase. Best of all, these rewards can be redeemed at any of our stores. Join us and let us show our gratitude for your loyalty!</p>
        <p class="pills"><a class="pill pill-red" href="{signup}" rel="noopener">Create a rewards account <b></b></a><a class="pill pill-ink" href="{check}" rel="noopener">Check rewards</a></p>
        <p class="mnote">Sanpeggio’s Rewards App coming soon.</p></div>
      <div class="coin-game rv" id="coin-game"><div class="cg-top"><span>Catch the coins</span><strong><b id="cg-pts">0</b> / 80 points</strong></div><div class="cg-bar"><i id="cg-bar"></i></div><div class="cg-field" id="cg-field"></div>
        <div class="cg-win" id="cg-win" hidden><img src="assets/img/pages/loyalty-image.webp" alt=""><strong>80 points!</strong><p>That’s $5 off your next order.</p><button type="button" class="pill pill-cream" id="cg-again">Play again</button></div>
        <p class="cg-tip">Tap or click the falling coins</p></div>
    </div>
  </section>'''
    return page('loyalty', 'Pizza Rewards & Loyalty Program | Sanpeggio’s Pizza', 'Sanpeggio’s Rewards: earn points with every dollar; every 80 points is $5 off at any store.', body)


PAGES = {'our-story': our_story, 'build': build_page, 'menu': menu, 'catering': catering, 'offers': offers, 'franchise': franchise,
         'locations': locations, 'gift-cards': gift_cards, 'contact-us': contact, 'join-team': join_team, 'loyalty': loyalty}
NAMES = {'inside': 'Inside the kitchen', 'our-story': 'Our story', 'build': 'Build Your Own', 'menu': 'Full menu', 'catering': 'Catering', 'offers': 'Spin for a deal', 'franchise': 'Franchise',
         'locations': 'Locations', 'gift-cards': 'Gift cards', 'contact-us': 'Contact us', 'join-team': 'Join our team', 'loyalty': 'Rewards'}


# ------------------------------------------------------------------ the CMS content -> the tables above
TOTAL, FAV, HOUSE, CAULI, SET, _SC = 11, '', [], [], {}, {}
PIES = {'fajita': 'menu/fajita', 'bbq': 'menu/bbq', 'buffalo': 'menu/buffalo', 'white': 'menu/white', 'alfredo': 'menu/alfredo', 'pesto': 'menu/pesto', 'superduper': 'menu/superduper',
        'hawaiian': 'favs/hawaiian', 'meatballs': 'favs/meatballs', 'mr-meaty': 'favs/mr-meaty', 'supreme': 'favs/supreme', 'tikka': 'favs/tikka', 'veggie': 'favs/veggie'}
PAGE_ID = {'beverages': 'drinks'}
DEFAULT_MAIL = {'hr': 'hr@sanpeggiopizza.com', 'fr': 'franchising@sanpeggiopizza.com', 'ig': 'https://www.instagram.com/sanpeggiospizza'}


def src_of(x, default, w=1100):
    p = x.get('photo') or {}
    return f"{p['url']}?w={w}&fit=max&auto=format" if p.get('url') else default


def builtin(path):
    return f'assets/img/{path}.webp' + ('?v=9' if path.startswith('favs') else '')


def ad(k, size):
    return f"{k}?w={360 if size else 720}&fit=max&auto=format" if k.startswith('http') else f'assets/img/ads/{k}{size}.webp'


def price_txt(d):
    sz = [x for x in (d.get('sizes') or []) if x.get('name')]
    if not sz:
        ps = [p for g in (d.get('choices') or []) for o in (g.get('options') or []) for p in (o.get('prices') or [])[:1]]
        return money(min(ps)) if ps else ''
    if len(sz) == 1:
        return money(sz[0]['price'])
    if [x['name'] for x in sz] == ['Small', 'Large']:
        return f"S {money(sz[0]['price'])} · L {money(sz[1]['price'])}"
    return ' · '.join(f"{x['name']} {money(x['price'])}" for x in sz)


def SCENE_OF(k, t, num):
    c = _SC.get(k) or {}
    base, tone, alt = SCENE.get(k, ('menu/breads', ('cream', 'red', 'green', 'paper')[num % 4], t))
    return src_of(c, builtin(base)), tone, alt


def deal_live(d, today, wd):
    return not d.get('hidden') and (not d.get('starts') or d['starts'] <= today) and (not d.get('ends') or d['ends'] >= today) and (d.get('kind') == 'dine' or not d.get('days') or wd in [int(x) for x in d['days']])


def use(c, today='', wd=-1):
    """reads the content; today/wd (Birmingham date and weekday, 0 = Sunday) decide which deals show"""
    global CATER_ORDER, LOCS, LOC_NAMES, NAV, MORE, HIDDEN, SIZES, TOPS, CRUSTS, GOURMET, SPECIALTY, LISTS, WHEEL, C_TIERS, C_BLOCKS, C_ADDS, C_NOTE, DEALS, ADS, TOTAL, FAV, HOUSE, CAULI, SET, _SC
    order = lambda l: sorted(l, key=lambda x: x.get('order') or 999)
    SET = c['settings']
    CATER_ORDER = SET.get('cateringLink') or 'https://www.toasttab.com/catering/locations/53fc432e-1349-42b7-9bac-434a33791d4b'
    HIDDEN = {k for k, p in (c.get('pages') or {}).items() if p.get('hidden')}
    off = lambda slug: slug.split('.html')[0] in HIDDEN
    NAV = [x for x in NAV_ALL if not off(x[0])]
    MORE = [x for x in MORE_ALL if not off(x[0])]
    LOCS = [(s['key'], s['name'], s['address'], s['city'], s['phone'], 'index.html?store=' + s['key'], s.get('catering') or CATER_ORDER, s.get('map') or 'https://maps.google.com/?q=' + s['address'].replace(' ', '+') + '+' + s['city'].replace(' ', '+'), float(s['lat']), float(s['lon'])) for s in order(c['stores']) if not s.get('hidden')]
    LOC_NAMES = [l[1] for l in LOCS]
    b = c['builder']
    SIZES = [(x['inches'], x['name'], float(x['price']), float(x['topping']), float(x['extraCheese'])) for x in b['sizes']]
    cr = [x for i, x in enumerate(b['crusts']) if not i or not x.get('hidden')]
    CRUSTS = [(x['key'], x['name'], ', '.join(y for y in (x.get('note') or '', f"+${float(x.get('add') or 0):g}" if x.get('add') else '') if y)) for x in cr]
    TOPS = [t['name'] for t in order(c['toppings']) if not t.get('hidden') and t.get('inBuilder') is not False]
    cats = [x for x in order(c['categories']) if not x.get('hidden')]
    _SC = {PAGE_ID.get(x['key'], x['key']): x for x in cats}
    ds = [d for d in order(c['dishes']) if not d.get('hidden')]
    by = lambda k: [d for d in ds if d['section'] == k]
    D = {d['key']: d for d in ds}
    pz = [d for d in ds if d['kind'] == 'pizza' and d.get('prices')]
    common = lambda l: max(sorted(set(l)), key=l.count) if l else 0
    HOUSE = [common([float(d['prices'][i]) for d in pz]) for i in range(4)]
    ca = next((x for x in cr if x['key'] == 'cauli'), None)
    CAULI = [[SIZES[1][0], 'Cauliflower', round(HOUSE[1] + float(ca.get('add') or 0), 2)]] if ca else []
    pie = lambda d: (d['name'], (d.get('description') or '').rstrip('.'), f"+${float(d['prices'][2]) - HOUSE[2]:g}" if float(d['prices'][2]) > HOUSE[2] else '', src_of(d, builtin(PIES[d['key']]) if d['key'] in PIES else f"assets/img/app/{d.get('image') or 'cheese'}-l.webp"))
    SPECIALTY = [pie(d) for d in pz if d.get('group') != 'Gourmet Pizzas']
    GOURMET = [pie(d) for d in pz if d.get('group') == 'Gourmet Pizzas']
    FAV = next((x['name'] for x in cats if x['key'] == 'favorites'), 'Neighborhood Favorites')
    LISTS = []
    for x in cats:
        if x['key'] in ('build', 'homestyle', 'favorites'):
            continue
        rows = []
        for d in by(x['key']):
            sz = [s for s in (d.get('sizes') or []) if s.get('name')]
            if len(sz) > 1 and [s['name'] for s in sz] != ['Small', 'Large']:
                rows += [(f"{d['name']}, {s['name']}", money(s['price'])) for s in sz]
            elif not sz:
                rows += [(o['name'], money(o['prices'][0])) for g in (d.get('choices') or [])[:1] for o in g['options'] if o.get('prices')]
            else:
                rows.append((d['name'], price_txt(d)))
        rows += [(r['name'], r['price']) for r in (x.get('extras') or []) if re.search(r'[$][0-9]+[.][0-9][0-9]', r.get('price') or '')]
        if rows:
            LISTS.append((PAGE_ID.get(x['key'], x['key']), x['name'], x.get('line') or '', [r for r in rows if r[1]], x.get('note') or ''))
    TOTAL = 3 + len([1 for l in LISTS if l[0] != 'extras'])
    # the words that run along the foot of a section: flavours for wings and drinks, names for pastas and desserts
    global BANDS
    BANDS = {}
    for key in ('wings', 'beverages', 'pastas', 'desserts'):
        l = by(key)
        fl = next((g for d in l for g in (d.get('choices') or []) if g.get('key') == 'flav'), None) if key in ('wings', 'beverages') else None
        names = [o['name'] for o in fl['options']] if fl else [d['name'] for d in l]
        if len(names) > 2:
            BANDS[PAGE_ID.get(key, key)] = ' ● '.join(names) + ' ●'
    ring = lambda x: x['name'].split(' ')[0][:10]
    WHEEL = [('Build', 'Build Your Own', 'Build Your Own Pizza', f'Your size, your crust and up to {len(TOPS)} toppings on hand-tossed New York-style dough.', f'from {money(SIZES[0][2])}', 'assets/img/cheese-pie.webp', 'build.html', 'Open the builder')]
    for g, lab, key in (('Specialty Pizzas', 'Specialty', 'superduper'), ('Gourmet Pizzas', 'Gourmet', 'bbq')):
        d = D.get(key) or next((x for x in pz if x.get('group') == g), None)
        if d:
            WHEEL.append((lab, g, d['name'], d.get('description') or '', f"{money(float(d['prices'][2]))} · {SIZES[2][0]} {SIZES[2][1]}", src_of(d, builtin(PIES[d['key']]) if d['key'] in PIES else f"assets/img/app/{d.get('image')}-l.webp"), '#m-pies', 'See every pizza'))
    FEAT = {'pastas': 'spaghetti', 'calzones': 'cal-supreme', 'salads': 'greek', 'subs': 'sub-italian', 'wings': 'wings', 'breads': 'cheesebread', 'desserts': 'cookie', 'beverages': 'fountain'}
    for x in cats:
        pid = PAGE_ID.get(x['key'], x['key'])
        if x['key'] in ('build', 'homestyle', 'favorites', 'extras') or not any(l[0] == pid for l in LISTS):
            continue
        d = D.get(x.get('feature') or FEAT.get(x['key'])) or (by(x['key']) or [None])[0]
        if d:
            WHEEL.append((ring(x), x['name'], d['name'], d.get('description') or x.get('line') or '', price_txt(d), SCENE_OF(pid, x['name'], 0)[0], f'#m-{pid}', f"See the {x['name'].lower()}"))
    k = c['catering']
    C_TIERS = [(t['key'], t['name'], t['people'], int(t.get('from') or 0), money(float(t['price'])), builtin(t.get('image') or 'favs/supreme'), float(t['price'])) for t in k['tiers']]
    C_BLOCKS = [(x.get('key') or re.sub('[^a-z0-9]+', '-', x['name'].lower()), x['name'], x.get('title') or x['name'], src_of(x, builtin(x.get('image') or 'menu/breads')), x.get('note') or '', [(r['name'], r.get('detail') or '', r['price']) for r in (x.get('rows') or [])]) for x in k['blocks']]
    C_ADDS = [(a['name'], a['price']) for a in (k.get('adds') or [])]
    C_NOTE = k.get('pizzaNote') or ''
    # the deal wheel: each meal deal, all "second one cheaper" codes together, then the other codes
    live = [d for d in order(c['deals']) if not today or deal_live(d, today, wd)]
    live = [d for d in live if not d.get('hidden')]
    img_of = lambda d: src_of(d, '', 0).split('?')[0] or d.get('ad') or ''
    tones = ['red', 'cream', 'green', 'ink', 'red', 'cream', 'green', 'ink', 'red', 'cream']
    DEALS, n2 = [], lambda v: f'${float(v):g}' if float(v) == int(float(v)) else money(float(v))
    bogo = [d for d in live if d.get('kind') == 'code' and d.get('rule') == 'bogo']
    cname = lambda d: 'Pizza' if d.get('dish') == '_large' or (D.get(d.get('dish')) or {}).get('kind') in ('pizza', 'byo') else ((_SC.get((D.get(d.get('dish')) or {}).get('section', '')) or {}).get('name') or 'Code')
    for d in live:
        t = tones[len(DEALS) % len(tones)]
        tag = d.get('tag') or ''
        if d['kind'] == 'bundle' and d.get('price'):
            big, small = (tag.split(' ', 1) + [''])[:2] if tag.startswith('$') else (n2(d['price']), d['title'].lower())
            DEALS.append((d['key'], (tag or d['title']).upper()[:14], d['title'] if tag.startswith('$') else f"{d['title']} for {n2(d['price'])}", d.get('line') or '', [], big, small, t))
        elif d['kind'] == 'code' and d.get('rule') == 'bogo':
            if d is bogo[0]:
                pc = f"{float(d.get('percent') or 50):g}%"
                std = {x['code'] for x in bogo} == {'BOGOPIZZA', 'BOGOWINGS', 'BOGOPASTA'}
                DEALS.append(('bogo', f'{pc} OFF', 'Double the cravings, half the price' if pc == '50%' else f'The second one {pc} off', f'Buy a 14” large cheese pizza, 12 pc traditional wings or an Alfredo pasta, and get the 2nd at {pc} off.' if std else ' '.join(x.get('line') or '' for x in bogo), [(cname(x), x['code']) for x in sorted(bogo, key=lambda x: 0 if cname(x) == 'Pizza' else 1)], pc, 'off the 2nd', t))
        elif d['kind'] == 'code' and d.get('code'):
            r = d.get('rule')
            lab, big, small = {'delivery': ('FREE DELIVERY', '$0', 'delivery'), 'free': ('FREE STICKS' if d.get('dish') == 'breadsticks' else 'FREE DISH', 'Free', (D.get(d.get('dish')) or {}).get('name', 'dish').lower()), 'percent': (f"{float(d.get('percent') or 0):g}% OFF", f"{float(d.get('percent') or 0):g}%", 'off your order'), 'amount': (f"${float(d.get('percent') or 0):g} OFF", f"${float(d.get('percent') or 0):g}", 'off your order')}.get(r, ('DEAL', 'Deal', ''))
            DEALS.append((d['key'], lab, d['title'], d.get('line') or '', [('Delivery' if r == 'delivery' else cname(d) if r == 'free' and d.get('dish') != 'breadsticks' else 'Breadsticks' if r == 'free' else 'Code', d['code'])], big, small, t))
    ADS = [(img_of(d), f"Code: {d['code']}" if d['kind'] == 'code' else ('Dine-in offer at select locations' if d['kind'] == 'dine' else f"{tag_line(d)}"), 'Use the code' if d['kind'] == 'code' else 'Find a store' if d['kind'] == 'dine' else 'Order the deal') for d in live if img_of(d)]


def tag_line(d):
    t = d.get('tag') or ''
    return f"{t} on {d['title'].lower()}" if t.lower().startswith('save') else f"{d['title']}, {t}" if t else d['title']


def finish(slug, s):
    """the owner's contact details, footer, Google name and text, and the page's own words and pictures"""
    for k, key in (('hr', 'hrEmail'), ('fr', 'franchiseEmail'), ('ig', 'instagram')):
        v = (SET.get(key) or '').strip()
        if v and v != DEFAULT_MAIL[k]:
            s = s.replace(DEFAULT_MAIL[k], e(v))
            if k == 'ig':
                s = s.replace('@sanpeggiospizza', '@' + e(v.rstrip('/').split('/')[-1]))
    if SET.get('footerLine'):
        s = s.replace('<p class="rv">Delivery, takeout and catering, made to order.</p>', f'<p class="rv">{e(SET["footerLine"])}</p>')
    if SET.get('copyright'):
        s = re.sub(r"<p>© 2026 by Sanpeggio's Pizza\.[^<]*</p>", lambda m: f'<p>{e(SET["copyright"], quote=False)}</p>', s)
    return s


def retitle(s, title, desc):
    if title:
        s = re.sub(r'<title>[^<]*</title>', lambda m: f'<title>{e(title)}</title>', s, count=1)
        s = re.sub(r'(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*', lambda m: m.group(1) + e(title), s)
    if desc:
        s = re.sub(r'(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*', lambda m: m.group(1) + e(desc), s)
    return s


def inside(s):
    """the former homepage: its own file, with the shared header, closing, teaser and version"""
    s = re.sub(r'<!-- @header -->.*?<!-- /@header -->', lambda m: header(''), s, flags=re.S)
    s = re.sub(r'  <!-- @closing -->.*?<!-- /@closing -->', lambda m: closing(), s, flags=re.S)
    s = re.sub(r'<!-- @teaser -->.*?<!-- /@teaser -->', lambda m: '<!-- @teaser -->' + teaser('cream') + '\n  <!-- /@teaser -->', s, flags=re.S)
    s = re.sub(r'\?v=\d+"', f'?v={V}"', s)
    if 'api/content?js=1' not in s:
        s = s.replace('<script src="js/app-data.js', '<script src="api/content?js=1"></script>\n<script src="js/app-data.js', 1)
    m = meta('inside', "Inside Sanpeggio's | Happiness is Handmade", 'Hand-tossed dough, patient sauces and honest toppings: how every Sanpeggio’s pie is made, since 2000.')
    s = re.sub(r'<!-- @meta -->.*?<!-- /@meta -->', lambda _: m, s, flags=re.S)
    return re.sub(r'<title>[^<]*</title>', "<title>Inside Sanpeggio's | Happiness is Handmade</title>", s, count=1)


def render(slug, inside_src=''):
    return finish(slug, inside(inside_src) if slug == 'inside' else PAGES[slug]())
