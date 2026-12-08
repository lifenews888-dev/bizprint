/* eslint-disable */
// Prinity-ийн загварын хөдөлгүүр (prinity/src) — bizprint.mn-д хуулав. Засвар хийвэл Prinity-д ч тусгана.
// Загвар үүсгэгч: ангилал × загварчлал × палитр × фонт × бичвэр → засварлах боломжтой давхаргууд (1080 өргөнтэй суурь нэгж).
// Загварчлал бүр хэмжээнд (1:1, 4:5, 9:16, A4, cover, 16:9) өөрөө тохирно. Текстийн өндрийг бодитоор хэмжиж байрлуулна.
import { measureText, fontOf } from '../layers.js';
import { CATS, PALS, GENERAL_PALS, FONTPAIRS } from './data.js';
import { printLayouts } from './print.js';
import { print2Layouts } from './print2.js';
import { shapeTop } from '../shapes.js';
import { SAFE_MM } from './printstd.js';
import { designScore, ID_CATS, surfBehind, textBoxOf, needContrast, contrastOf } from './score.js';

const MC = typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
let seq = 0;
const nid = () => `t${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const alpha = (hex, a) => { if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex; return hex + Math.round(a * 255).toString(16).padStart(2, '0'); };
const solid = (c, fb) => (/^#/.test(c) ? c : fb);
// дэвсгэрийн гэрлийн түвшнээр тод/бараан бичгийн өнгө сонгоно
const lum = (c) => { const m = String(c).match(/#([0-9a-f]{6})/i); if (!m) return 0.3; const n = parseInt(m[1], 16); const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(n >> 16 & 255) + 0.7152 * f(n >> 8 & 255) + 0.0722 * f(n & 255); };
const on = (c) => (lum(c) > 0.42 ? '#111111' : '#FFFFFF');

// ---- барилгын хэсгүүд ----
function mk(g) {
  const { P, F, u } = g;
  const text = (o) => { const l = { id: nid(), type: 'text', align: 'left', lh: 1.15, color: P.ink, ...o }; l.size = Math.round(Math.max(l.size, g.minU || 0) * 10) / 10; l._h = measureText(MC, l).h; return l; };
  // хамгийн ихдээ maxLines мөрөнд багтах хэмжээ
  // хамгийн урт мөр өргөнд багтаж байгаа эсэх (нэг урт үг тасрахгүй тул)
  const widest = (l) => { MC.save(); MC.font = fontOf(l); MC.letterSpacing = `${(l.ls || 0) * l.size}px`; const m = measureText(MC, l); const w = Math.max(...m.lines.map((t) => MC.measureText(t).width)); MC.restore(); return { n: m.lines.length, w }; };
  const fit = (o, max, min, maxLines, maxH = Infinity) => { let s = max; for (; s > min; s *= 0.94) { const l = text({ ...o, size: s }); const r = widest(l); if (r.n <= maxLines && r.w <= l.w * 1.01 && l._h <= maxH) return l; } return text({ ...o, size: min }); };
  const head = (t, x, y, w, max, lines = 3, o = {}) => { const { maxH, ...oo } = o; return fit({ text: t, x, y, w, family: F.h, weight: F.hw, upper: F.up, ls: F.hls || 0, lh: F.up ? 1.0 : 1.06, italic: !!(F.it && o.it), name: 'Гарчиг', ...oo }, max * u * 1.75 * (g.hs || 1), Math.max(28, max * u * 0.45 * (g.hs || 1)), lines, (maxH ?? g.H * 0.42) * (g.hs || 1)); };
  const body = (t, x, y, w, size = 34, o = {}) => text({ text: t, x, y, w, family: F.b, weight: F.bw || 400, size: size * u * 1.22, lh: 1.3, color: P.mute, name: 'Текст', ...o });
  const kick = (t, x, y, w, o = {}) => text({ text: t, x, y, w, family: F.b, weight: 700, size: 30 * u, upper: true, ls: 0.12, color: P.a1, name: 'Шошго', ...o });
  // товч (CTA): дугуй булантай дүрс + төвд текст
  const pill = (t, x, y, o = {}) => {
    if (!t) return { layers: [], h: 0, w: 0 };
    const size = Math.max((o.size || 30) * u * 1.2, g.minU || 0);
    MC.font = `700 ${size}px "${F.b}", "Segoe UI", sans-serif`;
    const tw = MC.measureText(t).width, w = tw + size * 2.2, h = size * 2.2;
    const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
    return { w, h, layers: [
      { id: nid(), type: 'pill', x: x0, y, w, h, fill: o.fill || P.a1, name: 'CTA дэвсгэр', ...(o.shadow ? { shadow: true } : {}) },
      text({ text: t, x: x0, y: y + (h - size * 1.18) / 2, w, size, weight: 700, family: F.b, align: 'center', color: on(o.fill || P.a1), lh: 1.18, name: 'CTA' }),
    ] };
  };
  const photo = (i, x, y, w, h, o = {}) => ({ id: nid(), type: 'image', src: g.ctx.photos?.length ? g.ctx.photos[(i + g.pi) % g.ctx.photos.length] : '', x, y, w, h, fit: 'cover', ph: alpha(solid(P.a2, '#888888'), 0.35), phInk: P.dark ? '#FFFFFF' : solid(P.ink, '#333333'), name: 'Зураг', ...o });
  const rect = (x, y, w, h, fill, o = {}) => ({ id: nid(), type: 'rect', x, y, w, h, fill, radius: 0, name: 'Дүрс', ...o });
  const ell = (x, y, w, h, fill, o = {}) => ({ id: nid(), type: 'ellipse', x, y, w, h, fill, name: 'Дугуй', ...o });
  // лого: брэндийн лого эсвэл нэр
  const logo = (x, y, maxW, onDark, o = {}) => {
    const src = onDark ? g.ctx.logoLight || g.ctx.logo : g.ctx.logo || g.ctx.logoLight;
    const ar = (onDark ? g.ctx.logoLightAR || g.ctx.logoAR : g.ctx.logoAR || g.ctx.logoLightAR) || 3;
    const cap = o.maxH || (g.print ? Math.min(g.W, g.H) * 0.13 : 64 * u);
    const h = Math.min(cap, maxW / ar), w = h * ar;
    const x0 = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
    if (src) return { h, layers: [{ id: nid(), type: 'image', src, x: x0, y, w, h, name: 'Лого' }] };
    // логогүй бол брэндийн нэр: өргөн, өндөрт багтаатал багасна (урт нэр хүрээнээс халихгүй)
    const ls0 = g.print ? cap * 0.6 : 34 * u;
    const t = fit({ text: g.ctx.brandName || 'Брэнд', x: o.align === 'center' ? x - maxW / 2 : o.align === 'right' ? x - maxW : x, y, w: maxW, weight: 900, family: F.h, color: onDark ? '#FFFFFF' : P.ink, align: o.align || 'left', name: 'Лого' }, ls0, Math.max(g.minU || 8, ls0 * 0.25), 1, cap);
    return { h: t._h, layers: [t] };
  };
  const contact = (x, y, w, o = {}) => { const t = [g.ctx.phone, g.ctx.web].filter(Boolean).join('   ·   '); return t ? text({ text: t, x, y, w, size: 26 * u, weight: 600, family: F.b, color: P.mute, name: 'Холбоо барих', ...o }) : null; };
  const shift = (ls, dx, dy) => ls.forEach((l) => { l.x += dx; l.y += dy; });
  const bottom = (ls) => Math.max(...ls.map((l) => l.y + (l._h ?? l.h ?? 0)));
  const fitIn = (ls, top, bot) => { if (!ls.length) return; const y0 = Math.min(...ls.map((l) => l.y)), y1 = bottom(ls); const dy = top + Math.max(0, (bot - top) - (y1 - y0)) / 2 - y0; if (dy > 0) shift(ls, 0, dy); };
  return { text, fit, head, body, kick, pill, photo, rect, ell, logo, contact, shift, bottom, fitIn };
}

// босоо дараалал: [{l | layers, h, gap}] → y-ийг үргэлжлүүлнэ
function stack(items, y0) {
  let y = y0; const out = [];
  for (const it of items) {
    if (!it) continue;
    const ls = it.layers || [it], h = it.h ?? it._h ?? 0, gap = it.gap ?? 0;
    const dy = y - Math.min(...ls.map((l) => l.y));
    ls.forEach((l) => { l.y += dy; out.push(l); });
    y += h + gap;
  }
  return { layers: out, end: y };
}
const G = (l, gap) => (l ? Object.assign(l, { gap }) : null);
const P2 = (p, gap) => (p.layers.length ? { layers: p.layers, h: p.h, gap } : null);

// ---- загварчлалууд ----
export const LAYOUTS = {
  // 1. дээд талд том зураг, доор текст
  heroTop: { name: 'Том зураг', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    if (g.wide) return LAYOUTS.split.f(g, b);
    const ph = H * (g.tall ? 0.52 : 0.5);
    const L = [b.photo(0, 0, 0, W, ph)];
    const lg = b.logo(m, m * 0.7, 260 * u, true); L.push(b.rect(m - 18 * u, m * 0.7 - 12 * u, (lg.layers[0].w || 260 * u) + 36 * u, lg.h + 24 * u, alpha('#FFFFFF', 0.92), { type: 'pill', name: 'Логоны дэвсгэр' }), ...b.logo(m, m * 0.7, 260 * u, false).layers);
    const st = stack([G(b.kick(C.k, m, 0, W - m * 2), 18 * u), G(b.head(C.h, m, 0, W - m * 2, 96, 3), 22 * u), G(C.s && b.body(C.s, m, 0, W - m * 2, 34), 34 * u), P2(b.pill(C.c, m, 0), 0)], ph + m * 0.8);
    const ct = b.contact(m, H - m * 0.6 - 30 * u, W - m * 2);
    b.fitIn(st.layers, ph + m * 0.7, (ct ? ct.y : H) - m * 0.5);
    L.push(...st.layers); if (ct && ct.y > b.bottom(st.layers) + 10) L.push(ct);
    return { bg: P.bg, layers: L };
  } },
  // 2. бүтэн зураг + бараан градиент + доод текст
  overlay: { name: 'Зураг дээр текст', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [b.photo(0, 0, 0, W, H), b.rect(0, H * 0.3, W, H * 0.7, 'lg(#00000000,#000000D9,180)', { name: 'Сүүдэр' })];
    L.push(...b.logo(m, m * 0.8, 260 * u, true).layers);
    const items = [P2(b.pill(C.k, m, 0, { fill: P.a1, size: 24, ink: on(P.a1) }), 22 * u), G(b.head(C.h, m, 0, W - m * 2, g.wide ? 84 : 104, 3, { color: '#FFFFFF' }), 18 * u), G(C.s && b.body(C.s, m, 0, W * (g.wide ? 0.6 : 1) - m * 2, 34, { color: '#FFFFFFD9' }), 30 * u), P2(b.pill(C.c, m, 0, { fill: '#FFFFFF', ink: '#111111' }), 0)];
    const st = stack(items, 0); b.shift(st.layers, 0, H - m - st.end + (st.layers.length ? 0 : 0));
    L.push(...st.layers);
    return { bg: '#111111', layers: L };
  } },
  // 3. хуваасан: өнгөт самбар + зураг
  split: { name: 'Хуваасан', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [];
    if (g.tall || (!g.wide && H > W * 1.1)) {
      const ph = H * 0.48; L.push(b.photo(0, 0, 0, W, ph), b.rect(0, ph - 10 * u, W, 20 * u, P.a1, { name: 'Зураас' }));
      const st = stack([G(b.kick(C.k, m, 0, W - m * 2), 16 * u), G(b.head(C.h, m, 0, W - m * 2, 92, 3), 20 * u), G(C.s && b.body(C.s, m, 0, W - m * 2), 32 * u), P2(b.pill(C.c, m, 0), 0)], ph + m);
      b.fitIn(st.layers, ph + m * 0.7, H - m - 70 * u);
      L.push(...st.layers); if (b.bottom(st.layers) < H - m - 80 * u) L.push(...b.logo(m, H - m - 50 * u, 240 * u, P.dark).layers);
      return { bg: P.bg, layers: L };
    }
    const pw = W * 0.5, tx = m * 0.8, tw = W - pw - tx * 2;
    L.push(b.photo(0, pw, 0, W - pw, H), b.rect(pw - 8 * u, 0, 16 * u, H, P.a1, { name: 'Зураас' }));
    L.push(...b.logo(tx, m * 0.8, 220 * u, P.dark).layers);
    const st = stack([G(b.kick(C.k, tx, 0, tw), 14 * u), G(b.head(C.h, tx, 0, tw, g.wide ? 70 : 80, 4), 18 * u), G(C.s && b.body(C.s, tx, 0, tw, 30), 28 * u), P2(b.pill(C.c, tx, 0, { size: 26 }), 0)], 0);
    b.shift(st.layers, 0, (H - st.end) / 2 + 20 * u); L.push(...st.layers);
    return { bg: P.bg, layers: L };
  } },
  // 4. төвд том бичвэр (зураггүй)
  centerType: { name: 'Төвд бичвэр', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [b.ell(-W * 0.25, -W * 0.25, W * 0.7, W * 0.7, alpha(solid(P.a1, '#FFFFFF'), 0.22), { name: 'Чимэглэл' }), b.ell(W * 0.62, H - W * 0.38, W * 0.62, W * 0.62, alpha(solid(P.a2, '#FFFFFF'), 0.2), { name: 'Чимэглэл' })];
    L.push(...b.logo(W / 2, m * 0.9, 260 * u, P.dark, { align: 'center' }).layers);
    const st = stack([G(b.kick(C.k, m, 0, W - m * 2, { align: 'center' }), 22 * u), G(b.head(C.h, m * 1.2, 0, W - m * 2.4, g.wide ? 88 : 110, 4, { align: 'center' }), 26 * u), G(C.s && b.body(C.s, m * 1.6, 0, W - m * 3.2, 34, { align: 'center' }), 36 * u), P2(b.pill(C.c, W / 2, 0, { align: 'center' }), 0)], 0);
    b.shift(st.layers, 0, (H - st.end) / 2); L.push(...st.layers);
    const ct = b.contact(m, H - m * 0.7 - 30 * u, W - m * 2, { align: 'center' }); if (ct && ct.y > b.bottom(st.layers) + 16 * u) L.push(ct);
    return { bg: P.bg, layers: L };
  } },
  // 5. аварга тоо (хямдрал, огноо)
  bigNumber: { name: 'Том тоо', need: ['n'], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [b.rect(0, 0, W, H * (g.wide ? 1 : 0.62), solid(P.bg2, P.bg), { name: 'Самбар' })];
    L.push(...b.logo(m, m * 0.8, 240 * u, P.dark).layers);
    const nw = g.wide ? W * 0.5 : W - m * 2;
    const num = b.fit({ text: C.n, x: m, y: 0, w: nw, family: FONTPAIRS[1].h, weight: 900, color: P.a1, lh: 0.95, name: 'Тоо', align: g.wide ? 'left' : 'center' }, (g.wide ? 260 : 330) * u, 80 * u, 1);
    if (g.wide) {
      num.y = (H - num._h) / 2; L.push(num);
      const tx = W * 0.56, tw = W - tx - m;
      const st = stack([G(b.kick(C.k, tx, 0, tw), 14 * u), G(b.head(C.h, tx, 0, tw, 70, 3), 18 * u), G(C.s && b.body(C.s, tx, 0, tw, 28), 26 * u), P2(b.pill(C.c, tx, 0, { size: 26 }), 0)], 0);
      b.shift(st.layers, 0, (H - st.end) / 2); L.push(...st.layers);
      return { bg: P.bg, layers: L };
    }
    num.y = H * 0.31 - num._h / 2 + 20 * u; L.push(num);
    L.push({ id: nid(), type: 'star', x: W - m - 190 * u, y: m * 0.6, w: 190 * u, h: 190 * u, fill: P.a2, rot: 12, name: 'Тамга' });
    L.push(b.text({ text: C.k.split(' ').slice(0, 2).join('\n'), x: W - m - 190 * u, y: m * 0.6 + 60 * u, w: 190 * u, size: 24 * u, weight: 800, family: F0(g), align: 'center', color: on(P.a2), rot: 12, lh: 1.1, name: 'Тамга текст' }));
    const st = stack([G(b.head(C.h, m, 0, W - m * 2, 84, 2, { align: 'center' }), 18 * u), G(C.s && b.body(C.s, m * 1.5, 0, W - m * 3, 32, { align: 'center' }), 30 * u), P2(b.pill(C.c, W / 2, 0, { align: 'center' }), 0)], H * 0.62 + m * 0.7);
    L.push(...st.layers);
    return { bg: P.bg, layers: L };
  } },
  // 6. дугуй зураг
  circlePhoto: { name: 'Дугуй зураг', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [];
    if (g.wide) {
      const d = H * 0.78, cx = W * 0.72;
      L.push(b.ell(cx - d * 0.62, H * 0.06, d * 1.1, d * 1.1, alpha(solid(P.a2, '#888888'), 0.25), { name: 'Чимэглэл' }), b.photo(0, cx - d / 2, (H - d) / 2, d, d, { mask: 'circle', stroke: P.a1, strokeW: 14 * u }));
      const tw = W * 0.5 - m;
      L.push(...b.logo(m, m * 0.8, 220 * u, P.dark).layers);
      const st = stack([G(b.kick(C.k, m, 0, tw), 14 * u), G(b.head(C.h, m, 0, tw, 76, 3), 18 * u), G(C.s && b.body(C.s, m, 0, tw, 28), 26 * u), P2(b.pill(C.c, m, 0, { size: 26 }), 0)], 0);
      b.shift(st.layers, 0, (H - st.end) / 2 + 20 * u); L.push(...st.layers);
      return { bg: P.bg, layers: L };
    }
    const d = Math.min(W * (g.tall ? 0.74 : 0.56), H * (g.tall ? 0.42 : 0.38)), py = g.tall ? H * 0.12 : m * 1.3;
    L.push(b.ell(W / 2 - d * 0.35, py - d * 0.12, d * 1.05, d * 1.05, alpha(solid(P.a2, '#888888'), 0.28), { name: 'Чимэглэл' }), b.photo(0, (W - d) / 2, py, d, d, { mask: 'circle', stroke: P.a1, strokeW: 16 * u }));
    L.push(...b.logo(m, m * 0.6, 200 * u, P.dark).layers);
    const st = stack([G(b.kick(C.k, m, 0, W - m * 2, { align: 'center' }), 14 * u), G(b.head(C.h, m, 0, W - m * 2, 84, 2, { align: 'center' }), 16 * u), G(C.s && b.body(C.s, m * 1.4, 0, W - m * 2.8, 30, { align: 'center' }), 28 * u), P2(b.pill(C.c, W / 2, 0, { align: 'center' }), 0)], py + d + m * 0.6);
    b.fitIn(st.layers, py + d + m * 0.5, H - m * 0.8); L.push(...st.layers);
    return { bg: P.bg, layers: L };
  } },
  // 7. хүрээтэй дэгжин
  frame: { name: 'Хүрээтэй', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const i = m * 0.45;
    const L = [b.rect(i, i, W - i * 2, H - i * 2, 'none', { stroke: P.a1, strokeW: 4 * u, name: 'Хүрээ' }), b.rect(i + 14 * u, i + 14 * u, W - (i + 14 * u) * 2, H - (i + 14 * u) * 2, 'none', { stroke: alpha(solid(P.a1, '#888888'), 0.5), strokeW: 2 * u, name: 'Хүрээ' })];
    const hasPh = !g.wide;
    const pw = W * 0.56, ph = g.tall ? H * 0.36 : H * 0.34;
    if (hasPh) L.push(b.photo(0, (W - pw) / 2, m * 1.25, pw, ph, { radius: pw / 2 > ph ? 40 * u : pw / 2 }));
    const y0 = hasPh ? m * 1.25 + ph + m * 0.55 : 0;
    const st = stack([G(b.kick(C.k, m * 1.3, 0, W - m * 2.6, { align: 'center' }), 16 * u), G(b.head(C.h, m * 1.3, 0, W - m * 2.6, g.wide ? 78 : 84, 3, { align: 'center', it: true }), 18 * u), G(b.rect(W / 2 - 50 * u, 0, 100 * u, 4 * u, P.a1, { name: 'Зураас' }), 22 * u), G(C.s && b.body(C.s, m * 1.6, 0, W - m * 3.2, 30, { align: 'center' }), 28 * u), P2(b.pill(C.c, W / 2, 0, { align: 'center', fill: P.ink, ink: on(P.a1) }), 0)], y0);
    st.layers.filter((l) => l.type === 'rect' && l.name === 'Зураас').forEach((l) => { l._h = 4 * u; });
    if (!hasPh) b.shift(st.layers, 0, (H - st.end) / 2); else b.fitIn(st.layers, y0, H - i - 110 * u);
    L.push(...st.layers, ...b.logo(W / 2, H - i - 30 * u - 50 * u, 200 * u, P.dark, { align: 'center' }).layers);
    return { bg: P.bg, layers: L };
  } },
  // 8. налуу тууз
  diagonal: { name: 'Налуу тууз', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const by = H * (g.wide ? 0.52 : 0.56);
    const L = [b.photo(0, 0, 0, W, by + 60 * u)];
    const hd = b.head(C.h, m, 0, W - m * 2, g.wide ? 70 : 88, 2, { color: on(P.a1) });
    const bh = hd._h + 70 * u;
    L.push(b.rect(-W * 0.15, by - bh / 2, W * 1.3, bh, P.a1, { rot: -5, name: 'Тууз' }));
    hd.y = by - hd._h / 2; hd.rot = -5; L.push(hd);
    L.push(...b.logo(m, m * 0.7, 230 * u, true).layers);
    const st = stack([G(b.kick(C.k, m, 0, W - m * 2), 14 * u), G(C.s && b.body(C.s, m, 0, W - m * 2, 32), 28 * u), P2(b.pill(C.c, m, 0, { fill: P.ink, ink: on(P.a1) }), 0)], by + bh / 2 + m * 0.6);
    b.fitIn(st.layers, by + bh / 2 + m * 0.5, H - m); L.push(...st.layers);
    return { bg: P.bg, layers: L };
  } },
  // 9. гурван зурагтай бүтээгдэхүүн
  grid3: { name: 'Гурван зураг', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const gp = 12 * u, L = [];
    const th = g.wide ? H : H * (g.tall ? 0.6 : 0.58);
    if (g.wide) {
      const gw = W * 0.55;
      L.push(b.photo(0, 0, 0, gw * 0.62, H), b.photo(1, gw * 0.62 + gp, 0, gw * 0.38 - gp, H / 2 - gp / 2), b.photo(2, gw * 0.62 + gp, H / 2 + gp / 2, gw * 0.38 - gp, H / 2 - gp / 2));
      const tx = gw + m * 0.7, tw = W - tx - m * 0.7;
      L.push(...b.logo(tx, m * 0.7, 200 * u, P.dark).layers);
      const st = stack([G(b.kick(C.k, tx, 0, tw), 14 * u), G(b.head(C.h, tx, 0, tw, 64, 4), 16 * u), G(C.s && b.body(C.s, tx, 0, tw, 26), 24 * u), P2(b.pill(C.c, tx, 0, { size: 24 }), 0)], 0);
      b.shift(st.layers, 0, (H - st.end) / 2 + 20 * u); L.push(...st.layers);
      return { bg: P.bg, layers: L };
    }
    L.push(b.photo(0, 0, 0, W, th * 0.62), b.photo(1, 0, th * 0.62 + gp, W / 2 - gp / 2, th * 0.38 - gp), b.photo(2, W / 2 + gp / 2, th * 0.62 + gp, W / 2 - gp / 2, th * 0.38 - gp));
    const st = stack([G(b.kick(C.k, m, 0, W - m * 2), 14 * u), G(b.head(C.h, m, 0, W - m * 2, 76, 2, { maxH: (H - th) * 0.45 }), 16 * u), G(C.s && b.body(C.s, m, 0, W - m * 2, 28), 24 * u), P2(b.pill(C.c, m, 0, { size: 26 }), 0)], th + m * 0.6);
    b.fitIn(st.layers, th + m * 0.5, H - m * 0.7); L.push(...st.layers);
    L.push(...b.logo(m, m * 0.6, 200 * u, true).layers);
    return { bg: P.bg, layers: L };
  } },
  // 10. ишлэл
  quote: { name: 'Ишлэл', need: [], tagsAny: ['quote', 'review'], f(g, b) {
    const { W, H, u, m, P, C, cat } = g;
    const rev = cat.tags.includes('review');
    const L = [b.text({ text: '“', x: m * 0.7, y: m * 0.3, w: 300 * u, size: 360 * u, family: 'Georgia', weight: 700, color: alpha(solid(P.a1, '#888888'), 0.9), lh: 1, name: 'Хашилт' })];
    const items = [];
    if (rev) items.push({ layers: [0, 1, 2, 3, 4].map((k) => ({ id: nid(), type: 'star5', x: m + k * 56 * u, y: 0, w: 46 * u, h: 46 * u, fill: P.a1, name: 'Од' })), h: 46 * u, gap: 28 * u });
    else items.push(G(b.kick(C.k, m, 0, W - m * 2), 22 * u));
    items.push(G(b.head(C.h, m, 0, W - m * 2, g.wide ? 60 : 70, 6, { it: true }), 34 * u));
    const st = stack(items, 0);
    b.shift(st.layers, 0, Math.max(m * 2.2, (H - st.end) / 2 - 40 * u)); L.push(...st.layers);
    const ay = b.bottom(st.layers) + 40 * u;
    if (rev) { L.push(b.photo(0, m, ay, 96 * u, 96 * u, { mask: 'circle' })); L.push(b.text({ text: C.a || '', x: m + 120 * u, y: ay + 30 * u, w: W - m * 2 - 120 * u, size: 30 * u, weight: 700, family: F0(g), color: P.ink, name: 'Нэр' })); }
    else { L.push(b.rect(m, ay + 18 * u, 60 * u, 4 * u, P.a1, { name: 'Зураас' })); L.push(b.text({ text: C.a || '', x: m + 80 * u, y: ay, w: W - m * 2, size: 30 * u, weight: 600, family: F0(g), color: P.mute, name: 'Зохиогч' })); }
    L.push(...b.logo(W - m, H - m * 0.7 - 50 * u, 220 * u, P.dark, { align: 'right' }).layers);
    return { bg: P.bg, layers: L };
  } },
  // 11. жагсаалт
  list: { name: 'Жагсаалт', need: ['l'], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [b.rect(0, 0, 18 * u, H, P.a1, { name: 'Зураас' })];
    const side = g.wide;
    const tw = side ? W * 0.56 - m : W - m * 2;
    if (side) L.push(b.photo(0, W * 0.6, m * 0.6, W * 0.4 - m * 0.6, H - m * 1.2, { radius: 28 * u }));
    L.push(...b.logo(m, m * 0.7, 220 * u, P.dark).layers);
    const rows = C.l.map((t, k) => {
      const s = (g.tall ? 40 : 34) * u, d = s * 1.6;
      const dot = b.ell(m, 0, d, d, P.a1, { name: 'Цэг' });
      const num = b.text({ text: String(k + 1), x: m, y: 0, w: d, size: s * 0.8, weight: 800, family: F0(g), align: 'center', color: on(P.a1), name: 'Дугаар' });
      const tx = b.text({ text: t, x: m + d + 22 * u, y: 0, w: tw - d - 22 * u, size: s, weight: 600, family: F0(g), color: P.ink, name: 'Мөр' });
      num.y = (d - num._h) / 2; tx.y = (d - tx._h) / 2;
      return { layers: [dot, num, tx], h: Math.max(d, tx._h), gap: 22 * u };
    });
    const st = stack([G(b.kick(C.k, m, 0, tw), 14 * u), G(b.head(C.h, m, 0, tw, g.wide ? 64 : 80, 3), 34 * u), ...rows, { layers: [], h: 18 * u }, P2(b.pill(C.c, m, 0, { size: 26 }), 0)], 0);
    b.shift(st.layers, 0, Math.max(m * 1.6, (H - st.end) / 2 + 10 * u)); L.push(...st.layers);
    return { bg: P.bg, layers: L };
  } },
  // 12. арга хэмжээ (огнооны тасалбар)
  ticket: { name: 'Огноотой', need: ['d'], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [];
    const top = !g.wide;
    const bw = top ? W - m * 2 : W * 0.3, bh = top ? H * (g.tall ? 0.3 : 0.34) : H - m * 1.4;
    const bx = m, by = top ? m * 1.6 : m * 0.7;
    if (top) L.push(b.photo(0, 0, 0, W, by + bh * 0.62));
    L.push(b.rect(bx, by + (top ? bh * 0.38 : 0), top ? bw * 0.42 : bw, top ? bh * 0.7 : bh, P.a1, { radius: 28 * u, name: 'Огнооны самбар' }));
    const dx = bx, dy = by + (top ? bh * 0.38 : 0), dw = top ? bw * 0.42 : bw, dh = top ? bh * 0.7 : bh;
    const day = b.fit({ text: C.d[0], x: dx, y: 0, w: dw, family: FONTPAIRS[1].h, weight: 900, align: 'center', color: on(P.a1), lh: 1, name: 'Өдөр' }, 190 * u, 60 * u, 1);
    const mon = b.text({ text: C.d[1], x: dx, y: 0, w: dw, size: 34 * u, weight: 700, family: F0(g), align: 'center', color: on(P.a1), name: 'Сар' });
    day.y = dy + (dh - day._h - mon._h - 8 * u) / 2; mon.y = day.y + day._h + 8 * u; L.push(day, mon);
    const tx = top ? m : bx + bw + m * 0.7, tw = W - tx - m;
    const st = stack([G(b.kick(C.k, tx, 0, tw), 14 * u), G(b.head(C.h, tx, 0, tw, g.wide ? 70 : 84, 3), 16 * u), G(C.s && b.body(C.s, tx, 0, tw, 30), 28 * u), P2(b.pill(C.c, tx, 0, { size: 26 }), 0)], top ? dy + dh + m * 0.6 : 0);
    if (!top) b.shift(st.layers, 0, (H - st.end) / 2); else b.fitIn(st.layers, dy + dh + m * 0.5, H - m); L.push(...st.layers);
    L.push(...b.logo(top ? W - m : W - m, top ? m * 0.6 : H - m * 0.6 - 50 * u, 200 * u, top, { align: 'right' }).layers);
    return { bg: P.bg, layers: L };
  } },
  // 13. сэтгүүлийн нүүр
  magazine: { name: 'Сэтгүүл', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [b.photo(0, 0, 0, W, H), b.rect(0, 0, W, H * 0.45, 'lg(#000000A6,#00000000,180)', { name: 'Сүүдэр' }), b.rect(0, H * 0.6, W, H * 0.4, 'lg(#00000000,#000000B3,180)', { name: 'Сүүдэр' })];
    const hd = b.head(C.h, m * 0.7, m * 0.7, W - m * 1.4, g.wide ? 110 : 150, 2, { color: '#FFFFFF', fx: 'shadow', upper: true, lh: 0.98 }); L.push(hd);
    L.push(b.rect(m * 0.7, hd.y + hd._h + 16 * u, 120 * u, 10 * u, P.a1, { name: 'Зураас' }));
    const st = stack([G(b.kick(C.k, m * 0.7, 0, W * 0.7, { color: P.a1 }), 12 * u), G(C.s && b.body(C.s, m * 0.7, 0, W * 0.62, 32, { color: '#FFFFFFE6', weight: 600 }), 0)], 0);
    b.shift(st.layers, 0, H - m * 0.7 - st.end); L.push(...st.layers);
    L.push(...b.logo(W - m * 0.7, H - m * 0.7 - 50 * u, 220 * u, true, { align: 'right' }).layers);
    return { bg: '#111111', layers: L };
  } },
  // 14. минимал
  minimal: { name: 'Минимал', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [];
    L.push(...b.logo(m, m, 200 * u, P.dark).layers);
    const tw = g.wide ? W * 0.55 : W - m * 2.2;
    const st = stack([G(b.rect(m, 0, 70 * u, 4 * u, P.a1, { name: 'Зураас' }), 28 * u), G(b.kick(C.k, m, 0, tw, { color: P.mute, ls: 0.2 }), 18 * u), G(b.head(C.h, m, 0, g.wide ? tw : tw * 0.9, g.wide ? 80 : 96, 4, { weight: Math.min(F0w(g), 700), maxH: g.wide ? H * 0.42 : (H - W * 0.42 - m * 4) * 0.5 }), 24 * u), G(C.s && b.body(C.s, m, 0, tw * 0.9, 30), 0)], 0);
    st.layers[0]._h = 4 * u;
    b.shift(st.layers, 0, g.wide ? (H - st.end) / 2 + 10 * u : m * 2.4); if (!g.wide) b.fitIn(st.layers, m * 2.4, H - m - (g.tall ? W * 0.42 : W * 0.42) - 20 * u); L.push(...st.layers);
    const ps = g.wide ? H * 0.62 : W * 0.42;
    L.push(b.photo(0, W - m - ps, H - m - ps, ps, ps, { radius: 24 * u }));
    const cta = b.pill(C.c, m, H - m - 70 * u, { fill: P.ink, ink: on(P.a1), size: 26 }); if (b.bottom(st.layers) < H - m - 90 * u) L.push(...cta.layers);
    return { bg: P.bg, layers: L };
  } },
  // 15. полароид
  polaroid: { name: 'Полароид', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [b.ell(W * 0.55, -W * 0.1, W * 0.6, W * 0.6, alpha(solid(P.a2, '#888888'), 0.25), { name: 'Чимэглэл' })];
    const tw = g.wide ? W - (H * 0.72) - m * 2.6 : W - m * 2;
    const lg = b.logo(m, m * 0.7, 200 * u, P.dark);
    const st = stack([G(b.head(C.h, m, 0, tw, g.wide ? 74 : 84, 3, { align: g.wide ? 'left' : 'center', maxH: g.wide ? H * 0.4 : H * (g.tall ? 0.22 : 0.17) }), 16 * u), G(C.s && b.body(C.s, m, 0, tw, 30, { align: g.wide ? 'left' : 'center' }), 26 * u), P2(b.pill(C.c, g.wide ? m : W / 2, 0, { align: g.wide ? 'left' : 'center', size: 26 }), 0)], 0);
    // гарчгийн блокийн доор үлдсэн зайд картыг багтаана (давхцахгүй)
    const y0 = m * 0.7 + lg.h + 28 * u;
    let cw, chh, cx, cy;
    if (g.wide) { cw = H * 0.72; chh = cw * 1.12; if (chh > H - m) { chh = H - m; cw = chh / 1.12; } cx = W - m - cw; cy = (H - chh) / 2; b.shift(st.layers, 0, (H - st.end) / 2); }
    else {
      b.shift(st.layers, 0, y0);
      const sEnd = b.bottom(st.layers) + 40 * u, room = H - m * 0.6 - sEnd;
      cw = Math.min(W * (g.tall ? 0.72 : 0.62), room / 1.12 / 1.06); chh = cw * 1.12;
      cx = (W - cw) / 2; cy = sEnd + Math.max(0, (room - chh * 1.06) / 2) + chh * 0.03;
    }
    L.push(b.rect(cx, cy, cw, chh, '#FFFFFF', { radius: 6 * u, rot: 4, shadow: true, name: 'Карт' }), b.photo(0, cx + cw * 0.06, cy + cw * 0.06, cw * 0.88, cw * 0.84, { rot: 4 }));
    L.push(b.text({ text: C.k, x: cx, y: cy + cw * 0.93, w: cw, size: Math.max(22, cw * 0.06), family: 'Segoe Print', weight: 400, align: 'center', color: '#333333', rot: 4, name: 'Гарын бичиг' }));
    L.push(...lg.layers, ...st.layers);
    return { bg: P.bg, layers: L };
  } },
  // 16. өнгөт туузууд + тамга
  stripes: { name: 'Өнгөт тууз', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const th = H * 0.16, bh = H * 0.13;
    const L = [b.rect(0, 0, W, th, P.a1, { name: 'Дээд тууз' }), b.rect(0, H - bh, W, bh, solid(P.bg2, P.ink), { name: 'Доод тууз' })];
    const kk = b.text({ text: C.k, x: m, y: 0, w: W - m * 2, size: 34 * u, weight: 800, family: F0(g), upper: true, ls: 0.08, color: on(P.a1), name: 'Шошго' }); kk.y = (th - kk._h) / 2; L.push(kk);
    const st = stack([G(b.head(C.h, m, 0, W - m * 2 - (C.n ? 200 * u : 0), g.wide ? 74 : 100, 3), 22 * u), G(C.s && b.body(C.s, m, 0, W - m * 2, 32), 30 * u), P2(b.pill(C.c, m, 0, { fill: P.a2, ink: '#FFFFFF' }), 0)], 0);
    b.shift(st.layers, 0, th + (H - th - bh - st.end) / 2); L.push(...st.layers);
    if (C.n) { const s = 230 * u; L.push({ id: nid(), type: 'star', x: W - m - s, y: th - s * 0.35, w: s, h: s, fill: P.a2, rot: -10, name: 'Тамга' }); const nt = b.fit({ text: C.n, x: W - m - s, y: 0, w: s * 0.8, family: FONTPAIRS[1].h, weight: 900, align: 'center', color: '#FFFFFF', rot: -10, lh: 1, name: 'Тамга текст' }, 72 * u, 24 * u, 1); nt.x = W - m - s + s * 0.1; nt.y = th - s * 0.35 + (s - nt._h) / 2; L.push(nt); }
    const lg = b.logo(m, 0, 220 * u, true); b.shift(lg.layers, 0, H - bh + (bh - lg.h) / 2); L.push(...lg.layers);
    const ct = b.contact(W * 0.4, 0, W * 0.6 - m, { align: 'right', color: '#FFFFFFCC' }); if (ct) { ct.y = H - bh + (bh - ct._h) / 2; L.push(ct); }
    return { bg: P.bg, layers: L };
  } },
  // 17. үнийн шошго
  priceTag: { name: 'Үнийн шошго', need: ['n'], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [b.rect(0, H * 0.55, W, H * 0.45, solid(P.bg2, P.bg), { name: 'Самбар' })];
    const pw = g.wide ? H * 0.8 : Math.min(W * (g.tall ? 0.8 : 0.62), (H * (g.tall ? 0.46 : 0.4)) / 0.82), ph = g.wide ? H * 0.8 : pw * 0.82;
    const px = g.wide ? m : (W - pw) / 2, py = g.wide ? H * 0.1 : g.tall ? H * 0.12 : m * 1.1;
    L.push(b.photo(0, px, py, pw, ph, { radius: 32 * u, shadow: true }));
    const s = 210 * u; L.push({ id: nid(), type: 'ellipse', x: px + pw - s * 0.7, y: py - s * 0.3, w: s, h: s, fill: P.a1, name: 'Үнийн дугуй' });
    const nt = b.fit({ text: C.n, x: px + pw - s * 0.7 + s * 0.08, y: 0, w: s * 0.84, family: FONTPAIRS[1].h, weight: 900, align: 'center', color: on(P.a1), lh: 1, name: 'Үнэ' }, 76 * u, 24 * u, 1); nt.y = py - s * 0.3 + (s - nt._h) / 2; L.push(nt);
    const tx = g.wide ? px + pw + m * 0.8 : m, tw = g.wide ? W - tx - m : W - m * 2;
    const st = stack([G(b.kick(C.k, tx, 0, tw, { align: g.wide ? 'left' : 'center' }), 14 * u), G(b.head(C.h, tx, 0, tw, g.wide ? 66 : 78, 2, { align: g.wide ? 'left' : 'center' }), 16 * u), G(C.s && b.body(C.s, tx, 0, tw, 28, { align: g.wide ? 'left' : 'center' }), 26 * u), P2(b.pill(C.c, g.wide ? tx : W / 2, 0, { align: g.wide ? 'left' : 'center', size: 26 }), 0)], g.wide ? 0 : py + ph + m * 0.6);
    if (g.wide) b.shift(st.layers, 0, (H - st.end) / 2); else b.fitIn(st.layers, py + ph + m * 0.5, H - m); L.push(...st.layers);
    L.push(...b.logo(m, m * 0.5, 180 * u, P.dark).layers);
    return { bg: P.bg, layers: L };
  } },
  // 18. мэдэгдэл
  announce: { name: 'Мэдэгдэл', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const bar = 120 * u;
    const L = [b.rect(0, 0, W, bar, P.a1, { name: 'Дээд самбар' })];
    const kk = b.fit({ text: C.k, x: m, y: 0, w: W * 0.62, weight: 800, upper: true, ls: 0.08, family: F0(g), color: on(P.a1), name: 'Шошго' }, 32 * u, 18 * u, 1); kk.y = (bar - kk._h) / 2; L.push(kk);
    const lg = b.logo(W - m, 0, 200 * u, on(P.a1) === '#FFFFFF', { align: 'right' }); b.shift(lg.layers, 0, (bar - lg.h) / 2); L.push(...lg.layers);
    const st = stack([G(b.head(C.h, m, 0, W - m * 2, g.wide ? 76 : 96, 4), 30 * u), G(C.s && b.body(C.s, m, 0, W - m * 2, 36, { color: P.ink }), 36 * u), P2(b.pill(C.c, m, 0), 0)], 0);
    b.shift(st.layers, 0, bar + (H - bar - 110 * u - st.end) / 2); L.push(...st.layers);
    L.push(b.rect(0, H - 100 * u, W, 100 * u, solid(P.bg2, P.bg), { name: 'Доод самбар' }));
    const ct = b.contact(m, 0, W - m * 2, { color: P.ink }); if (ct) { ct.y = H - 100 * u + (100 * u - ct._h) / 2; L.push(ct); }
    return { bg: P.bg, layers: L };
  } },
  // 19. органик бөмбөлгүүд
  blobs: { name: 'Бөмбөлөг', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const L = [b.ell(-W * 0.3, H - W * 0.55, W * 0.9, W * 0.9, solid(P.a1, '#888888'), { opacity: 0.9, name: 'Бөмбөлөг' }), b.ell(W * 0.6, -W * 0.2, W * 0.65, W * 0.65, solid(P.a2, '#888888'), { opacity: 0.85, name: 'Бөмбөлөг' }), b.ell(W * 0.1, H * 0.12, W * 0.18, W * 0.18, solid(P.bg2, '#FFFFFF'), { opacity: 0.8, name: 'Бөмбөлөг' })];
    const d = g.wide ? H * 0.6 : W * 0.46;
    L.push(b.photo(0, g.wide ? W - m - d : W - m - d, g.wide ? (H - d) / 2 : H - m * 0.8 - d, d, d, { mask: 'circle', stroke: '#FFFFFF', strokeW: 12 * u }));
    const tw = g.wide ? W * 0.55 : W - m * 2;
    L.push(...b.logo(m, m * 0.7, 200 * u, P.dark).layers);
    const st = stack([G(b.kick(C.k, m, 0, tw), 14 * u), G(b.head(C.h, m, 0, tw, g.wide ? 80 : 92, 3), 18 * u), G(C.s && b.body(C.s, m, 0, tw * 0.9, 30, { color: P.ink }), 28 * u), P2(b.pill(C.c, m, 0, { fill: P.ink, ink: on(P.a1) }), 0)], 0);
    b.shift(st.layers, 0, g.wide ? (H - st.end) / 2 : m * 2.2); if (!g.wide) b.fitIn(st.layers, m * 2.2, H - d - m * 1.2); L.push(...st.layers);
    return { bg: P.bg, layers: L };
  } },
  // 20. тод өнгөт баннер
  bannerBold: { name: 'Тод баннер', need: [], f(g, b) {
    const { W, H, u, m, P, C } = g;
    const bgc = solid(P.a1, '#111111'), ink = on(bgc);
    const L = [];
    const sh = g.wide ? 0 : H * (g.tall ? 0.4 : 0.3);
    if (sh) L.push(b.photo(0, 0, H - sh, W, sh));
    L.push(...b.logo(m, m * 0.7, 220 * u, ink === '#FFFFFF').layers);
    const st = stack([G(b.kick(C.k, m, 0, W - m * 2, { color: ink }), 18 * u), G(b.head(C.h, m, 0, W - m * 2, g.wide ? 104 : 124, 3, { color: ink, upper: true, lh: 0.98 }), 24 * u), G(C.s && b.body(C.s, m, 0, W * 0.8, 32, { color: alpha(ink, 0.85) }), 30 * u), P2(b.pill(C.c, m, 0, { fill: ink, ink: bgc }), 0)], 0);
    b.fitIn(st.layers, m * 0.7 + 90 * u, H - sh - m * 0.6); L.push(...st.layers);
    return { bg: bgc, layers: L };
  } },
};
for (const [id, l] of Object.entries(printLayouts({ stack, G, P2, alpha, on, solid }))) LAYOUTS[id] = { need: [], ...l };
for (const [id, l] of Object.entries(print2Layouts({ stack, G, P2, alpha, on, solid }))) LAYOUTS[id] = { need: [], ...l };
export const LAYOUT_IDS = Object.keys(LAYOUTS);
const F0 = (g) => g.F.b;
const F0w = (g) => g.F.hw;

// ангилалд тохирох загварчлалууд
const QUOTE_LAYOUTS = ['quote', 'centerType', 'frame', 'minimal', 'blobs', 'announce'];
// хэвлэлийн хэмжээнд (маш өргөн баннер, малгай, аяга, дөрвөлжин урилга) тохирохгүй ерөнхий зохиомжууд
const NO_LAYOUTS = { banner: ['frame', 'diagonal', 'overlay', 'centerType'], apparel: ['stripes', 'priceTag', 'announce', 'centerType', 'diagonal'] };
function layoutsFor(cat) {
  const L = layoutsFor0(cat), no = NO_LAYOUTS[cat.id];
  return no ? L.filter((id) => !no.includes(id)) : L;
}
function layoutsFor0(cat) {
  const c0 = cat.copy[0];
  if (cat.layouts) return cat.layouts;
  if (cat.tags.includes('quote') || cat.tags.includes('review')) return QUOTE_LAYOUTS;
  return LAYOUT_IDS.filter((id) => id !== 'quote' && !LAYOUTS[id].print && (LAYOUTS[id].need.length === 0 || cat.copy.some((c) => LAYOUTS[id].need.every((k) => c[k]))) && !(cat.tags.includes('greet') && ['list', 'priceTag'].includes(id)) && !(id === 'list' && !c0));
}

// ---- загварын жагсаалт (давхаргагүй, хөнгөн) ----
const PER_CAT = 260;
const cache = new Map();
export function specsFor(catId) {
  if (cache.has(catId)) return cache.get(catId);
  const cat = CATS.find((c) => c.id === catId);
  const lays = layoutsFor(cat), pals = [...new Set([...(cat.pal || []), ...GENERAL_PALS])], fonts = FONTPAIRS.map((f) => f.id);
  const out = [], seen = new Set();
  for (let i = 0; out.length < PER_CAT && i < PER_CAT * 30; i++) {
    const ci0 = CATS.indexOf(cat), lay = lays[(i + ci0 * 3) % lays.length], r = Math.floor(i / lays.length);
    const copies = cat.copy.map((c, k) => k).filter((k) => LAYOUTS[lay].need.every((n) => cat.copy[k][n]));
    if (!copies.length) continue;
    const ci = copies[(i + r) % copies.length];
    const pal = pals[(i * 7 + r * 3) % (r < 2 && cat.pal ? cat.pal.length : pals.length)];
    const font = fonts[(i * 5 + r * 7 + (cat.id.length % 4)) % fonts.length];
    const shape = cat.shapes ? cat.shapes[(i + r * 2) % cat.shapes.length] : undefined;
    // cat.vary — зураглалд бодитоор нөлөөлдөг тэнхлэгүүд (заагаагүй бол бүгд)
    const V = { lay, pal, font, ci, shape };
    const key = (cat.vary || ['lay', 'pal', 'font', 'ci']).map((x) => V[x]).join('.'); if (seen.has(key)) continue; seen.add(key);
    out.push({ id: `${cat.id}.${key}${shape ? '.' + shape : ''}`, cat: cat.id, layout: lay, pal, font, ci, pi: i % 3, shape });
  }
  cache.set(catId, out);
  return out;
}
export const TOTAL = () => CATS.reduce((a, c) => a + specsFor(c.id).length, 0);
export const specName = (s) => `${CATS.find((c) => c.id === s.cat)?.name} · ${LAYOUTS[s.layout].name}`;
// ---- хайлт: олон үг (бүгд таарна), том/жижиг үсэг, ө/о ү/у е/э ялгаагүй, латинаар бичсэн («hyamdral», «kofe», «neriin huudas») ----
const fold = (s) => String(s || '').toLowerCase().replace(/ө/g, 'о').replace(/ү/g, 'у').replace(/ё/g, 'е').replace(/е/g, 'э').replace(/й/g, 'и').replace(/[ъь]/g, '');
const LAT2 = [['kh', 'х'], ['sh', 'ш'], ['ch', 'ч'], ['ts', 'ц'], ['ya', 'я'], ['yu', 'ю'], ['yo', 'ё'], ['ye', 'е'], ['ai', 'ай'], ['ei', 'эй'], ['ii', 'ий'], ['oi', 'ой'], ['ui', 'уй']];
const LAT1 = { a: 'а', b: 'б', c: 'ц', d: 'д', e: 'э', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'х', y: 'ы', z: 'з' };
export function latToCyr(w) {
  let out = '', i = 0; const t = String(w || '').toLowerCase();
  while (i < t.length) { const two = LAT2.find(([a]) => t.startsWith(a, i)); if (two) { out += two[1]; i += 2; continue; } out += LAT1[t[i]] ?? t[i]; i++; }
  return out;
}
const hayCache = new Map();
function specHay(c, s) {
  let h = hayCache.get(s.id); if (h) return h;
  const cp = c.copy[s.ci];
  h = fold([c.name, cp?.h, cp?.k, cp?.s, LAYOUTS[s.layout]?.name, PALS[s.pal]?.name].filter(Boolean).join(' '));
  if (hayCache.size > 40000) hayCache.clear();
  hayCache.set(s.id, h); return h;
}
// үг бүрийн хувилбарууд: кирилл (folded) + латин бол галиглал
const qTokens = (t) => t.split(/\s+/).filter(Boolean).map((w) => { const v = [fold(w)]; if (/[a-z]/i.test(w)) v.push(fold(latToCyr(w))); return v; });
export function searchSpecs(q, catId) {
  const t = q.trim().toLowerCase();
  const cats = catId && catId !== 'all' ? CATS.filter((c) => c.id === catId) : CATS;
  const res = [];
  const toks = qTokens(t);
  for (const c of cats) {
    const cn = fold(c.name), catHit = !t || toks.every((v) => v.some((x) => cn.includes(x)));
    for (const s of specsFor(c.id)) {
      if (catHit) { res.push(s); continue; }
      const h = specHay(c, s);
      if (toks.every((v) => v.some((x) => h.includes(x)))) res.push(s);
    }
  }
  // олон үгтэй хайлтад бүгд таарсан загвар алга бол аль нэг үг таарсныг (олон таарсан нь эхэнд) санал болгоно — «хямдрал кофе»
  if (t && !res.length && toks.length > 1) {
    const sc = [];
    for (const c of cats) { const cn = fold(c.name); for (const s of specsFor(c.id)) { const h = `${cn} ${specHay(c, s)}`, n = toks.filter((v) => v.some((x) => h.includes(x))).length; if (n) sc.push([n, s]); } }
    sc.sort((a, b2) => b2[0] - a[0]);
    return sc.map(([, s]) => s);
  }
  // "Бүгд" үед ангиллуудыг ээлжлэн холих (эхний хуудас олон төрлийг харуулна)
  if ((!catId || catId === 'all') && !t) { const by = cats.map((c) => specsFor(c.id)); const mix = []; for (let i = 0; i < PER_CAT; i++) for (const l of by) if (l[i]) mix.push(l[i]); return mix; }
  return res;
}

// брэндийн өнгөнөөс палитр
export function brandPal(brand) {
  const c1 = brand?.color1 || '#FF6A1A', c2 = brand?.color2 || '#7A2FF0';
  return { name: 'Брэнд', bg: '#FFFFFF', bg2: alpha(c2, 0.12).length === 9 ? mixWhite(c2, 0.9) : '#F4F2FA', ink: '#1E1638', mute: '#5B5670', a1: c1, a2: c2 };
}
function mixBlack(hex, k) { const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; const f = (v) => Math.round(v * (1 - k)).toString(16).padStart(2, '0'); return `#${f(r)}${f(g)}${f(b)}`; }
function mixWhite(hex, k) { const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; const f = (v) => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0'); return `#${f(r)}${f(g)}${f(b)}`; }

// ---- загварыг давхаргууд болгох ----
// ctx: { photos: [src], logo, logoAR, logoLight, logoLightAR, brandName, phone, web, brandColors: bool, brand }
// давхцал: текст ↔ текст, эсвэл текстийг дараа зурагдах тунгалаг биш дүрс/зураг/лого дарах
const area = (a) => Math.max(0, a.w) * Math.max(0, a.h);
const inter = (a, b) => ({ w: Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h: Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) });
const textBox = (l) => {
  const h = l._h ?? (MC && l.text ? measureText(MC, l).h : l.h ?? 0);
  let w = l.w;
  if (MC && l.text) { MC.save(); MC.font = fontOf(l); MC.letterSpacing = `${(l.ls || 0) * l.size}px`; const m = measureText(MC, l); w = Math.min(l.w, Math.max(...m.lines.map((t) => MC.measureText(t).width))); MC.restore(); }
  const x = l.align === 'center' ? l.x + (l.w - w) / 2 : l.align === 'right' ? l.x + l.w - w : l.x;
  return { x, y: l.y, w, h };
};
const solidFill = (c) => typeof c === 'string' && !/^#[0-9a-f]{6}[0-9a-c][0-9a-f]$/i.test(c) && !/rgba|transparent/i.test(c);
export function collisions(layers) {
  const L = layers.filter(Boolean), out = [];
  const texts = L.map((l, i) => [l, i]).filter(([l]) => l.type === 'text' && l.text && !(l.opacity < 0.6) && !/Чимэглэл|Усан тэмдэг|Ар тал/.test(l.name || ''));
  const tb = new Map(texts.map(([l]) => [l, textBox(l)]));
  for (let a = 0; a < texts.length; a++) for (let b = a + 1; b < texts.length; b++) {
    const A = tb.get(texts[a][0]), B = tb.get(texts[b][0]), x = inter(A, B);
    if (x.w > 4 && x.h > 4 && area(x) > 0.12 * Math.min(area(A), area(B))) out.push([texts[a][0].name, texts[b][0].name]);
  }
  for (const [t, ti] of texts) {
    const A = tb.get(t);
    L.forEach((l, i) => {
      if (l === t || l.type === 'text') return;
      const block = l.name === 'Лого' || l.type === 'icon' || (i > ti && (l.type === 'image' || ((l.type === 'rect' || l.type === 'pill') && solidFill(l.fill))));
      if (!block) return;
      const x = inter(A, l);
      if (x.w > 4 && x.h > 4 && area(x) > 0.08 * area(A)) out.push([t.name, l.name]);
    });
  }
  return out;
}

// Бага ялгаралтай бичгийг уншигдахуйц болгоно (WCAG AA): ардаах гадаргууг хэмжиж,
// хэрэгцээт харьцаанд хүрэх хамгийн зөөлөн өнгийг сонгоно. Зураг дээрх бичгийг зөвхөн зохиомж шийднэ.
// буцаах: шаардлагатай бол зассан хуудасны дэвсгэр (өөрчлөөгүй бол уг өнгө)
function fixContrast(layers, bg, k, P) {
  const cand = [P.ink, P.mute, '#111111', '#FFFFFF'].filter((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c));
  if (!cand.length) return bg;
  const moved = new Set(); // нэг гадаргууг зөвхөн нэг удаа хөдөлгөнө
  let page = bg;
  layers.forEach((l, i) => {
    if (l.type !== 'text' || !String(l.text ?? '').trim()) return;
    const { c: surf, l: sl } = surfBehind(layers, i, textBoxOf(l), page);
    if (surf === 'photo') return;
    const need = needContrast(l, k), cur = contrastOf(l.color, surf);
    if (cur >= need - 0.05) return;
    const best = (sf) => { let pick = null, far = null; for (const c of cand) { const r = contrastOf(c, sf); if (r >= need && (!pick || r < pick.r)) pick = { c, r }; if (!far || r > far.r) far = { c, r }; } return { pick, far }; };
    const b0 = best(surf);
    if (b0.pick) { l.color = b0.pick.c; return; }
    // гадаргуугийн гэрэлтэлт 0.13–0.25 бүсэд байвал ямар бичгийн өнгө ч AA-д хүрдэггүй —
    // тэгвэл дэвсгэрийн өнгийг өөрийн өнгөндөө хадгалан хамгийн багаар цайруулж / бараантуулна
    const nudge = (c0, cap) => { const up = lum(c0) < 0.179; for (let q = 0.1; q <= cap + 1e-9; q += 0.1) { const sf = up ? mixBlack(c0, q) : mixWhite(c0, q), r = best(sf); if (r.pick) return { sf, c: r.pick.c }; } return null; };
    if (sl && !moved.has(sl) && (sl.type === 'rect' || sl.type === 'pill' || sl.type === 'ellipse') && /^#[0-9a-f]{6}$/i.test(String(sl.fill))) {
      const n = nudge(sl.fill, 0.4);
      if (n) { sl.fill = n.sf; moved.add(sl); l.color = n.c; return; }
    } else if (!sl && /^#[0-9a-f]{6}$/i.test(String(page))) { // гадаргуу нь хуудасны дэвсгэр
      const n = nudge(page, 0.2);
      if (n) { page = n.sf; l.color = n.c; return; }
    }
    if (b0.far && b0.far.r > cur) l.color = b0.far.c;
  });
  return page;
}

export function buildTemplate(spec, size, ctx) {
  const cat = CATS.find((c) => c.id === spec.cat), C = cat.copy[spec.ci];
  // хэлбэрийн нүх / нуман оройн доор агуулгыг байрлуулна
  const Hfull = Math.round((1080 * size.h) / size.w), top = spec.shape ? Math.round(shapeTop(spec.shape, 1080, Hfull)) : 0;
  const W = 1080, H = Hfull - top, r = H / W;
  const P = ctx.brandColors ? brandPal(ctx.brand) : PALS[spec.pal];
  const F0p = FONTPAIRS.find((f) => f.id === spec.font);
  // "Брэнд" горимд брэндийн фонтыг хэрэглэнэ
  const F = ctx.brandColors && ctx.brand?.fontHeading ? { ...F0p, h: ctx.brand.fontHeading, hw: 800, up: false, hls: 0, it: false, b: ctx.brand.fontBody || F0p.b, bw: 400 } : F0p;
  const u = Math.min(1.25, Math.max(0.74, Math.sqrt(W * H) / 1080));
  // хэвлэлийн бодит хэмжээ: mmW — өргөн мм, pt(n) — n пунктын үсгийн хэмжээ (нэгжээр), safe — аюулгүй бүс (тайрах шугамаас 3.2 мм)
  const mmW = size.mm?.[0] || 0, PT = (p) => (mmW ? (p / 2.835) * (1080 / mmW) : p * 3.2), SAFE = mmW ? (SAFE_MM * 1080) / mmW : 0;
  const g = { W, H, u, m: Math.max(72 * Math.min(1.1, u), SAFE * 1.6), P, F, C, cat, ctx, pi: spec.pi || 0, wide: r < 0.8, tall: r > 1.45, print: !!LAYOUTS[spec.layout].print, mmW, pt: PT, safe: SAFE, mm: (v) => (mmW ? (v * 1080) / mmW : v * 4), minU: mmW ? PT(6.5) : 0 };
  // текст канвасаас хальвал гарчгийг багасгаж дахин байрлуулна
  let out, best = null;
  for (let k = 0, hs = 1; k < 7; k++, hs *= 0.87) {
    g.hs = hs; const b = mk(g);
    out = LAYOUTS[spec.layout].f(g, b) || LAYOUTS.split.f(g, b);
    if (LAYOUTS[spec.layout].print) break;
    const over = out.layers.some((l) => l && (l.type === 'text' || l.name === 'CTA дэвсгэр') && !l.rot && (l.y + (l._h ?? l.h ?? 0) > H - 10 * u || l.y < -2));
    const sc = (over ? 100 : 0) + collisions(out.layers).length;
    if (!best || sc < best.sc) best = { out, sc };
    if (!sc) break;
  }
  if (best) out = best.out;
  // хэвлэлд: 6.5 pt-оос жижиг текстийг томруулна (уншигдахуйц доод хэмжээ)
  const minU = mmW ? PT(6.5) : 0;
  const layers = out.layers.filter(Boolean).map((l) => { const { _h, gap, ...rest } = l; if (minU && rest.type === 'text' && (rest.size || 64) < minU) rest.size = Math.round(minU * 10) / 10; return top ? { ...rest, y: rest.y + top } : rest; });
  out.bg = fixContrast(layers, out.bg, mmW ? 1080 / mmW : (3.2 * 72) / 25.4, P);
  const t = { id: spec.id, name: specName(spec), bg: out.bg, layers, shape: spec.shape, spec: { id: spec.id, cat: spec.cat, layout: spec.layout, ci: spec.ci, pal: spec.pal, font: spec.font, pi: spec.pi, shape: spec.shape, bc: !!ctx.brandColors } };
  // хос хуудас: нэрийн хуудасны ар тал, брошурын дотор тал, гарын авлагын дотор хуудас
  const pair = !spec.noPair && cat.pair?.[spec.layout] !== undefined ? cat.pair[spec.layout] : !spec.noPair && cat.pair ? cat.pair['*'] : null;
  if (pair) {
    const other = buildTemplate({ ...spec, layout: pair, noPair: true }, size, ctx);
    const first = cat.pairFirst?.includes(pair);
    const a = { layers, bg: out.bg, name: LAYOUTS[spec.layout].name }, b = { layers: other.layers, bg: other.bg, name: LAYOUTS[pair].name };
    t.pages = first ? [b, a] : [a, b];
    if (first) { t.layers = b.layers; t.bg = b.bg; }
  }
  return t;
}

// ---- Принтигийн стандарт шалгалт (бүх загварт) ----
// эргүүлсэн бичгийн бодит хүрээ (төвийг тойрон) — босоо бичвэрийг хэвтээгээр бодвол хуурмаг алдаа гарна
const rotBox = (b, rot) => {
  if (!rot) return b;
  const a = (rot * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const w = b.w * c + b.h * s, h = b.w * s + b.h * c;
  return { x: b.x + b.w / 2 - w / 2, y: b.y + b.h / 2 - h / 2, w, h };
};
const bpPages = (t) => t.pages || [{ layers: t.layers, bg: t.bg }];
const bpCollide = (t) => bpPages(t).reduce((a, p) => a + collisions(p.layers).length, 0);
// t: buildTemplate-ийн үр дүн, size: SIZES[...] (mm-тэй). Буцаах: [{ k: төрөл, n: давхаргын нэр }]
export function bpAudit(t, size) {
  const mmW = size.mm[0], k = 1080 / mmW, H = (1080 * size.h) / size.w, SAFE = SAFE_MM * k, minPx = (6.5 / 72) * 25.4 * k * 0.98, out = [];
  bpPages(t).forEach((p, pi) => {
    for (const [a, b] of collisions(p.layers)) out.push({ k: 'давхцал', n: `${pi + 1}: ${a} × ${b}`, p: pi });
    for (const l of p.layers) {
      if (l.type === 'text' && l.text) {
        if (l.size < minPx) out.push({ k: 'жижиг текст', n: `${pi + 1}: ${l.name} ${((l.size / k) * 72 / 25.4).toFixed(1)}pt`, p: pi });
        const b = rotBox(textBox(l), l.rot);
        if (b.x < SAFE - 1 || b.y < SAFE - 1 || b.x + b.w > 1080 - SAFE + 1 || b.y + b.h > H - SAFE + 1) out.push({ k: 'аюулгүй бүс', n: `${pi + 1}: ${l.name}`, p: pi });
        if (MC) { MC.save(); MC.font = fontOf(l); MC.letterSpacing = `${(l.ls || 0) * l.size}px`; const w = Math.max(...measureText(MC, l).lines.map((x) => MC.measureText(x).width)); MC.restore(); if (w > l.w * 1.02) out.push({ k: 'хүрээнээс хальсан', n: `${pi + 1}: ${l.name}`, p: pi }); }
      }
      if (l.type === 'image' && l.name === 'Зураг' && Math.min(l.w, l.h) < 10 * k) out.push({ k: 'хэт нарийн зураг', n: `${pi + 1}: ${(l.w / k).toFixed(0)}×${(l.h / k).toFixed(0)}мм`, p: pi });
    }
    // гоо зүй: хоосон хавтан/зураг, том хоосон бүс, бичвэрийн хувь, тэнцвэр, ялгарал (designScore) — BP_SCORE_MIN-оос доош бол хасна
    const sc = designScore(p, H, k, ID_CATS.has(String(t.spec?.cat)), t.shape === 'ellipse');
    if (sc.lowC) out.push({ k: 'бага ялгарал', n: `${pi + 1}: ${sc.lowC} бичвэр (${sc.minC})`, p: pi });
    if (sc.score < BP_SCORE_MIN) out.push({ k: 'гоо зүй', n: `${pi + 1}: оноо ${sc.score} (хоосон ${sc.emptyMax}, бичвэр ${sc.cov}, тэнцвэр ${sc.bal})`, p: pi, score: sc.score });
  });
  return out;
}
// гоо зүйн доод оноо (designScore 0–100)
export const BP_SCORE_MIN = 65;
