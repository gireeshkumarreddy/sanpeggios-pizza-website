// Build-your-own preview card: toppings keep landing on the little pizza while it is on screen; the card opens build.html.
(() => {
  const cards = document.querySelectorAll('.tz'); if (!cards.length) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KINDS = [['pepperoni', 4, 7, .135], ['mushroom', 3, 5, .125], ['olive', 4, 7, .07], ['pepper', 3, 5, .15], ['basil', 4, 4, .12]];
  cards.forEach(card => {
    const layer = card.querySelector('.tz-layer'), n = card.querySelector('.tz-n'), price = card.querySelector('.tz-price');
    let step = 0, timer = 0, live = false, seed = 9;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const show = k => { n.textContent = k; price.textContent = '$' + ((+price.dataset.base || 14.49) + k * (+price.dataset.top || 2.25)).toFixed(2); if (!reduce) price.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }); };
    const drop = ([file, variants, count, size]) => {
      for (let i = 0; i < count; i++) {
        const r = 36 * Math.sqrt(rnd()), a = rnd() * 6.283, el = new Image();
        el.src = `assets/img/toppings/${file}-${i % variants + 1}.webp`; el.alt = '';
        el.style.cssText = `left:${(50 + r * Math.cos(a)).toFixed(1)}%;top:${(50 + r * Math.sin(a)).toFixed(1)}%;width:${size * 100}%;--r0:${(rnd() * 360) | 0}deg;--r1:${(rnd() * 360) | 0}deg;--dl:${i * 60}ms`;
        layer.append(el);
      }
    };
    const tick = () => {
      if (!live) return;
      if (step < KINDS.length) { drop(KINDS[step]); step++; show(step); timer = setTimeout(tick, 1200); }
      else { [...layer.children].forEach(el => { el.classList.add('out'); setTimeout(() => el.remove(), 340); }); step = 0; show(0); timer = setTimeout(tick, 900); }
    };
    if (reduce) { KINDS.slice(0, 3).forEach(drop); show(3); return; }
    new IntersectionObserver(es => { live = es[0].isIntersecting; clearTimeout(timer); if (live) timer = setTimeout(tick, 350); }, { threshold: .3 }).observe(card);
    card.addEventListener('pointermove', e => { const r = card.getBoundingClientRect(); card.style.setProperty('--mx', (e.clientX - r.left) + 'px'); card.style.setProperty('--my', (e.clientY - r.top) + 'px'); });
  });
})();
