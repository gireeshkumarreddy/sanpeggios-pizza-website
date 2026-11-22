// Sitewide fades: every block of content fades in as it scrolls into view, and pages fade into each other.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  root.classList.add('fx');

  const PICK = 'main h1, main h2, main h3, main h4, main p, main li, main figure, main img, main video, main picture, main form, main label, main .pill, main .card, main .chip, main table, main blockquote, main dl, main canvas, main button,'
    + ' .foot h2, .foot h3, .foot p, .foot li, .foot img, .foot .pill';
  const SKIP = '.hero, .rv, [data-nofade], header.bar, .intro, img.rise';
  const TEXT = /^(H1|H2|H3|H4|P|LABEL)$/;

  const io = new IntersectionObserver(es => {
    const hits = es.filter(e => e.isIntersecting).map(e => e.target);
    hits.sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1);
    hits.forEach((el, i) => {
      io.unobserve(el);
      el.style.setProperty('--fdd', Math.min(i, 8) * 55 + 'ms');
      el.classList.remove('fd');
      el.classList.add(el.dataset.fd === 'up' ? 'fdup' : 'fdin');
    });
  }, { rootMargin: '0px 0px -4% 0px' });

  const done = e => {
    const el = e.target;
    if ((e.animationName === 'fxIn' || e.animationName === 'fxUp') && el.dataset.fd) {
      el.classList.remove('fdin', 'fdup'); el.style.removeProperty('--fdd'); delete el.dataset.fd;
    }
  };
  addEventListener('animationend', done, true);
  addEventListener('animationcancel', done, true);

  const scan = () => {
    document.querySelectorAll(PICK).forEach(el => {
      if (el.dataset.fd || el.closest(SKIP) || el.parentElement.closest('[data-fd]')) return;
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed') return;
      el.dataset.fd = TEXT.test(el.tagName) && cs.translate === 'none' ? 'up' : 'in';
      el.classList.add('fd');
      io.observe(el);
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();

  // page to page: fade out, then go
  addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.protocol.indexOf('http') !== 0) return;
    if (u.pathname === location.pathname && u.search === location.search) return;
    e.preventDefault();
    root.classList.add('leaving');
    setTimeout(() => { location.href = u.href; }, 340);
  });
  addEventListener('pageshow', e => { if (e.persisted) root.classList.remove('leaving'); });
})();
