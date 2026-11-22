// Franchise page: pins drop onto the map and take turns showing their store; the empty pin leads to the form;
// four pizza boxes open on the reasons; the city you type drops a pin on the little map.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const safe = f => { try { f(); } catch (e) { console.warn('franchise:', e); } };

  safe(() => {   // maps: pins drop when seen, then a slow tour shows one store at a time until someone points at a pin
    $$('.fmap').forEach(map => {
      const pins = $$('.fpin:not(.ghost)', map); let k = -1, tour = 0, held = false;
      const show = i => pins.forEach((p, j) => p.classList.toggle('on', j === i));
      const step = () => { if (held) return; k = (k + 1) % pins.length; show(k); };
      new IntersectionObserver(es => {
        const on = es[0].isIntersecting; if (on) map.classList.add('in');
        clearInterval(tour); if (on && !reduce && !map.classList.contains('fmap-mini')) { tour = setInterval(step, 2400); setTimeout(step, 1500); }
      }, { threshold: .35 }).observe(map);
      pins.forEach((p, i) => {
        p.addEventListener('pointerenter', () => { held = true; show(i); });
        p.addEventListener('pointerleave', () => { held = false; });
        p.addEventListener('focus', () => { held = true; show(i); }); p.addEventListener('blur', () => { held = false; });
        p.addEventListener('click', () => { held = true; show(i); });
      });
    });
    const toForm = () => { const f = $('#register'), inp = $('#fr-form input[name="market"]'); f && f.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); inp && setTimeout(() => inp.focus({ preventScroll: true }), reduce ? 0 : 700); };
    const g = $('#ghost-pin'); g && g.addEventListener('click', toForm);
    const gm = $('#ghost-mini'); gm && gm.addEventListener('click', () => { const inp = $('#fr-form input[name="market"]'); inp && inp.focus(); });
  });

  safe(() => {   // the city you type becomes a pin on the little map
    const inp = $('#fr-form input[name="market"]'), pin = $('#ghost-mini'); if (!inp || !pin) return;
    const label = $('span b', pin); let t = 0, lastCity = '';
    const drop = () => {
      const city = inp.value.trim().replace(/\s+/g, ' ').slice(0, 28);
      if (city === lastCity) return; lastCity = city;
      label.textContent = city ? city + '?' : 'Your city?';
      pin.classList.toggle('mine', !!city); pin.setAttribute('aria-label', city ? `Your pin: ${city}` : 'Your city? Register an interest');
      if (city && !reduce) { pin.classList.remove('drop'); void pin.offsetWidth; pin.classList.add('drop'); }
    };
    inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(drop, 650); });
    inp.addEventListener('change', drop);
    $('#fr-form').addEventListener('reset', () => setTimeout(() => { lastCity = '#'; inp.value = ''; drop(); }, 0));
  });

  safe(() => {   // four pizza boxes: tap one and its lid opens on the reason
    const boxes = $$('.fbox'), texts = $$('#fwhy-text p'); if (!boxes.length) return;
    const open = i => {
      boxes.forEach((b, j) => { b.setAttribute('aria-expanded', j === i ? 'true' : 'false'); b.closest('li').classList.toggle('on', j === i); });
      texts.forEach((p, j) => { p.hidden = j !== i; });
    };
    boxes.forEach((b, i) => b.addEventListener('click', () => open(i)));
    open(-1); texts[0].hidden = false;
    new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); setTimeout(() => open(0), reduce ? 0 : 500); } }, { threshold: .45 }).observe($('.fboxes'));
  });
})();
