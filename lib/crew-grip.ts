/* The chefs hold on with their hands, as they hold the sign in the logo. Wherever a chef stands behind an edge (the tab bar,
   a toast, the top of a sheet, the tracker's counter), its hands grip that edge, drawn in front of it, so they always show.
   The hand is the one from the logo drawing (/assets/sprites/hand-L.webp), mirrored for the other side. */

const HAND = { w: 96, h: 83 };
type Mode = 'pop' | 'peek' | 'scene';
// where each hand sits along the edge, in the logo drawing's coordinates: a chef popped up (its lowest quarter behind the edge),
// one peeking (only the hat and eyes over it: the hands beside the face) and one in the tracker's scene. The middle chef has one
// free hand, the other holds the peel up.
const GRIP: Record<string, Record<Mode, number[]>> = {
  L: { pop: [446, 742], peek: [496, 726], scene: [441, 742] },
  M: { pop: [663], peek: [716], scene: [661] },
  R: { pop: [912, 1162], peek: [984, 1216], scene: [915, 1162] },
};

function grip(c: string) {
  const g = document.createElement('div'); g.className = `cf-grip grip-${c}`; g.setAttribute('aria-hidden', 'true');
  GRIP[c].pop.forEach((_, i) => { const im = new Image(); im.src = '/assets/sprites/hand-L.webp'; im.alt = ''; im.draggable = false; im.decoding = 'async'; if (i) im.className = 'r'; g.append(im); });
  return g;
}
function lay(g: HTMLElement, c: string, bx: number, k: number, mode: Mode) {
  const w = HAND.w * k, h = HAND.h * k;
  [...g.children].forEach((im, i) => Object.assign((im as HTMLElement).style, { left: ((GRIP[c][mode][i] - bx) * k - w / 2).toFixed(1) + 'px', bottom: (-h * .5).toFixed(1) + 'px', width: w.toFixed(1) + 'px', height: h.toFixed(1) + 'px' }));
}

// a chef in a scene of the page (the order tracker): the hands go inside it, on the counter line
export function sceneGrip(el: HTMLElement, c: string, box: number[], k: number) {
  const g = grip(c); g.classList.add('up'); lay(g, c, box[0], k, 'scene'); el.append(g); return g;
}

// the chefs that pop up: their hands live in a layer in front of what they stand behind, kept in step with the chefs
// (place, pop, peek, duck, flip). Returns stop().
export function startGrips(layer: HTMLElement, chefs: Record<string, HTMLElement>, box: (c: string) => number[]) {
  const front = document.createElement('div'); front.id = 'crew-hands'; front.setAttribute('aria-hidden', 'true');
  const g: Record<string, HTMLElement> = {};
  for (const c of Object.keys(chefs)) { g[c] = grip(c); front.append(g[c]); }
  layer.after(front);
  const syncLayer = () => {
    front.style.bottom = layer.style.bottom;
    front.style.zIndex = layer.dataset.f || String((+layer.style.zIndex || 60) + 2);
    front.classList.toggle('in-pic', layer.classList.contains('in-pic'));
    front.classList.toggle('edge', (parseFloat(layer.style.bottom) || 0) < 4);   // the bottom of the window: the whole hand shows
  };
  const sync = (c: string) => {
    const el = chefs[c], gc = g[c], cl = el.classList, up = (cl.contains('is-pop') || cl.contains('is-peek')) && !cl.contains('is-hide');
    const k = parseFloat(el.style.getPropertyValue('--k')) || .2;
    gc.classList.toggle('now', cl.contains('is-gone'));
    gc.style.left = el.style.left; gc.style.width = el.style.width; gc.style.setProperty('--walk', el.style.getPropertyValue('--walk') || '0s');
    lay(gc, c, box(c)[0], k, cl.contains('is-peek') ? 'peek' : 'pop');
    gc.classList.toggle('flip', cl.contains('flip')); gc.classList.toggle('up', up);
  };
  const obs = [new MutationObserver(syncLayer)];
  obs[0].observe(layer, { attributes: true, attributeFilter: ['style', 'class', 'data-f'] });
  for (const c of Object.keys(chefs)) { const o = new MutationObserver(() => sync(c)); o.observe(chefs[c], { attributes: true, attributeFilter: ['class', 'style'] }); obs.push(o); sync(c); }
  syncLayer();
  return () => { obs.forEach(o => o.disconnect()); front.remove(); };
}
