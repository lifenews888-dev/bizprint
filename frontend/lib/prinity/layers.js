/* eslint-disable */
// Prinity-ийн загварын хөдөлгүүр (prinity/src) — bizprint.mn-д хуулав. Засвар хийвэл Prinity-д ч тусгана.
import { drawIcon } from './iconlib.js';
import { drawCode } from './codes.js';
// Хэрэглэгчийн нэмсэн давхаргууд (Canva горим): текст, дүрс, зураг. Загварын дээр дарааллаар зурагдана.
// bizprint.mn: Prinity нь Windows-ын фонтоор зурдаг — вэбэд бүх төхөөрөмж дээр адилхан гарахын тулд
// монгол кирилл (Ө, Ү) бүрэн дэмждэг Google фонтоор орлуулна (webfonts.js ачаална). Хэмжилт, зурах хоёр ижил фонтыг ашиглана.
import { webFamily } from './webfonts.js';
const FONT = '"Inter", "Roboto", sans-serif';
const HEAVY = '"Montserrat", "Inter", sans-serif';
const imgs = new Map();
export function layerImage(src) {
  if (!src) return null;
  let e = imgs.get(src);
  if (!e) { const im = new Image(); if (/^pmedia:/.test(src)) im.crossOrigin = 'anonymous'; e = { im, ready: new Promise((r) => { im.onload = r; im.onerror = r; }) }; im.src = src; imgs.set(src, e); }
  return e.im.complete && e.im.naturalWidth ? e.im : null;
}
// бичлэг давхаргын <video> (нэг эх сурвалжид нэг элемент)
const videos = new Map();
export function layerVideo(src) {
  if (!src) return null;
  let v = videos.get(src);
  if (!v) {
    v = document.createElement('video');
    v.crossOrigin = 'anonymous'; v.preload = 'auto'; v.playsInline = true; v.muted = true; v.src = src;
    v.ready = new Promise((r) => { v.addEventListener('loadeddata', r, { once: true }); v.addEventListener('error', r, { once: true }); });
    videos.set(src, v);
  }
  return v;
}
// ---- ухаалаг тасдалт: хүрээнд (fit:'cover') зураг тавихад царай/толгойг тасдахгүйгээр байрлуулна ----
// FOCUS: src → null (царайгүй) | { x0, y0, x1, y1 } (0–1, бүх царай + үс, мөрийг хамарсан хайрцаг)
const FOCUS = new Map(), FPEND = new Map();
export function layerFocus(src) {
  if (!src || FOCUS.has(src) || FPEND.has(src) || /^data:image\/svg/.test(src)) return FOCUS.get(src);
  FPEND.set(src, Promise.resolve([]) /* bizprint: нүүр илрүүлэлтгүй — зургийг төвөөс тайрна */.then((fs) => {
    const ok = (fs || []).filter((f) => f.box.w * f.box.h > 0.0004);
    if (!ok.length) FOCUS.set(src, null);
    else {
      let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
      for (const { box: b } of ok) { x0 = Math.min(x0, b.x - b.w * 0.25); x1 = Math.max(x1, b.x + b.w * 1.25); y0 = Math.min(y0, b.y - b.h * 0.6); y1 = Math.max(y1, b.y + b.h * 1.3); }
      FOCUS.set(src, { x0: Math.max(0, x0), y0: Math.max(0, y0), x1: Math.min(1, x1), y1: Math.min(1, y1), main: ok[0].box });
    }
  }).catch(() => FOCUS.set(src, null)).finally(() => { FPEND.delete(src); try { window.dispatchEvent(new CustomEvent('printy-focus', { detail: src })); } catch { /* */ } }));
  return undefined;
}
// экспорт/хэвлэлийн өмнө: ухаалаг тасдалттай зургуудын царайг олтол хүлээнэ (дээд тал нь ms)
export async function awaitFocus(layers = [], ms = 25000) {
  const ps = (layers || []).filter((l) => l.type === 'image' && l.fit === 'cover' && !l.cman && l.src).map((l) => { layerFocus(l.src); return FPEND.get(l.src); }).filter(Boolean);
  if (ps.length) await Promise.race([Promise.allSettled(ps), new Promise((r) => setTimeout(r, ms))]);
}
// нэг тэнхлэгийн шилжилт: хайрцаг [a,b] (зургийн 0–1) харагдах хэсэгт багтаж, гол цэг want (0–1) байрлалд ойртоно
export function fitAxis(frame, d, a, b, want, center) {
  if (d - frame < 1) return (frame - d) / 2;
  let o = want * frame - center * d; // гол цэгийг want байрлалд
  const lo = frame - b * d, hi = -a * d; // хайрцаг бүтэн харагдах муж (багтвал)
  if (lo <= hi) o = Math.min(hi, Math.max(lo, o)); else o = -a * d; // багтахгүй бол дээд/зүүн ирмэгийг хадгална (толгой)
  return Math.min(0, Math.max(frame - d, o));
}
export const preloadLayers = (layers = [], extra = []) => Promise.all([...(layers || []).filter((l) => l.type === 'image').map((l) => l.src), ...extra].filter(Boolean).map((src) => { layerImage(src); return imgs.get(src)?.ready; }));

// Windows дээр кирилл үсэг дэмждэг фонтууд (queryLocalFonts ажиллавал бүрэн жагсаалтаар нэмэгдэнэ)
export const FONTS = ['Segoe UI', 'Segoe UI Black', 'Arial', 'Arial Black', 'Bahnschrift', 'Calibri', 'Cambria', 'Candara', 'Comic Sans MS', 'Consolas', 'Constantia', 'Corbel', 'Courier New', 'Franklin Gothic Medium', 'Gabriola', 'Georgia', 'Impact', 'Palatino Linotype', 'Segoe Print', 'Segoe Script', 'Sitka Text', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];

function rr(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function wrapText(ctx, text, maxW) {
  const out = [];
  for (const para of String(text ?? '').split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/).filter(Boolean)) { const t = line ? line + ' ' + w : w; if (line && ctx.measureText(t).width > maxW) { out.push(line); line = w; } else line = t; }
    out.push(line);
  }
  return out;
}
const GRADS = { grad: ['#FF6A1A', '#7A2FF0'], sunset: ['#FFD36A', '#FF4D6D'], ocean: ['#2BD2FF', '#2B59FF'], mint: ['#2FB36B', '#B4F0A8'], night: ['#1E1638', '#5B2BB5'] };
export const GRAD_IDS = Object.keys(GRADS);
// дурын шугаман градиент: "lg(#от,#хүртэл,өнцөг)" (CSS-ийн өнцөг, 8 оронтой hex-ээр ил тод байдал)
const LG = /^lg\(\s*(#[0-9a-f]{3,8})\s*,\s*(#[0-9a-f]{3,8})\s*(?:,\s*(-?\d+))?\s*\)$/i;
export const parseLg = (f) => { const m = typeof f === 'string' && f.match(LG); return m ? { a: m[1], b: m[2], deg: m[3] != null ? +m[3] : 135 } : null; };
export const gradCss = (f) => { if (GRADS[f]) return `linear-gradient(135deg,${GRADS[f][0]},${GRADS[f][1]})`; const g = parseLg(f); return g ? `linear-gradient(${g.deg}deg,${g.a},${g.b})` : f; };
function fill(ctx, f, x, y, w, h) {
  if (GRADS[f]) { const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, GRADS[f][0]); g.addColorStop(1, GRADS[f][1]); return g; }
  const lg = parseLg(f);
  if (lg) {
    const a = ((lg.deg - 90) * Math.PI) / 180, cx = x + w / 2, cy = y + h / 2, r = Math.abs((w / 2) * Math.cos(a)) + Math.abs((h / 2) * Math.sin(a));
    const g = ctx.createLinearGradient(cx - Math.cos(a) * r, cy - Math.sin(a) * r, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.addColorStop(0, lg.a); g.addColorStop(1, lg.b); return g;
  }
  return f || '#7A2FF0';
}
// зургийн хэлбэр (mask): circle · arch (нуман) · heart · hex · diamond · blob, эсвэл булантай тэгш өнцөгт
export const MASKS = [['circle', '●', 'Дугуй'], ['arch', '⌂', 'Нуман'], ['heart', '♥', 'Зүрх'], ['hex', '⬢', 'Зургаан өнцөгт'], ['diamond', '◆', 'Ромб'], ['blob', '☁', 'Долгионт']];
export function maskPath(ctx, l, cx, cy) {
  const { x, y, w, h } = l, m = l.mask;
  ctx.beginPath();
  if (m === 'circle') ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, 7);
  else if (m === 'arch') { const r = Math.min(w / 2, h); ctx.moveTo(x, y + h); ctx.lineTo(x, y + r); ctx.arc(cx, y + r, w / 2, Math.PI, 0); ctx.lineTo(x + w, y + h); ctx.closePath(); }
  else if (m === 'heart') shapePath(ctx, { ...l, type: 'heart' }, cx, cy);
  else if (m === 'hex') { for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + (k * Math.PI) / 3; ctx.lineTo(cx + (Math.cos(a) * w) / 2, cy + (Math.sin(a) * h) / 2); } ctx.closePath(); }
  else if (m === 'diamond') { ctx.moveTo(cx, y); ctx.lineTo(x + w, cy); ctx.lineTo(cx, y + h); ctx.lineTo(x, cy); ctx.closePath(); }
  else if (m === 'blob') { const N = 64; for (let k = 0; k <= N; k++) { const a = (k / N) * Math.PI * 2, r = 0.94 + 0.06 * Math.sin(a * 5 + 0.7); ctx.lineTo(cx + (Math.cos(a) * w * r) / 2, cy + (Math.sin(a) * h * r) / 2); } ctx.closePath(); }
  else rr(ctx, x, y, w, h, l.radius || 0);
}
// хоосон зургийн хүрээ (загварт): зураг чирж оруулах эсвэл "Зураг солих"-оор солино
// final (экспорт, хэвлэл): зөвхөн загвар зохиогчийн тавьсан өнгийг үлдээж, тэмдэг/бичгийг зурахгүй
function framePh(ctx, l, cx, cy, final = false) {
  if (final && !l.ph) return;
  ctx.save();
  maskPath(ctx, l, cx, cy); ctx.clip();
  ctx.fillStyle = fill(ctx, l.ph || '#8A84A333', l.x, l.y, l.w, l.h); ctx.fillRect(l.x, l.y, l.w, l.h);
  if (final) { ctx.restore(); return; }
  const s = Math.min(l.w, l.h) * 0.22; ctx.globalAlpha *= 0.55; ctx.fillStyle = l.phInk || '#FFFFFF';
  ctx.beginPath(); ctx.moveTo(cx - s, cy + s * 0.55); ctx.lineTo(cx - s * 0.35, cy - s * 0.25); ctx.lineTo(cx + s * 0.05, cy + s * 0.2); ctx.lineTo(cx + s * 0.4, cy - s * 0.05); ctx.lineTo(cx + s, cy + s * 0.55); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + s * 0.45, cy - s * 0.55, s * 0.2, 0, 7); ctx.fill();
  if (Math.min(l.w, l.h) > 220) { ctx.font = `600 ${Math.round(Math.min(l.w, l.h) * 0.055)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('Зураг чирж оруулна', cx, cy + s * 0.85); }
  ctx.restore();
}
// ---- монгол Ө, Ү үсэг: фонтод байхгүй бол тэр текстийг бүхэлд нь төстэй фонтоор зурна (үсэг холилдохгүй) ----
const MON = /[ӨөҮү]/;
const monCache = new Map();
let GC = null;
export function hasMon(fam) {
  if (!fam || typeof document === 'undefined') return true;
  const c = monCache.get(fam), now = Date.now();
  if (c === true || (c && now - c < 4000)) return c === true;
  GC ||= document.createElement('canvas').getContext('2d');
  const w = (fb) => { GC.font = `400 40px "${fam}", ${fb}`; return GC.measureText('ӨҮөү').width; };
  // үсэг фонтод байвал fallback-аас үл хамааран өргөн нь ижил байна
  const ok = Math.abs(w('monospace') - w('serif')) < 0.5;
  monCache.set(fam, ok ? true : now);
  return ok;
}
const MON_SUB = { Impact: ['Segoe UI', 900], 'Arial Black': ['Segoe UI', 900], 'Franklin Gothic Medium': ['Segoe UI', 700], Gabriola: ['Segoe Script'], 'Comic Sans MS': ['Segoe Print'] };
const SERIF = /Georgia|Cambria|Constantia|Palatino|Times|Sitka|Garamond|Book|Serif|Roman/i;
export function monFamily(fam, weight) {
  const s = MON_SUB[fam];
  const list = s ? [s[0]] : SERIF.test(fam) ? ['Cambria', 'Times New Roman', 'Segoe UI'] : /Script|Print|Hand/i.test(fam) ? ['Segoe Print', 'Segoe UI'] : /Condensed|Bahnschrift|Narrow/i.test(fam) ? ['Bahnschrift', 'Segoe UI'] : ['Segoe UI', 'Arial'];
  const f = list.find(hasMon) || 'Segoe UI';
  return [f, s?.[1] ? Math.max(+weight || 400, s[1]) : weight];
}
export const fontOf = (l) => {
  let fam = l.family, wt = l.weight || 800;
  if (fam) [fam, wt] = webFamily(fam, wt);
  return `${l.italic ? 'italic ' : ''}${wt} ${l.size || 64}px ${fam ? `"${fam}", ${FONT}` : l.font === 'body' ? FONT : HEAVY}`;
};
export const lineH = (l) => (l.size || 64) * (l.lh || 1.18);
// текстийн мөрүүд ба өндөр (зурахгүйгээр)
export function measureText(ctx, l) {
  ctx.save(); ctx.font = fontOf(l); ctx.letterSpacing = `${(l.ls || 0) * (l.size || 64)}px`;
  const lines = wrapText(ctx, l.upper ? String(l.text ?? '').toUpperCase() : l.text, l.w);
  ctx.restore();
  return { lines, h: lines.length * lineH(l) };
}
function shapePath(ctx, l, cx, cy) {
  const { x, y, w, h } = l;
  ctx.beginPath();
  if (l.type === 'ellipse') ctx.ellipse(cx, cy, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (l.type === 'star') { for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2, r = k % 2 ? 0.86 : 1; ctx.lineTo(cx + Math.cos(a) * w / 2 * r, cy + Math.sin(a) * h / 2 * r); } ctx.closePath(); }
  else if (l.type === 'star5') { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * Math.PI * 2, r = k % 2 ? 0.45 : 1; ctx.lineTo(cx + Math.cos(a) * w / 2 * r, cy + Math.sin(a) * h / 2 * r * 1.05 + h * 0.03); } ctx.closePath(); }
  else if (l.type === 'triangle') { ctx.moveTo(cx, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); }
  else if (l.type === 'arrow') { const t = h * 0.32, hw = Math.min(w * 0.5, h * 0.5); ctx.moveTo(x, cy - t / 2); ctx.lineTo(x + w - hw, cy - t / 2); ctx.lineTo(x + w - hw, y); ctx.lineTo(x + w, cy); ctx.lineTo(x + w - hw, y + h); ctx.lineTo(x + w - hw, cy + t / 2); ctx.lineTo(x, cy + t / 2); ctx.closePath(); }
  else if (l.type === 'heart') { ctx.moveTo(cx, y + h * 0.3); ctx.bezierCurveTo(cx, y, x, y, x, y + h * 0.32); ctx.bezierCurveTo(x, y + h * 0.62, cx, y + h * 0.8, cx, y + h); ctx.bezierCurveTo(cx, y + h * 0.8, x + w, y + h * 0.62, x + w, y + h * 0.32); ctx.bezierCurveTo(x + w, y, cx, y, cx, y + h * 0.3); ctx.closePath(); }
  else if (l.type === 'bubble') { const bh = h * 0.8, r = Math.min(w, bh) * 0.22; rr(ctx, x, y, w, bh, r); ctx.moveTo(x + w * 0.22, y + bh - 1); ctx.lineTo(x + w * 0.16, y + h); ctx.lineTo(x + w * 0.4, y + bh - 1); ctx.closePath(); }
  else if (l.type === 'line') rr(ctx, x, y, w, h, h / 2);
  else rr(ctx, x, y, w, h, l.type === 'pill' ? h / 2 : (l.radius ?? 24));
}
export const SHAPES = ['rect', 'pill', 'ellipse', 'star', 'star5', 'triangle', 'arrow', 'heart', 'bubble', 'line'];
const LABEL = { text: 'Текст', rect: 'Тэгш өнцөгт', pill: 'Товч дүрс', ellipse: 'Дугуй', star: 'Тамга', star5: 'Од', triangle: 'Гурвалжин', arrow: 'Сум', heart: 'Зүрх', bubble: 'Ярианы бөмбөлөг', line: 'Зураас', image: 'Зураг', video: 'Бичлэг', code: 'Код' };
export const layerLabel = (l) => l.name || LABEL[l.type] || l.type;
export function imgFilter(fx) {
  if (!fx) return 'none';
  const a = [];
  if (fx.b != null && fx.b !== 100) a.push(`brightness(${fx.b}%)`);
  if (fx.c != null && fx.c !== 100) a.push(`contrast(${fx.c}%)`);
  if (fx.s != null && fx.s !== 100) a.push(`saturate(${fx.s}%)`);
  if (fx.gray) a.push(`grayscale(${fx.gray}%)`);
  if (fx.sepia) a.push(`sepia(${fx.sepia}%)`);
  if (fx.blur) a.push(`blur(${fx.blur}px)`);
  return a.join(' ') || 'none';
}
// ---- хөдөлгөөн (motion): гарах · тасралтгүй · төгсөх ----
export const MOTIONS = [
  ['none', 'Байхгүй'], ['fade', 'Бүдгээс'], ['pop', 'Үсрэх'], ['zoomIn', 'Томроод'], ['zoomOut', 'Жижгэрч'],
  ['up', 'Доороос'], ['down', 'Дээрээс'], ['left', 'Зүүнээс'], ['right', 'Баруунаас'], ['bounce', 'Бөмбөг'],
  ['rotate', 'Эргэж'], ['flip', 'Хөрвөх'], ['wipe', 'Нээгдэх'], ['blur', 'Бүрхэгээс'], ['type', 'Бичигдэх'],
];
export const LOOPS = [['none', 'Байхгүй'], ['pulse', 'Лугшилт'], ['float', 'Хөвөх'], ['shake', 'Чичрэх'], ['swing', 'Савлах'], ['spin', 'Эргэлдэх'], ['blink', 'Анивчих']];
export const EXITS = [['none', 'Байхгүй'], ['fade', 'Бүдгэрэх'], ['down', 'Доош'], ['zoom', 'Жижгэрэх'], ['left', 'Зүүн тийш']];
export const hasMotionLayer = (l) => !!((l.motion && l.motion !== 'none') || (l.mLoop && l.mLoop !== 'none') || (l.mOut && l.mOut !== 'none'));
const eOut = (x) => 1 - Math.pow(1 - x, 3);
const eBack = (x) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const eBounce = (x) => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375; };
// T: хугацаа (сек). ctx-д хувиргалт хийж, { reveal, clip }-ийг буцаана
export function applyMotion(ctx, l, T, opt, cx, cy, h) {
  const legacy = !l.motion && l.scene != null && opt.lt != null && l.anim !== 'none';
  const m = l.motion && l.motion !== 'none' ? l.motion : legacy ? 'legacy' : null;
  const st = l.mIn ?? (legacy ? l.delay || 0.2 : 0.15), d = Math.max(0.05, l.mDur ?? (legacy ? 0.35 : 0.7));
  const p = m ? Math.min(1, Math.max(0, (T - st) / d)) : 1, e = eOut(p);
  let a = 1, tx = 0, ty = 0, sx = 1, sy = 1, rot = 0; const out = {};
  switch (m) {
    case 'legacy': a = p; sx = sy = 0.7 + 0.3 * e; break;
    case 'fade': a = e; break;
    case 'pop': a = Math.min(1, p * 3); sx = sy = Math.max(0.001, eBack(p)); break;
    case 'zoomIn': a = e; sx = sy = 0.4 + 0.6 * e; break;
    case 'zoomOut': a = e; sx = sy = 1.8 - 0.8 * e; break;
    case 'up': a = e; ty = 160 * (1 - e); break;
    case 'down': a = e; ty = -160 * (1 - e); break;
    case 'left': a = e; tx = -260 * (1 - e); break;
    case 'right': a = e; tx = 260 * (1 - e); break;
    case 'bounce': a = Math.min(1, p * 4); ty = -320 * (1 - eBounce(p)); break;
    case 'rotate': a = e; rot = -0.45 * (1 - e); sx = sy = 0.8 + 0.2 * e; break;
    case 'flip': sx = Math.max(0.001, e); a = Math.min(1, p * 2); break;
    case 'wipe': out.clip = e; break;
    case 'blur': a = e; ctx.filter = `blur(${((1 - e) * 18).toFixed(1)}px)`; break;
    case 'type': out.reveal = p; break;
    default: break;
  }
  if (l.mOut && l.mOut !== 'none' && opt.dur) {
    const d2 = l.mOutDur ?? 0.5, q = Math.min(1, Math.max(0, (T - (opt.dur - d2 - 0.05)) / d2)), o = eOut(q);
    if (q > 0) {
      if (l.mOut === 'fade') a *= 1 - o;
      else if (l.mOut === 'down') { ty += 200 * o; a *= 1 - o; }
      else if (l.mOut === 'zoom') { sx *= 1 - 0.7 * o; sy *= 1 - 0.7 * o; a *= 1 - o; }
      else if (l.mOut === 'left') { tx -= 400 * o; a *= 1 - o; }
    }
  }
  if (l.mLoop && l.mLoop !== 'none') {
    const tt = Math.max(0, T - (m ? st + d : 0)) * (l.mSpeed || 1), TAU = Math.PI * 2;
    if (l.mLoop === 'pulse') { const s = 1 + 0.06 * Math.sin(tt * TAU * 1.2); sx *= s; sy *= s; }
    else if (l.mLoop === 'float') ty += -14 * Math.sin(tt * TAU * 0.5);
    else if (l.mLoop === 'shake') { const k = Math.sin(tt * TAU * 0.5) > 0.6 ? 1 : 0; tx += 7 * k * Math.sin(tt * 70); }
    else if (l.mLoop === 'swing') rot += 0.1 * Math.sin(tt * TAU * 0.8);
    else if (l.mLoop === 'spin') rot += tt * TAU * 0.25;
    else if (l.mLoop === 'blink') a *= 0.55 + 0.45 * Math.cos(tt * TAU * 1.2);
  }
  ctx.globalAlpha *= Math.max(0, Math.min(1, a));
  if (tx || ty || sx !== 1 || sy !== 1 || rot) { ctx.translate(cx + tx, cy + ty); if (rot) ctx.rotate(rot); ctx.scale(sx, sy); ctx.translate(-cx, -cy); }
  if (out.clip != null && out.clip < 1) { ctx.beginPath(); ctx.rect(l.x - 60, l.y - 60, (l.w + 120) * out.clip, (h || l.h || 0) + 120); ctx.clip(); }
  return out;
}

// Давхарга бүрийг зурж, хүрээг нь буцаана
// opt.scene: видеоны одоогийн үзэгдэл (l.scene тохируулсан бол зөвхөн тэр үзэгдэлд), opt.lt: үзэгдлийн дотоод хугацаа (гарч ирэх хөдөлгөөн)
export function drawLayers(ctx, layers = [], opt = {}) {
  const boxes = [];
  (layers || []).forEach((l, i) => {
    const off = opt.scene != null && l.scene != null && l.scene !== opt.scene;
    let h = l.h, lines = null;
    if (l.type === 'text') { const m = measureText(ctx, l); lines = m.lines; h = m.h; }
    const box = { id: l.id, kind: 'layer', index: i, label: layerLabel(l), type: l.type, rot: l.rot || 0, lock: !!l.lock, x: l.x, y: l.y, w: l.w, h: h || 40 };
    if (l.hide || off) { boxes.push({ ...box, hidden: !!l.hide, off }); return; }
    ctx.save(); ctx.globalAlpha = l.opacity ?? 1;
    const cx = l.x + l.w / 2, cy = l.y + (h || 0) / 2;
    // хөдөлгөөн: үзэгдэлд хамаарах давхарга үзэгдлийн дотоод хугацаагаар, бусад нь нийт хугацаагаар
    const T = l.scene != null && opt.lt != null ? opt.lt : opt.t;
    const mo = T != null && (hasMotionLayer(l) || (l.scene != null && opt.lt != null && l.anim !== 'none')) ? applyMotion(ctx, l, T, opt, cx, cy, h) : null;
    if (l.rot) { ctx.translate(cx, cy); ctx.rotate((l.rot * Math.PI) / 180); ctx.translate(-cx, -cy); }
    if (l.flipX || l.flipY) { ctx.translate(cx, cy); ctx.scale(l.flipX ? -1 : 1, l.flipY ? -1 : 1); ctx.translate(-cx, -cy); }
    if (l.type === 'text') {
      const size = l.size || 64, LH = lineH(l);
      if (l.bg) { ctx.fillStyle = fill(ctx, l.bg, l.x, l.y, l.w, h); rr(ctx, l.x - size * 0.3, l.y - size * 0.15, l.w + size * 0.6, h + size * 0.3, size * (l.bgR ?? 0.35)); ctx.fill(); }
      ctx.font = fontOf(l); ctx.letterSpacing = `${(l.ls || 0) * size}px`;
      ctx.textBaseline = 'top'; ctx.textAlign = l.align || 'left';
      const ax = l.align === 'center' ? l.x + l.w / 2 : l.align === 'right' ? l.x + l.w : l.x;
      const fx = l.fx || (l.shadow ? 'shadow' : null);
      if (fx === 'shadow') { ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = size * 0.25; ctx.shadowOffsetY = size * 0.06; }
      if (fx === 'lift') { ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowOffsetX = size * 0.06; ctx.shadowOffsetY = size * 0.06; }
      if (fx === 'neon') { ctx.shadowColor = l.color && !GRADS[l.color] ? l.color : '#B48CFF'; ctx.shadowBlur = size * 0.5; }
      const col = fill(ctx, l.color || '#1E1638', l.x, l.y, l.w, h);
      let left = mo?.reveal != null ? Math.floor(lines.join('').length * mo.reveal) : Infinity;
      lines.forEach((t0, k) => {
        if (left <= 0) return;
        const t = left >= t0.length ? t0 : t0.slice(0, left); left -= t0.length;
        const y = l.y + k * LH + (LH - size * 1.18) / 2;
        if (l.stroke || fx === 'hollow') { ctx.save(); ctx.shadowColor = 'transparent'; ctx.lineJoin = 'round'; ctx.strokeStyle = fx === 'hollow' ? col : l.stroke; ctx.lineWidth = fx === 'hollow' ? size * 0.05 : (l.strokeW || 0.12) * size; ctx.strokeText(t, ax, y); ctx.restore(); }
        if (fx !== 'hollow') { ctx.fillStyle = col; ctx.fillText(t, ax, y); }
        if (fx === 'neon') { ctx.save(); ctx.shadowBlur = size * 0.15; ctx.fillStyle = '#fff'; ctx.globalAlpha *= 0.35; ctx.fillText(t, ax, y); ctx.restore(); }
        if (l.underline) { const tw = ctx.measureText(t).width, x0 = l.align === 'center' ? ax - tw / 2 : l.align === 'right' ? ax - tw : ax; ctx.fillStyle = col; ctx.fillRect(x0, y + size * 1.08, tw, Math.max(2, size * 0.06)); }
      });
    } else if (l.type === 'image' || l.type === 'video') {
      const vv = l.type === 'video' ? layerVideo(l.src) : null;
      const im = vv ? (vv.readyState >= 2 && vv.videoWidth ? vv : null) : layerImage(l.src);
      if (!l.src && l.type === 'image') framePh(ctx, l, cx, cy, opt.final);
      if (!im && vv) { ctx.fillStyle = '#1E1638'; ctx.fillRect(l.x, l.y, l.w, l.h); ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.min(l.w, l.h) * 0.12}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('▶ Бичлэг ачаалж байна…', l.x + l.w / 2, l.y + l.h / 2); }
      if (im) {
        const NW = im.videoWidth || im.naturalWidth, NH = im.videoHeight || im.naturalHeight;
        ctx.save();
        if (l.mask || l.radius) { maskPath(ctx, l, cx, cy); ctx.clip(); }
        else if (l.fit === 'cover') { ctx.beginPath(); ctx.rect(l.x, l.y, l.w, l.h); ctx.clip(); }
        ctx.filter = imgFilter(l.fx);
        if (l.fit === 'cover') {
          // тасдалт: cz — томруулалт, ccx/ccy — шилжилт (-1..1)
          const z = l.cz || 1, k = Math.max(l.w / NW, l.h / NH) * z;
          const dw = NW * k, dh = NH * k;
          // гараар тохируулаагүй бол царайг харж автоматаар байрлуулна
          const f = !l.cman && l.type === 'image' ? layerFocus(l.src) : null;
          if (f) {
            const ox = fitAxis(l.w, dw, f.x0, f.x1, 0.5, f.main.x + f.main.w / 2), oy = fitAxis(l.h, dh, f.y0, f.y1, 0.4, f.main.y + f.main.h / 2);
            ctx.drawImage(im, l.x + ox, l.y + oy, dw, dh);
          } else ctx.drawImage(im, l.x + ((l.w - dw) / 2) * (1 + (l.ccx || 0)), l.y + ((l.h - dh) / 2) * (1 + (l.ccy || 0)), dw, dh);
        } else ctx.drawImage(im, l.x, l.y, l.w, l.h);
        ctx.restore();
        if (l.stroke) { ctx.strokeStyle = l.stroke; ctx.lineWidth = l.strokeW || 8; ctx.lineJoin = 'round'; maskPath(ctx, l, cx, cy); ctx.stroke(); }
      }
    } else if (l.type === 'code') {
      drawCode(ctx, l);
    } else if (l.type === 'icon') {
      drawIcon(ctx, l);
    } else {
      const f = l.fill ?? (l.type === 'star' || l.type === 'star5' ? '#FFD36A' : l.type === 'line' ? 'grad' : '#7A2FF0');
      if (l.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10; }
      shapePath(ctx, l, cx, cy);
      if (f !== 'none') { ctx.fillStyle = fill(ctx, f, l.x, l.y, l.w, l.h); ctx.fill(); }
      if (l.stroke) { ctx.shadowColor = 'transparent'; ctx.strokeStyle = fill(ctx, l.stroke, l.x, l.y, l.w, l.h); ctx.lineWidth = l.strokeW || 6; ctx.lineJoin = 'round'; ctx.stroke(); }
    }
    ctx.restore();
    boxes.push(box);
  });
  return boxes;
}

// Хуудасны дэвсгэр (хоосон канвас загвар): өнгө, градиент эсвэл { src } зураг
export function drawPageBg(ctx, w, h, bg = '#FFFFFF') {
  const src = bg && typeof bg === 'object' ? bg.src : null;
  ctx.fillStyle = src ? '#fff' : fill(ctx, bg || '#FFFFFF', 0, 0, w, h); ctx.fillRect(0, 0, w, h);
  if (src) { const im = layerImage(src); if (im) { const k = Math.max(w / im.naturalWidth, h / im.naturalHeight); ctx.drawImage(im, (w - im.naturalWidth * k) / 2, (h - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); } }
}
