// "How we make it": four short videos that play one after another as a single story.
// Tap or click a step to jump to it, drag across the playing video to scrub, hold it for slow motion, arrows and space on the keyboard.
(() => {
  'use strict';
  const reel = document.getElementById('reel'); if (!reel) return;
  const panels = [...reel.querySelectorAll('.r-panel')], vids = panels.map(p => p.querySelector('video'));
  const segs = [...document.querySelectorAll('#r-segs .r-seg')], bars = segs.map(s => s.querySelector('i'));
  const playBtn = document.getElementById('r-play'), flash = reel.querySelector('.r-flash');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const small = () => document.documentElement.clientWidth < 760;
  let active = 0, inView = false, loaded = false, paused = reduce, raf = 0, gesture = null;

  const badges = panels.map(p => { const b = document.createElement('span'); b.className = 'r-badge'; p.append(b); return b; });
  const badge = (txt) => { badges.forEach((b, k) => { b.textContent = txt; b.classList.toggle('show', !!txt && k === active); }); };

  // each clip is small (0.3-1.3 MB), so it is fetched whole and played from memory: scrubbing is then instant
  // and works on any server, including ones that cannot send part of a file
  async function load() {
    if (loaded) return; loaded = true;
    const order = vids.map((_, k) => (active + k) % vids.length);
    for (const k of order) {
      const v = vids[k], url = small() ? v.dataset.m : v.dataset.d;
      try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); v.src = URL.createObjectURL(await r.blob()); }
      catch (e) { v.src = url; }
      v.preload = 'auto';
      if (k === active) play();
    }
  }
  function play() { const v = vids[active]; if (!inView || paused || !v.src) return; v.playbackRate = 1; const p = v.play(); if (p) p.catch(() => {}); }
  function syncButton() { playBtn.textContent = paused ? 'Play' : 'Pause'; playBtn.setAttribute('aria-pressed', paused); }
  function setActive(i, fromUser) {
    const prev = active; active = (i + panels.length) % panels.length;
    panels.forEach((p, k) => p.classList.toggle('on', k === active));
    segs.forEach((s, k) => s.setAttribute('aria-selected', k === active));
    vids.forEach((v, k) => { if (k !== active) { v.pause(); if (k !== prev || fromUser) try { v.currentTime = 0; } catch (_) {} } });
    bars.forEach((b, k) => { if (k !== active) b.style.transform = `scaleX(${k < active ? 1 : 0})`; });
    const v = vids[active]; v.preload = 'auto';
    try { v.currentTime = 0; } catch (_) {}
    if (fromUser && paused && !reduce) { paused = false; syncButton(); }
    badge(''); play(); kick();
    if (fromUser && flash) { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }
  }
  // when one step ends the next one plays; after the last, the story starts again
  vids.forEach((v, k) => v.addEventListener('ended', () => { if (k === active && !gesture) setActive(active + 1); }));

  function tick() {
    raf = 0; const v = vids[active];
    if (v.duration) bars[active].style.transform = `scaleX(${Math.min(1, v.currentTime / v.duration)})`;
    if (inView) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf && inView) raf = requestAnimationFrame(tick); };

  new IntersectionObserver(es => {
    const e = es[0];
    if (e.isIntersecting && !loaded) load();
    inView = e.intersectionRatio > .35;
    if (inView) { play(); kick(); } else vids.forEach(v => v.pause());
  }, { threshold: [0, .35, .6], rootMargin: '400px 0px 400px 0px' }).observe(reel);

  // steps along the top
  segs.forEach((s, k) => s.addEventListener('click', () => setActive(k, true)));
  playBtn.addEventListener('click', () => { paused = !paused; syncButton(); paused ? vids[active].pause() : play(); });
  syncButton();

  // pointer: a tap on another step opens it; on the playing step a tap pauses, a sideways drag scrubs, a hold plays in slow motion
  panels.forEach((p, k) => {
    p.addEventListener('pointerdown', e => {
      if (e.button > 0) return;
      if (k !== active) { gesture = { k, x: e.clientX, y: e.clientY, other: true }; return; }
      const v = vids[active];
      gesture = { k, x: e.clientX, y: e.clientY, t0: v.currentTime || 0, mode: 'tap', id: e.pointerId, w: p.clientWidth };
      gesture.hold = setTimeout(() => { if (gesture && gesture.mode === 'tap') { gesture.mode = 'slow'; v.playbackRate = .25; if (v.paused && loaded) v.play().catch(() => {}); badge('Slow motion'); p.classList.add('held'); } }, 260);
    });
    p.addEventListener('pointermove', e => {
      const g = gesture; if (!g || g.other || g.k !== k) return;
      const dx = e.clientX - g.x, dy = e.clientY - g.y;
      if (g.mode === 'tap' && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) {
        clearTimeout(g.hold); g.mode = 'scrub'; vids[k].pause(); badge('Scrubbing'); p.classList.add('held');
        try { p.setPointerCapture(g.id); } catch (_) {}
      }
      if (g.mode === 'tap' && Math.abs(dy) > 12) { clearTimeout(g.hold); gesture = null; return; }   // a vertical swipe on a phone is a scroll
      if (g.mode === 'scrub') {
        const v = vids[k], d = v.duration || 5;
        const t = Math.max(0, Math.min(d - .05, g.t0 + dx / g.w * d * 1.4));
        try { v.currentTime = t; } catch (_) {}
        bars[k].style.transform = `scaleX(${t / d})`;
      }
    });
    const end = e => {
      const g = gesture; gesture = null; if (!g || g.k !== k) return;
      if (g.other) { if (e.type === 'pointerup' && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 12) setActive(k, true); return; }
      clearTimeout(g.hold); p.classList.remove('held'); badge('');
      const v = vids[k];
      if (g.mode === 'slow') { v.playbackRate = 1; if (paused) v.pause(); }
      else if (g.mode === 'scrub') { if (!paused) play(); }
      else if (e.type === 'pointerup') {
        paused = !paused; syncButton(); paused ? v.pause() : play();
        if (flash) { const r = reel.getBoundingClientRect(); flash.style.setProperty('--fx', (e.clientX - r.left) + 'px'); flash.style.setProperty('--fy', (e.clientY - r.top) + 'px'); flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); }
      }
    };
    p.addEventListener('pointerup', end); p.addEventListener('pointercancel', end);
    // on a desktop, pointing at a closed step lets it move a little, as a preview
    if (fine) {
      p.addEventListener('pointerenter', () => { if (k === active || !loaded) return; const v = vids[k]; v.playbackRate = .6; v.play().catch(() => {}); });
      p.addEventListener('pointerleave', () => { if (k === active) return; vids[k].pause(); });
    }
  });

  reel.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); setActive(active + 1, true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setActive(active - 1, true); }
    else if (e.key === ' ' || e.key === 'k') { e.preventDefault(); playBtn.click(); }
  });
  segs.forEach((s, k) => s.setAttribute('aria-selected', k === active));
  window.__reel = { setActive: k => setActive(k, true), get active() { return active; }, get g() { return gesture && { ...gesture, hold: undefined }; }, vids };
})();
