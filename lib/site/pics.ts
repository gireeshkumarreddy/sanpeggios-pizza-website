// Every picture comes in several widths, so a phone downloads a small file and a big or sharp screen still gets the full
// one. The site's own pictures have smaller copies beside them (name-480w.webp …, listed in pic-sizes.ts); the ordering
// app's pictures come as name.webp (480 px) and name-l.webp (1200 px); the owner's pictures from the CMS come at any
// width the address asks for (?w=).
//   <img {...pic(src, '(max-width: 899px) 76vw, 560px')} alt="" />   srcset and sizes for an <img> drawn that wide
//   pic(src, sizes, 4 / 3)                                          the same, cut to fill a 4:3 box (object-fit: cover)
//   pic(src, '(max-width: 899px) 90vw, 600px', [1.6, 1.1])          a box whose shape differs with the window
//   fit(src, 600)                                                   the copy for 600 device pixels (a canvas, a script)
import { SIZES } from './pic-sizes';

type Copy = [string, number];
const CMS = [240, 480, 640, 800, 1200];
const split = (src: string) => { const q = src.indexOf('?'); return q < 0 ? [src, ''] : [src.slice(0, q), src.slice(q)]; };
const local = (file: string) => { const m = /^\/?assets\/img\/(.+)$/.exec(file); return m ? m[1] : null; };

// the copies of a picture with their widths, smallest first and the picture itself last (null: it has none)
export function copies(src: string): Copy[] | null {
  const [file, query] = split(src);
  if (file.startsWith('https://cdn.sanity.io/')) {
    const p = new URLSearchParams(query), max = +(p.get('w') || 0), own = /-(\d+)x\d+\.\w+$/.exec(file);
    if (!max) return null;
    // never more than the picture itself: its width is in its name
    const top = own ? Math.min(max, +own[1]) : max;
    return [...CMS.filter(w => w <= top * .9).map(w => { p.set('w', String(w)); return [`${file}?${p}`, w] as Copy; }), [src, top]];
  }
  const rel = local(file); if (!rel) return null;
  const app = /^app\/(.+)-l\.webp$/.exec(rel), s = SIZES[rel];
  if (!app && !s) return null;
  // an ordering-app picture: its 480 px one first, then any copies made for the brand pages
  const list: Copy[] = app ? [[`/assets/img/app/${app[1]}.webp`, 480]] : [], base = '/assets/img/' + rel.replace(/\.\w+$/, '');
  if (s) list.push(...s.slice(2).map(w => [`${base}-${w}w.webp${query}`, w] as Copy));
  return [...list, [`/assets/img/${rel}${query}`, s ? s[0] : 1200]];
}

// width / height of a picture, when it is known (0 when not)
function shape(src: string): number {
  const [file] = split(src), own = /-(\d+)x(\d+)\.\w+$/.exec(file);
  if (file.startsWith('https://cdn.sanity.io/')) return own ? +own[1] / +own[2] : 0;
  const s = SIZES[local(file) || ''];
  return s ? s[0] / s[1] : 0;
}

export function srcSet(src: string): string | undefined {
  const c = copies(src);
  return c ? c.map(([u, w]) => `${u} ${w}w`).join(', ') : undefined;
}

// srcset and sizes for an <img> whose box is `sizes` wide. With `box` (the box's width / height, or one for each part of
// `sizes`) the picture fills the box and is cut to it, so a picture wider than the box is drawn wider than the box by as much.
export function pic(src: string, sizes: string, box?: number | number[]): { srcSet?: string; sizes?: string; src: string } {
  const set = srcSet(src);
  if (!set) return { src };
  const ar = box ? shape(src) : 0;
  if (ar) sizes = sizes.split(',').map((part, i) => {
    const b = Array.isArray(box) ? box[Math.min(i, box.length - 1)] : box!, k = ar / b;
    return k > 1.02 ? part.replace(/([\d.]+)(vw|px)\s*$/, (_, n, u) => `${Math.ceil(+n * k * 10) / 10}${u}`) : part;
  }).join(',');
  return { srcSet: set, sizes, src };
}

// the smallest copy at least `px` device pixels wide (the picture itself when none is)
export function fit(src: string, px: number): string {
  const c = copies(src);
  return c ? (c.find(([, w]) => w >= px) || c[c.length - 1])[0] : src;
}
