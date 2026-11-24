"""Finds the words and pictures of a finished page that can be edited in the CMS, and puts the edited ones in.

Every editable piece gets a key made from its own starting text, so keys stay the same when the page is rebuilt or reordered.
Writing: *word* = the outlined word, **word** = bold, [words](link) = a link, Enter = a new line."""
import hashlib, html, re
from html.parser import HTMLParser

INLINE = {'em', 'strong', 'b', 'i', 'br', 'a', 'span', 'small', 'sup', 'sub'}
BLOCK = {'h1', 'h2', 'h3', 'h4', 'p', 'li', 'a', 'button', 'span', 'b', 'strong', 'small', 'em', 'i', 'figcaption', 'blockquote', 'label', 'summary', 'dt', 'dd', 'td', 'th', 'div'}
SKIP = {'script', 'style', 'svg', 'nav', 'select', 'textarea', 'noscript', 'template', 'canvas', 'dialog', 'video'}
SKIP_CLASS = {'bar', 'sheet', 'picks', 'fdone', 'fchips', 'flabel', 'ffile', 'mtabs', 'map', 'fmap', 'dcards', 'ccards', 'loc', 'tiers', 'packs', 'ride-packs', 'c-adds', 'mpz-sizes', 'mpz-groups', 'sizes', 'crusts', 'mb-tops', 'mb-total', 'tel-chips', 'spin-list', 'deals', 'offers', 'ads', 'plan-pack', 'cg-top', 'xchips', 'msc-desc', 'mnote-auto', 'cm-tabs', 'cm-panels', 'bd-link', 'crumbs', 'sr', 'mw-list', 'coin-game', 'tz-steps', 'tel-big', 'foot', 'ride-adds'}
VOID = {'br', 'img', 'input', 'meta', 'link', 'hr', 'source', 'area', 'base', 'col', 'embed', 'wbr', 'track'}


class Node:
    __slots__ = ('tag', 'attrs', 'start', 'inner', 'end', 'stop', 'kids', 'parent', 'skip')

    def __init__(self, tag, attrs, start, inner, parent):
        self.tag, self.attrs, self.start, self.inner, self.parent = tag, dict(attrs), start, inner, parent
        self.end = self.stop = None
        self.kids = []
        cls = set((self.attrs.get('class') or '').split())
        self.skip = bool(parent and parent.skip) or tag in SKIP or bool(cls & SKIP_CLASS) or self.attrs.get('aria-hidden') == 'true' or 'data-count' in self.attrs or 'hidden' in self.attrs


class Tree(HTMLParser):
    def __init__(self, src):
        super().__init__(convert_charrefs=False)
        self.src, self.lines, self.root = src, [0], Node('#', [], 0, 0, None)
        for m in re.finditer('\n', src):
            self.lines.append(m.end())
        self.cur = self.root
        self.feed(src)
        self.close()

    def at(self):
        ln, col = self.getpos()
        return self.lines[ln - 1] + col

    def handle_starttag(self, tag, attrs):
        s = self.at()
        n = Node(tag, attrs, s, s + len(self.get_starttag_text()), self.cur)
        self.cur.kids.append(n)
        if tag in VOID:
            n.end = n.stop = n.inner
        else:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        s = self.at()
        n = Node(tag, attrs, s, s + len(self.get_starttag_text()), self.cur)
        n.end = n.stop = n.inner
        self.cur.kids.append(n)

    def handle_endtag(self, tag):
        n = self.cur
        while n is not self.root and n.tag != tag:
            n = n.parent
        if n is self.root:
            return
        s = self.at()
        m = re.compile(r'</\s*[^>]*>').match(self.src, s)
        self.cur.end = s
        while self.cur is not n:
            self.cur.end = self.cur.stop = s
            self.cur = self.cur.parent
        n.end, n.stop = s, m.end() if m else s
        self.cur = n.parent

    def text(self, n):
        """direct text of a node (not of its children)"""
        out, p = '', n.inner
        for k in n.kids:
            out += self.src[p:k.start]
            p = k.stop if k.stop is not None else k.inner
        return out + self.src[p:n.end if n.end is not None else p]


def kid(n):
    """a child we can write in the editor: emphasis, bold, a plain link, a line break"""
    if n.tag == 'br':
        return True
    if n.tag == 'em':
        return not n.kids and not n.attrs
    if n.tag in ('strong', 'b'):
        return not n.kids and not n.attrs
    if n.tag == 'a':
        return not n.kids and set(n.attrs) <= {'href', 'rel'}
    return False


def to_text(t, n):
    """(prefix html, editable text, suffix html) of a block, or None when it holds something the editor cannot write"""
    parts, p = [], n.inner
    for k in n.kids:
        parts += [('t', t.src[p:k.start]), ('k', k)]
        p = k.stop
    parts.append(('t', t.src[p:n.end]))
    deco = lambda x: x[0] == 'k' and not kid(x[1])
    empty = lambda x: x[0] == 't' and not x[1].strip()
    pre = suf = ''
    while parts and (empty(parts[0]) or deco(parts[0]) or (parts[0][0] == 'k' and not t.src[parts[0][1].inner:parts[0][1].end].strip() and parts[0][1].tag != 'br')):
        x = parts.pop(0)
        pre += x[1] if x[0] == 't' else t.src[x[1].start:x[1].stop]
    while parts and (empty(parts[-1]) or deco(parts[-1]) or (parts[-1][0] == 'k' and not t.src[parts[-1][1].inner:parts[-1][1].end].strip() and parts[-1][1].tag != 'br')):
        x = parts.pop()
        suf = (x[1] if x[0] == 't' else t.src[x[1].start:x[1].stop]) + suf
    out = ''
    for kind, x in parts:
        if kind == 't':
            out += html.unescape(re.sub(r'\s+', ' ', x))
        elif not kid(x):
            return None
        elif x.tag == 'br':
            out += '\n'
        else:
            s = html.unescape(t.src[x.inner:x.end])
            out += f'*{s}*' if x.tag == 'em' else f'**{s}**' if x.tag in ('strong', 'b') else f'[{s}]({x.attrs.get("href", "")})'
    if parts and parts[0][0] == 't':
        lead = re.match(r'\s*', parts[0][1]).group()
        pre += lead
        out = out.lstrip(' ') if lead else out
    if parts and parts[-1][0] == 't':
        tail = re.search(r'\s*$', parts[-1][1]).group()
        suf = tail + suf
        out = out.rstrip(' ') if tail else out
    return pre, out, suf


def to_html(s, rel=True):
    s = html.escape(s.strip(), quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'\*(.+?)\*', r'<em>\1</em>', s)

    def link(m):
        u = html.unescape(m.group(2)).strip()
        if not re.match(r'^(https?://|mailto:|tel:|#|[a-z0-9-]+(\.html)?([#?].*)?$|index\.html)', u, re.I):
            return m.group(1)
        return f'<a href="{html.escape(u)}" rel="noopener">{m.group(1)}</a>'
    s = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', link, s)
    return s.replace('\r', '').replace('\n', '<br>')


def key_of(s):
    return hashlib.sha1(re.sub(r'\s+', ' ', s).strip().encode()).hexdigest()[:10]


def pieces(src):
    """[(kind, key, value, start, end, pre, suf, node)] in page order"""
    t = Tree(src)
    out = []

    def walk(n):
        if n.skip:
            return
        if n.tag == 'img':
            m = re.match(r'(assets/img/[^"?]+)', n.attrs.get('src') or '')
            if m and 'logo' not in m.group(1) and '/toppings/' not in m.group(1) and '/favicon' not in m.group(1):
                out.append(('image', 'i' + key_of(m.group(1)), m.group(1), n.start, n.inner, '', '', n))
            return
        if n.tag in BLOCK and n.end is not None and t.text(n).strip() and re.search(r'[A-Za-z]{2}', html.unescape(t.text(n))):
            r = to_text(t, n)
            if r and r[1].strip() and len(r[1]) < 900:
                out.append(('text', 't' + key_of(r[1]), r[1], n.inner, n.end, r[0], r[2], n))
                return
        for k in n.kids:
            walk(k)
    walk(t.root)
    return out


def body_of(src):
    m = re.search(r'<main\b', src)
    e = src.rfind('</main>')
    return (m.start(), e) if m and e > 0 else (0, len(src))


def fields(src):
    """what the admin page shows for a page: every editable text and picture once, with the part of the page it is in"""
    a, b = body_of(src)
    out, seen = [], set()
    for kind, key, val, s, e, pre, suf, n in pieces(src[a:b]):
        if key in seen:
            continue
        seen.add(key)
        sec = n
        while sec is not None and sec.tag not in ('section', 'aside', 'footer', '#'):
            sec = sec.parent
        sid = (sec.attrs.get('id') or (sec.attrs.get('class') or '').split(' ')[0]) if sec is not None and sec.tag != '#' else ''
        out.append({'k': key, 'type': kind, 'v': val, 'part': sid, 'tag': n.tag, 'alt': n.attrs.get('alt', '') if kind == 'image' else ''})
    return out


def apply(src, texts, images):
    """the page with the owner's words and pictures in it"""
    if not texts and not images:
        return src
    a, b = body_of(src)
    body, last, out = src[a:b], 0, ''
    for kind, key, val, s, e, pre, suf, n in pieces(body):
        if kind == 'text' and texts.get(key) and texts[key] != val:
            out += body[last:s] + pre + to_html(texts[key]) + suf
            last = e
        elif kind == 'image' and images.get(key):
            tag = re.sub(r'\ssrcset="[^"]*"', '', body[s:e])
            tag = re.sub(r'src="[^"]*"', lambda m: f'src="{html.escape(images[key])}?w=1600&amp;fit=max&amp;auto=format"', tag, count=1)
            out += body[last:s] + tag
            last = e
    return src[:a] + out + body[last:] + src[b:]
