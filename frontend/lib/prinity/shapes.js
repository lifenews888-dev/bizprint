/* eslint-disable */
// Prinity-ийн загварын хөдөлгүүр (prinity/src) — bizprint.mn-д хуулав. Засвар хийвэл Prinity-д ч тусгана.
// Цаасны хэлбэр (хайчлах шугам): бөөрөнхий булан, дугуй, нуман орой, долгионт ирмэг, тасалбар, шошго, өлгүүр …
// SVG path (evenodd) — канвасын маск, засварлагчийн тасархай шугам, PDF-ийн хайчлах шугамд нэг эх үүсвэр.
export const SHAPES = [
  ['rect', 'Тэгш өнцөгт'], ['round', 'Бөөрөнхий булан'], ['leaf', 'Навч'], ['pill', 'Капсул'], ['ellipse', 'Дугуй / зууван'],
  ['arch', 'Нуман орой'], ['scallop', 'Долгионт ирмэг'], ['ticket', 'Тасалбар'], ['tag', 'Шошго (нүхтэй)'], ['hanger', 'Хаалганы өлгүүр'],
];
const f = (n) => +n.toFixed(2);
const rrect = (w, h, r) => { const [a, b, c, d] = Array.isArray(r) ? r : [r, r, r, r]; return `M${f(a)} 0H${f(w - b)}${b ? `A${f(b)} ${f(b)} 0 0 1 ${f(w)} ${f(b)}` : ''}V${f(h - c)}${c ? `A${f(c)} ${f(c)} 0 0 1 ${f(w - c)} ${f(h)}` : ''}H${f(d)}${d ? `A${f(d)} ${f(d)} 0 0 1 0 ${f(h - d)}` : ''}V${f(a)}${a ? `A${f(a)} ${f(a)} 0 0 1 ${f(a)} 0` : ''}Z`; };
const circle = (cx, cy, r) => `M${f(cx - r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)}A${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)}Z`;
export function shapeD(id, w, h) {
  const m = Math.min(w, h);
  switch (id) {
    case 'round': return rrect(w, h, m * 0.08);
    case 'leaf': return rrect(w, h, [m * 0.24, 0, m * 0.24, 0]);
    case 'pill': return rrect(w, h, m / 2);
    case 'ellipse': return `M0 ${f(h / 2)}A${f(w / 2)} ${f(h / 2)} 0 1 0 ${f(w)} ${f(h / 2)}A${f(w / 2)} ${f(h / 2)} 0 1 0 0 ${f(h / 2)}Z`;
    case 'arch': { const ry = Math.min(w / 2, h * 0.4); return `M0 ${f(h)}V${f(ry)}A${f(w / 2)} ${f(ry)} 0 0 1 ${f(w)} ${f(ry)}V${f(h)}Z`; }
    case 'scallop': {
      const b0 = m * 0.035, n = (len) => Math.max(3, Math.round(len / (b0 * 2))), x0 = b0, y0 = b0, W = w - b0 * 2, H = h - b0 * 2;
      let d = `M${f(x0)} ${f(y0)}`;
      const side = (len, dx, dy) => { const k = n(len), s = len / k, r = s / 2; for (let i = 0; i < k; i++) d += `a${f(r)} ${f(r)} 0 0 1 ${f(dx * s)} ${f(dy * s)}`; };
      side(W, 1, 0); side(H, 0, 1); side(W, -1, 0); side(H, 0, -1);
      return d + 'Z';
    }
    case 'ticket': { const r = Math.min(h * 0.1, w * 0.06); return `M0 0H${f(w)}V${f(h / 2 - r)}A${f(r)} ${f(r)} 0 0 0 ${f(w)} ${f(h / 2 + r)}V${f(h)}H0V${f(h / 2 + r)}A${f(r)} ${f(r)} 0 0 0 0 ${f(h / 2 - r)}Z`; }
    case 'tag': { const c = w * 0.24, r = w * 0.06; return `M${f(c)} 0H${f(w - c)}L${f(w)} ${f(c)}V${f(h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(w - r)} ${f(h)}H${f(r)}A${f(r)} ${f(r)} 0 0 1 0 ${f(h - r)}V${f(c)}Z` + circle(w / 2, c * 0.85, w * 0.065); }
    case 'hanger': { const r = w * 0.05; return rrect(w, h, r) + circle(w / 2, w * 0.3, w * 0.17); }
    default: return `M0 0H${f(w)}V${f(h)}H0Z`;
  }
}
// дээд хэсэгт агуулга оруулахгүй байх зай (нүх, нуман орой)
export function shapeTop(id, w, h) {
  if (id === 'tag') return w * 0.24 * 0.85 + w * 0.065 + w * 0.06;
  if (id === 'hanger') return w * 0.3 + w * 0.17 + w * 0.06;
  if (id === 'arch') return Math.min(w / 2, h * 0.4) * 0.42;
  return 0;
}
// одоогийн хувиргалтын нэгжээр (w×h) хэлбэрээс гадуурхыг тунгалаг болгоно
export function applyShape(ctx, id, w, h) {
  if (!id || id === 'rect') return;
  ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.fillStyle = '#000';
  ctx.fill(new Path2D(shapeD(id, w, h)), 'evenodd'); ctx.restore();
}
