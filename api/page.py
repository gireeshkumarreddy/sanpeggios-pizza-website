"""The brand pages (menu, catering, offers, stores, our story …), drawn with the owner's content.
vercel.json sends /catering and the other page addresses here. Kept at the network edge for 10 seconds.
Anything that goes wrong here sends the page as it was built, so a page can never be blank."""
import datetime
import json
import os
import sys
import time
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(HERE, '_lib')
sys.path.insert(0, LIB)
import pages   # noqa: E402
import texts   # noqa: E402

PROJECT, API = '2d40mtza', 'v2025-02-19'
read = lambda *p: open(os.path.join(*p), encoding='utf8').read()
QUERY = ' '.join(read(LIB, 'query.groq').split())
BUILT_IN = json.loads(read(LIB, 'content.json'))
INSIDE = read(LIB, 'inside.src.html')
_mem = {'t': 0, 'c': None}


def tidy(v):
    if isinstance(v, list):
        return [tidy(x) for x in v]
    if isinstance(v, dict):
        o = {k: tidy(x) for k, x in v.items() if not k.startswith('_')}
        if {'url', 'asset', 'opaque'} <= set(o) and not o['url']:
            return None
        return o
    return v


def shape(r):
    c, out = tidy(r or {}), {}
    for k in ('settings', 'builder', 'catering'):
        out[k] = {**BUILT_IN[k], **(c.get(k) or {})}
    for k in ('categories', 'dishes', 'toppings', 'deals', 'stores'):
        out[k] = c.get(k) or BUILT_IN[k]
    out['pages'] = {p['key']: {'title': p.get('title') or '', 'description': p.get('description') or '', 'hidden': bool(p.get('hidden')),
                               'texts': {x['k']: x['v'] for x in (p.get('texts') or []) if x.get('k') and x.get('v')},
                               'images': {x['k']: x['url'] for x in (p.get('images') or []) if x.get('k') and x.get('url')}}
                    for p in (c.get('pages') or []) if p.get('key')}
    return out


def content():
    if _mem['c'] and time.time() - _mem["t"] < 4:
        return _mem['c']
    ds = os.environ.get('SANITY_DATASET') or 'production'
    for host in ('api', 'apicdn'):   # the store itself first, so an edit shows quickly; its cached copy if that fails
        try:
            u = f'https://{PROJECT}.{host}.sanity.io/{API}/data/query/{ds}?perspective=published&query=' + urllib.parse.quote(QUERY)
            with urllib.request.urlopen(urllib.request.Request(u, headers={'accept': 'application/json'}), timeout=3) as r:
                _mem.update(c=shape(json.loads(r.read())['result']), t=time.time())
            return _mem['c']
        except Exception as e:
            err = e
    if _mem['c']:
        return _mem['c']
    raise err


def now_central():
    """Birmingham date and weekday without a time zone file: US rule, second Sunday of March to first Sunday of November"""
    u = datetime.datetime.utcnow()
    y = u.year
    sun = lambda m, n: 1 + (6 - datetime.date(y, m, 1).weekday()) % 7 + 7 * (n - 1)
    a, b = datetime.datetime(y, 3, sun(3, 2), 8), datetime.datetime(y, 11, sun(11, 1), 7)
    t = u - datetime.timedelta(hours=5 if a <= u < b else 6)
    return t.strftime('%Y-%m-%d'), (t.weekday() + 1) % 7


def draw(slug, c):
    pages.use(c, *now_central())
    h = pages.render(slug, INSIDE)
    all_, mine = c['pages'].get('shared') or {}, c['pages'].get(slug) or {}
    h = texts.apply(h, {**(all_.get('texts') or {}), **(mine.get('texts') or {})}, {**(all_.get('images') or {}), **(mine.get('images') or {})})
    return pages.retitle(h, mine.get('title'), mine.get('description'))


class handler(BaseHTTPRequestHandler):
    def do_GET(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        slug = (q.get('p') or [''])[0]
        if slug not in pages.PAGES and slug != 'inside':
            return self.out(404, 'Not found', 'text/plain', 'no-store')
        try:
            c = content()
            if (c['pages'].get(slug) or {}).get('hidden'):
                self.send_response(302)
                self.send_header('location', '/')
                self.send_header('cache-control', 'public, max-age=0, s-maxage=15')
                self.end_headers()
                return
            self.out(200, draw(slug, c), 'text/html', 'public, max-age=0, s-maxage=10, stale-while-revalidate=30, stale-if-error=604800')
        except Exception as e:   # the page as it was built
            print('page', slug, repr(e), file=sys.stderr)
            try:
                self.out(200, draw(slug, {**BUILT_IN, 'pages': {}}), 'text/html', 'public, max-age=0, s-maxage=5')
            except Exception:
                self.out(500, 'This page is not available right now.', 'text/plain', 'no-store')

    def out(self, code, body, kind, cache):
        b = body.encode()
        self.send_response(code)
        self.send_header('content-type', kind + '; charset=utf-8')
        self.send_header('cache-control', cache)
        self.send_header('content-length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def log_message(self, *a):
        pass
