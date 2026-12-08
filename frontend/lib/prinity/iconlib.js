/* eslint-disable */
// Prinity-ийн загварын хөдөлгүүр (prinity/src) — bizprint.mn-д хуулав. Засвар хийвэл Prinity-д ч тусгана.
// Вектор икон сан: холбоо барих, сошиал сүлжээ, ерөнхий. 24×24 торонд.
// Сошиал иконууд нь өөрийн өнгөт дэвсгэртэй (бадж), бусад нь нэг өнгийн — давхаргын fill-ээр өнгө солино.
// Хэвлэлд вектороор зурагдана (ямар ч хэмжээнд хурц).

const PHONE = 'M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z';
const MAIL = 'M20 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z';
const PIN = 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z';
const GLOBE = 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 3a4 9 0 1 0 0 18a4 9 0 1 0 0 -18 M3 12h18 M4.6 7.5h14.8 M4.6 16.5h14.8';
const F = (d) => ({ d, mode: 'fill' }), S = (d, lw = 2) => ({ d, mode: 'stroke', lw });

export const ICON_GROUPS = ['Холбоо барих', 'Сошиал', 'Ерөнхий'];
// def: { g, name, tags, glyph: [..], bg?, bgShape?: 'circle'|'rsq', ink? (сошиалд), k? (тэмдэгтийн масштаб) }
export const ICONS = {
  // ---- холбоо барих ----
  phone: { g: 'Холбоо барих', name: 'Утас', tags: 'утас phone дуудлага', glyph: [F(PHONE)] },
  mobile: { g: 'Холбоо барих', name: 'Гар утас', tags: 'гар утас mobile', glyph: [S('M7 2.5h10v19H7z M11 18h2')] },
  email: { g: 'Холбоо барих', name: 'Имэйл', tags: 'имэйл мэйл email', glyph: [F(MAIL)] },
  web: { g: 'Холбоо барих', name: 'Вэб', tags: 'вэб веб сайт web globe', glyph: [S(GLOBE, 1.8)] },
  location: { g: 'Холбоо барих', name: 'Байршил', tags: 'хаяг байршил location map', glyph: [F(PIN)] },
  clock: { g: 'Холбоо барих', name: 'Цагийн хуваарь', tags: 'цаг хуваарь clock', glyph: [S('M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 7v5l3 2')] },
  calendar: { g: 'Холбоо барих', name: 'Огноо', tags: 'огноо хуанли calendar', glyph: [S('M4 6h16v14H4z M4 10h16 M8 3v5 M16 3v5')] },
  user: { g: 'Холбоо барих', name: 'Хүн', tags: 'хүн нэр user', glyph: [S('M8 8a4 4 0 1 0 8 0a4 4 0 1 0 -8 0 M4 21c0-4 4-6 8-6s8 2 8 6')] },
  building: { g: 'Холбоо барих', name: 'Байгууллага', tags: 'байр компани building', glyph: [S('M5 21V4h10v17 M15 9h4v12 M3 21h18 M8 8h1 M11 8h1 M8 12h1 M11 12h1 M8 16h1 M11 16h1')] },
  chat: { g: 'Холбоо барих', name: 'Чат', tags: 'чат мессеж chat', glyph: [S('M4 5h16v11H9l-5 4z')] },
  wifi: { g: 'Холбоо барих', name: 'Wi-Fi', tags: 'wifi интернэт', glyph: [S('M2 9a15 15 0 0 1 20 0 M5 12.5a10 10 0 0 1 14 0 M8.5 16a5 5 0 0 1 7 0 M12 19.5h.01', 2.2)] },
  // ---- минимал шугаман (хэвлэлийн загварын холбоо барих мөрөнд) ----
  phoneL: { g: 'Холбоо барих', name: 'Утас (шугам)', tags: 'утас phone минимал шугам', glyph: [S('M21.5 16.5v3a2 2 0 0 1 -2.2 2a19.5 19.5 0 0 1 -8.5 -3a19.2 19.2 0 0 1 -5.9 -5.9a19.5 19.5 0 0 1 -3 -8.5a2 2 0 0 1 2 -2.2h3a2 2 0 0 1 2 1.7c.13 .96 .36 1.9 .7 2.8a2 2 0 0 1 -.45 2.1l-1.27 1.27a16 16 0 0 0 5.9 5.9l1.27 -1.27a2 2 0 0 1 2.1 -.45c.9 .34 1.84 .57 2.8 .7a2 2 0 0 1 1.7 2z', 1.9)] },
  mailL: { g: 'Холбоо барих', name: 'Имэйл (шугам)', tags: 'имэйл email минимал шугам', glyph: [S('M4.5 4.5h15a2 2 0 0 1 2 2v11a2 2 0 0 1 -2 2h-15a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2z M2.8 6.8l9.2 6.2l9.2 -6.2', 1.9)] },
  webL: { g: 'Холбоо барих', name: 'Вэб (шугам)', tags: 'вэб web globe минимал шугам', glyph: [S('M2.5 12a9.5 9.5 0 1 0 19 0a9.5 9.5 0 1 0 -19 0 M12 2.5c-2.6 2.6 -3.9 5.8 -3.9 9.5s1.3 6.9 3.9 9.5 M12 2.5c2.6 2.6 3.9 5.8 3.9 9.5s-1.3 6.9 -3.9 9.5 M2.5 12h19', 1.9)] },
  pinL: { g: 'Холбоо барих', name: 'Байршил (шугам)', tags: 'хаяг байршил location минимал шугам', glyph: [S('M19.5 10c0 5.6 -7.5 12 -7.5 12s-7.5 -6.4 -7.5 -12a7.5 7.5 0 0 1 15 0z M9.2 10a2.8 2.8 0 1 0 5.6 0a2.8 2.8 0 1 0 -5.6 0', 1.9)] },
  // ---- сошиал (өнгөт бадж) ----
  facebook: { g: 'Сошиал', name: 'Facebook', tags: 'facebook фэйсбүүк fb', bg: '#1877F2', bgShape: 'circle', glyph: [{ text: 'f', font: '"Segoe UI", Arial', weight: 900, k: 0.95, dy: 0.12 }] },
  instagram: { g: 'Сошиал', name: 'Instagram', tags: 'instagram инстаграм ig', bg: ['#FEDA75', '#FA7E1E', '#D62976', '#962FBF', '#4F5BD5'], bgShape: 'rsq', k: 0.72, glyph: [S('M7.5 4h9A3.5 3.5 0 0 1 20 7.5v9a3.5 3.5 0 0 1 -3.5 3.5h-9A3.5 3.5 0 0 1 4 16.5v-9A3.5 3.5 0 0 1 7.5 4z M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', 2), F('M16.2 6.6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0z')] },
  youtube: { g: 'Сошиал', name: 'YouTube', tags: 'youtube ютүб видео', bg: '#FF0000', bgShape: 'rsq', glyph: [F('M9.5 7.5v9l7.5-4.5z')] },
  tiktok: { g: 'Сошиал', name: 'TikTok', tags: 'tiktok тикток', bg: '#000000', bgShape: 'circle', glyph: [{ text: '♪', font: '"Segoe UI Symbol", "Segoe UI"', weight: 700, k: 0.8, dy: 0.04, tiktok: true }] },
  telegram: { g: 'Сошиал', name: 'Telegram', tags: 'telegram телеграм', bg: '#229ED9', bgShape: 'circle', k: 0.8, glyph: [F('M4 11.5L19.5 5.2c.7-.3 1.4.2 1.2 1l-2.6 12.4c-.2.8-1 1-1.6.6l-4.2-3.1-2.1 2c-.3.3-.8.1-.8-.3v-3.1l7-6.4-8.8 5.4-3.6-1.1c-.8-.3-.8-1 0-1.3z')] },
  whatsapp: { g: 'Сошиал', name: 'WhatsApp', tags: 'whatsapp вотсап', bg: '#25D366', bgShape: 'circle', k: 0.6, glyph: [F(PHONE)] },
  viber: { g: 'Сошиал', name: 'Viber', tags: 'viber вайбер', bg: '#7360F2', bgShape: 'circle', k: 0.6, glyph: [F(PHONE)] },
  messenger: { g: 'Сошиал', name: 'Messenger', tags: 'messenger мессенжер', bg: ['#00B2FF', '#A033FF', '#FF5C87'], bgShape: 'circle', k: 0.78, glyph: [F('M12 4C7 4 3.5 7.4 3.5 11.7c0 2.4 1.1 4.5 3 5.9V21l2.9-1.6c.8.2 1.7.3 2.6.3 5 0 8.5-3.4 8.5-7.9S17 4 12 4z'), { d: 'M6.8 14.2l3.9-4.1 2.1 2.1 4.4-4.1-3.9 4.2-2.1-2.1z', mode: 'fill', ink: 'bg' }] },
  x: { g: 'Сошиал', name: 'X (Twitter)', tags: 'x twitter твиттер', bg: '#000000', bgShape: 'circle', k: 0.62, glyph: [S('M5 5l14 14 M19 5L5 19', 2.6)] },
  linkedin: { g: 'Сошиал', name: 'LinkedIn', tags: 'linkedin линкедин', bg: '#0A66C2', bgShape: 'rsq', glyph: [{ text: 'in', font: '"Segoe UI", Arial', weight: 800, k: 0.62, dy: 0.04 }] },
  threads: { g: 'Сошиал', name: 'Threads', tags: 'threads тредс', bg: '#000000', bgShape: 'circle', glyph: [{ text: '@', font: '"Segoe UI", Arial', weight: 600, k: 0.78, dy: 0.02 }] },
  pinterest: { g: 'Сошиал', name: 'Pinterest', tags: 'pinterest пинтерест', bg: '#E60023', bgShape: 'circle', glyph: [{ text: 'P', font: 'Georgia, serif', weight: 700, k: 0.82, dy: 0.04 }] },
  wechat: { g: 'Сошиал', name: 'WeChat', tags: 'wechat вичат', bg: '#07C160', bgShape: 'circle', k: 0.78, glyph: [F('M2.5 10a6.5 5 0 1 0 13 0a6.5 5 0 1 0 -13 0z'), { d: 'M10 14.5a5.7 4.4 0 1 0 11.4 0a5.7 4.4 0 1 0 -11.4 0z', mode: 'fill', edge: true }] },
  spotify: { g: 'Сошиал', name: 'Spotify', tags: 'spotify спотифай хөгжим', bg: '#1DB954', bgShape: 'circle', ink: '#000000', k: 0.8, glyph: [S('M6 9.5c4-1.3 8.5-1 12 1 M6.7 12.8c3.4-1 7-.7 10 .9 M7.4 15.8c2.8-.7 5.6-.5 8 .7', 2)] },
  google: { g: 'Сошиал', name: 'Google', tags: 'google гүүгл газрын зураг', bg: '#FFFFFF', bgShape: 'circle', ink: '#4285F4', glyph: [{ text: 'G', font: '"Segoe UI", Arial', weight: 800, k: 0.78, dy: 0.04 }] },
  s_phone: { g: 'Сошиал', name: 'Утас (бадж)', tags: 'утас дуудлага phone', bg: '#22C55E', bgShape: 'circle', k: 0.6, glyph: [F(PHONE)] },
  s_mail: { g: 'Сошиал', name: 'Имэйл (бадж)', tags: 'имэйл gmail', bg: '#EA4335', bgShape: 'circle', k: 0.6, glyph: [F(MAIL)] },
  s_web: { g: 'Сошиал', name: 'Вэб (бадж)', tags: 'вэб сайт', bg: '#2563EB', bgShape: 'circle', k: 0.66, glyph: [S(GLOBE, 1.8)] },
  s_pin: { g: 'Сошиал', name: 'Байршил (бадж)', tags: 'байршил хаяг', bg: '#EF4444', bgShape: 'circle', k: 0.62, glyph: [F(PIN)] },
  // ---- ерөнхий ----
  cart: { g: 'Ерөнхий', name: 'Сагс', tags: 'сагс худалдан авах cart', glyph: [S('M3 4h2l2.4 11h11l2-8H6.4 M8 20a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0 M16 20a1.3 1.3 0 1 0 2.6 0a1.3 1.3 0 1 0 -2.6 0')] },
  truck: { g: 'Ерөнхий', name: 'Хүргэлт', tags: 'хүргэлт машин truck', glyph: [S('M2 6h12v10H2z M14 9h4l3 3v4h-7 M4 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0 M15 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0')] },
  card: { g: 'Ерөнхий', name: 'Карт төлбөр', tags: 'карт төлбөр payment', glyph: [S('M3 6h18v12H3z M3 10h18 M7 15h4')] },
  gift: { g: 'Ерөнхий', name: 'Бэлэг', tags: 'бэлэг gift', glyph: [S('M3 8h18v4H3z M5 12v9h14v-9 M12 8v13 M12 8c-2-4-6-4-6-1s6 1 6 1 M12 8c2-4 6-4 6-1s-6 1-6 1')] },
  tag: { g: 'Ерөнхий', name: 'Үнийн шошго', tags: 'үнэ шошго tag', glyph: [S('M3 3h8l10 10-8 8L3 11z M7.5 7.5h.01', 2.2)] },
  percent: { g: 'Ерөнхий', name: 'Хувь', tags: 'хувь хямдрал percent', glyph: [S('M19 5L5 19 M4 6.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0 M15 17.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0')] },
  star: { g: 'Ерөнхий', name: 'Од', tags: 'од star үнэлгээ', glyph: [F('M12 2l3 6.5 7 .8-5.2 4.8 1.5 7L12 17.6 5.7 21.1l1.5-7L2 9.3l7-.8z')] },
  heart: { g: 'Ерөнхий', name: 'Зүрх', tags: 'зүрх хайр heart', glyph: [F('M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z')] },
  check: { g: 'Ерөнхий', name: 'Зөв', tags: 'зөв тийм check', glyph: [S('M4 12l5 5L20 6', 2.6)] },
  home: { g: 'Ерөнхий', name: 'Нүүр', tags: 'нүүр гэр home', glyph: [S('M3 11l9-7 9 7 M5 10v10h14V10 M10 20v-6h4v6')] },
  info: { g: 'Ерөнхий', name: 'Мэдээлэл', tags: 'мэдээлэл info', glyph: [S('M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0 M12 11v6 M12 7.5h.01', 2.2)] },
  camera: { g: 'Ерөнхий', name: 'Камер', tags: 'камер зураг camera', glyph: [S('M3 7h4l2-3h6l2 3h4v13H3z M8 13a4 4 0 1 0 8 0a4 4 0 1 0 -8 0')] },
  play: { g: 'Ерөнхий', name: 'Тоглуулах', tags: 'тоглуулах видео play', glyph: [F('M7 4v16l13-8z')] },
  arrow: { g: 'Ерөнхий', name: 'Сум', tags: 'сум arrow', glyph: [S('M4 12h16 M14 6l6 6-6 6', 2.4)] },
  download: { g: 'Ерөнхий', name: 'Татах', tags: 'татах download', glyph: [S('M12 3v12 M7 10l5 5 5-5 M4 20h16')] },
  qr: { g: 'Ерөнхий', name: 'QR', tags: 'qr код скан', glyph: [S('M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h2v2h-2z M18 14h2 M14 18h2v2 M18 18h2v2h-2')] },
};

const P2D = new Map();
const path = (d) => { let p = P2D.get(d); if (!p) { p = new Path2D(d); P2D.set(d, p); } return p; };

// давхаргын хүрээнд иконыг зурна. l.fill — тэмдэгтийн өнгө, l.bgFill — дэвсгэр ('none' бол дэвсгэргүй)
export function drawIcon(ctx, l) {
  const def = ICONS[l.icon]; if (!def) return;
  const s = Math.min(l.w, l.h), x0 = l.x + (l.w - s) / 2, y0 = l.y + (l.h - s) / 2;
  const bgv = l.bgFill === undefined ? def.bg : l.bgFill;
  const hasBg = bgv && bgv !== 'none';
  const shape = l.bgShape || def.bgShape || 'circle';
  let bgColor = null;
  if (hasBg) {
    ctx.beginPath();
    if (shape === 'circle') ctx.arc(x0 + s / 2, y0 + s / 2, s / 2, 0, Math.PI * 2);
    else { const r = s * 0.24; ctx.roundRect ? ctx.roundRect(x0, y0, s, s, r) : ctx.rect(x0, y0, s, s); }
    if (Array.isArray(bgv)) { const g = ctx.createLinearGradient(x0, y0 + s, x0 + s, y0); bgv.forEach((c, i) => g.addColorStop(i / (bgv.length - 1), c)); ctx.fillStyle = g; bgColor = bgv[Math.floor(bgv.length / 2)]; }
    else { ctx.fillStyle = bgv; bgColor = bgv; }
    if (l.shadow) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = s * 0.12; ctx.shadowOffsetY = s * 0.04; ctx.fill(); ctx.restore(); } else ctx.fill();
    if (bgv === '#FFFFFF') { ctx.strokeStyle = 'rgba(0,0,0,.12)'; ctx.lineWidth = s * 0.02; ctx.stroke(); }
  }
  const ink = l.fill && l.fill !== 'none' ? l.fill : hasBg ? def.ink || '#FFFFFF' : def.ink && !def.bg ? def.ink : (Array.isArray(def.bg) ? def.bg[2] : def.bg) || '#1E1638';
  const k = hasBg ? def.k || 0.66 : 1;
  const gs = (s * k) / 24, gx = x0 + (s - s * k) / 2, gy = y0 + (s - s * k) / 2;
  for (const gl of def.glyph) {
    const col = gl.ink === 'bg' ? bgColor || '#FFFFFF' : ink;
    if (gl.text) {
      ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `${gl.weight || 700} ${s * (hasBg ? gl.k : gl.k * 1.25)}px ${gl.font}`;
      const cx = x0 + s / 2, cy = y0 + s / 2 + s * (gl.dy || 0);
      if (gl.tiktok && hasBg) { ctx.fillStyle = '#25F4EE'; ctx.fillText(gl.text, cx - s * 0.03, cy - s * 0.02); ctx.fillStyle = '#FE2C55'; ctx.fillText(gl.text, cx + s * 0.03, cy + s * 0.02); }
      ctx.fillStyle = col; ctx.fillText(gl.text, cx, cy); ctx.restore();
      continue;
    }
    ctx.save(); ctx.translate(gx, gy); ctx.scale(gs, gs);
    const p = path(gl.d);
    if (gl.mode === 'stroke') { ctx.strokeStyle = col; ctx.lineWidth = gl.lw || 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(p); }
    else { ctx.fillStyle = col; ctx.fill(p, 'evenodd'); if (gl.edge && bgColor) { ctx.strokeStyle = bgColor; ctx.lineWidth = 1.2; ctx.stroke(p); } }
    ctx.restore();
  }
}
