/* eslint-disable */
// Prinity-ийн загварын хөдөлгүүр (prinity/src) — bizprint.mn-д хуулав. Засвар хийвэл Prinity-д ч тусгана.
// ===== ЗАГВАРЫН ЧАНАРЫН ОНОО =====
// Хуудасны гоо зүй, уншигдах байдлыг тоогоор үнэлнэ: хоосон хавтан, том хоосон бүс,
// бичвэрийн хувь, тэнцвэр, ялгарал (WCAG). gen.js-ийн bpAudit ба Дизайн ярианы
// (designchat/designs.js) «шилдгийг сонгох» хоёр үүнийг ашиглана.
//
// Урьд нь bp10k.js-д (Bizprint 10,000 загварын сан) байсан. Сан хасагдсан ч шалгуур нь
// бүх загварт хэрэгтэй тул тусад нь үлдэв.
import { measureText, fontOf } from '../layers.js';
import { SAFE_MM } from './printstd.js';

const PT_MM = 25.4 / 72;
const MC = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;

// брэнд/бичиг хэргийн бүтээгдэхүүн: зургийн хүрээ → лого, монограм, хээ (хоосон зураг үлдэхгүй)
export const ID_CATS = new Set(['business_card', 'letterhead', 'envelope_face', 'certificate', 'voucher', 'loyalty_card', 'ticket', 'product_label', 'hang_tag',
  'round_sticker', 'rect_sticker', 'bookmark', 'notepad', 'table_display']);

// өнгө: #RRGGBB(AA) эсвэл lg(#..,#..) → #RRGGBB (тунгалаг бол null)
const hex7 = (c) => {
  if (typeof c !== 'string') return null;
  const g = c.match(/^lg\(\s*#([0-9a-f]{6})/i); if (g) return `#${g[1].toUpperCase()}`;
  const m = c.match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/i); if (!m || (m[2] && parseInt(m[2], 16) < 0xb0)) return null;
  return `#${m[1].toUpperCase()}`;
};
const hx = (h) => { const n = parseInt(String(h).slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = (h) => { const [r, g, b] = hx(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

// текстийн бодит хүрээ (зэрэгцүүлэлт, хамгийн урт мөрөөр)
export function textBoxOf(l) {
  let w = l.w, h = l.h || 0;
  if (MC && l.text) {
    const m = measureText(MC, l); h = m.h;
    MC.save(); MC.font = fontOf(l); MC.letterSpacing = `${(l.ls || 0) * l.size}px`; w = Math.min(l.w, Math.max(0, ...m.lines.map((t) => MC.measureText(t).width))); MC.restore();
  }
  return { x: l.align === 'center' ? l.x + (l.w - w) / 2 : l.align === 'right' ? l.x + l.w - w : l.x, y: l.y, w, h };
}

// текстийн ард харагдах өнгө (дээрээс доош: дүрс, хээ, зураг, эцэст нь хуудасны дэвсгэр). 'photo' — зураг дээр
export const bgBehind = (layers, i, b, pageBg) => surfBehind(layers, i, b, pageBg).c;
// төсөөтэй: өнгө ба түүнийг өгсөн давхарга — ялгарлыг засахдаа гадаргууг нь хөдөлгөх шаардлагатай
export function surfBehind(layers, i, b, pageBg) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  for (let j = i - 1; j >= 0; j--) {
    const L = layers[j];
    if (!L || L.hide || L.type === 'text' || L.type === 'icon' || L.type === 'code') continue;
    if (cx < L.x || cx > L.x + L.w || cy < L.y || cy > L.y + L.h) continue;
    if (L.type === 'image') {
      if (L.bgc) return { c: L.bgc, l: L };
      if (L.name === 'Лого') continue;
      if (L.src) return { c: 'photo', l: L };
      const c = hex7(L.ph); if (c) return { c, l: L }; continue;
    }
    if (L.type === 'ellipse') { const rx = L.w / 2, ry = L.h / 2; if (((cx - L.x - rx) / rx) ** 2 + ((cy - L.y - ry) / ry) ** 2 > 1) continue; }
    const c = hex7(L.fill); if (c) return { c, l: L };
  }
  return { c: hex7(typeof pageBg === 'string' ? pageBg : '') || '#FFFFFF', l: null };
}

// уншигдахуйц байдлын доод харьцаа: том гарчиг 3, бусад 4.5 (WCAG AA)
export const needContrast = (l, k) => (l.size >= 18 * PT_MM * k || (l.weight >= 700 && l.size >= 14 * PT_MM * k) ? 3 : 4.5);
export const contrastOf = (a, b) => contrast(hex7(a) || '#000000', hex7(b) || '#FFFFFF');

// ---- гоо зүйн оноо: хоосон хавтан, хоосон бүс, бичвэрийн хувь, тэнцвэр, ялгарал ----
// p: хуудас { layers, bg }, W×H (1080 суурь), k: px/мм, idc: брэнд/бичиг хэргийн ангилал
export function designScore(p, H, k, idc, ell = false) {
  const W = 1080, SAFE = SAFE_MM * k, PA = W * H, cols = 24, rows = Math.max(8, Math.min(60, Math.round((24 * (H - 2 * SAFE)) / (W - 2 * SAFE))));
  const cw = (W - 2 * SAFE) / cols, ch = (H - 2 * SAFE) / rows, occ = new Uint8Array(cols * rows);
  // дугуй хэлбэрт: тойргоос гадна нүдийг тооцохгүй (2)
  if (ell) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (((c + 0.5) / cols - 0.5) ** 2 + ((r + 0.5) / rows - 0.5) ** 2 > 0.25) occ[r * cols + c] = 2;
  let dead = 0, tArea = 0, minC = 99, lowC = 0, hMax = 0;
  const mark = (b) => {
    const c0 = Math.max(0, Math.floor((b.x - SAFE) / cw)), c1 = Math.min(cols - 1, Math.floor((b.x + b.w - SAFE) / cw)), r0 = Math.max(0, Math.floor((b.y - SAFE) / ch)), r1 = Math.min(rows - 1, Math.floor((b.y + b.h - SAFE) / ch));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!occ[r * cols + c]) occ[r * cols + c] = 1;
  };
  p.layers.forEach((l, i) => {
    if (l.hide || l.name === 'Дэвсгэр') return;
    if (l.type === 'text') {
      const b = textBoxOf(l); mark(b); tArea += b.w * b.h;
      if (l.name === 'Гарчиг') hMax = Math.max(hMax, l.size);
      const bg = bgBehind(p.layers, i, b, p.bg);
      if (bg !== 'photo') { const c = contrastOf(l.color, bg); minC = Math.min(minC, c); if (c < needContrast(l, k) - 0.05) lowC++; }
      return;
    }
    const A = l.w * l.h;
    if (l.name === 'Лого' || l.name === 'Монограм') hMax = Math.max(hMax, l.h * 0.8); // лого гарчгийн үүрэгтэй
    if (l.type === 'image' && !l.src && l.name === 'Зураг') dead += (A / PA) * (idc ? 1 : 0.25);
    if (l.name === 'Өнгөт хавтан') dead += A / PA;
    if ((l.type === 'rect' || l.type === 'ellipse') && A > PA * 0.4) return;
    mark(l);
  });
  // хамгийн том хоосон (холбоотой) бүс
  const seen = new Uint8Array(cols * rows); let emptyMax = 0, sx = 0, sy = 0, n = 0, tot = 0;
  for (let i = 0; i < occ.length; i++) { if (occ[i] !== 2) tot++; if (occ[i] === 1) { sx += i % cols; sy += Math.floor(i / cols); n++; } }
  for (let i = 0; i < occ.length; i++) {
    if (occ[i] || seen[i]) continue;
    let cnt = 0; const st = [i]; seen[i] = 1;
    while (st.length) { const j = st.pop(); cnt++; const r = Math.floor(j / cols), c = j % cols; for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) { if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue; const q = rr * cols + cc; if (!occ[q] && !seen[q]) { seen[q] = 1; st.push(q); } } }
    emptyMax = Math.max(emptyMax, cnt / tot);
  }
  const bal = n ? Math.hypot((sx / n + 0.5) / cols - 0.5, (sy / n + 0.5) / rows - 0.5) * 2 : 1;
  const cov = tArea / ((W - 2 * SAFE) * (H - 2 * SAFE));
  const score = Math.round(100 - dead * 150 - Math.max(0, emptyMax - 0.4) * 170 - Math.max(0, 0.06 - cov) * 900 - Math.max(0, bal - 0.32) * 90 - lowC * 15 - Math.max(0, 0.06 - hMax / Math.min(W, H)) * 1500);
  return { score, dead: +dead.toFixed(3), emptyMax: +emptyMax.toFixed(3), cov: +cov.toFixed(3), bal: +bal.toFixed(3), head: +(hMax / Math.min(W, H)).toFixed(3), minC: +minC.toFixed(2), lowC };
}
