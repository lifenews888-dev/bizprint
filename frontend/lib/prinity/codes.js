/* eslint-disable */
// Prinity-ийн загварын хөдөлгүүр (prinity/src) — bizprint.mn-д хуулав. Засвар хийвэл Prinity-д ч тусгана.
// QR код ба зураасан код (EAN-13, Code128) давхарга: { type:'code', kind:'qr'|'ean13'|'code128', value, fill, bg, text }
// QR нь вектор дөрвөлжингөөр зурагдана (хэвлэлд тод), зураасан код JsBarcode-оор.
import qrcode from 'qrcode-generator';
import JsBarcode from 'jsbarcode';

const QR = new Map(), BC = new Map();
function qrMatrix(v) {
  const k = String(v || ' '); if (QR.has(k)) return QR.get(k);
  let q; try { q = qrcode(0, 'M'); q.addData(k); q.make(); } catch { q = qrcode(0, 'L'); q.addData(k.slice(0, 200)); q.make(); }
  const n = q.getModuleCount(), m = []; for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(q.isDark(r, c)); m.push(row); }
  QR.set(k, m); return m;
}
// EAN-13 шалгах оронтой эсэх
export const eanOk = (v) => { const s = String(v || ''); if (!/^\d{12,13}$/.test(s)) return false; if (s.length === 12) return true; const d = [...s].map(Number), sum = d.slice(0, 12).reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0); return (10 - (sum % 10)) % 10 === d[12]; };
function barcodeCanvas(kind, v, fill, text) {
  const key = `${kind}|${v}|${fill}|${text}`; if (BC.has(key)) return BC.get(key);
  const c = document.createElement('canvas'), fmt = kind === 'ean13' && eanOk(v) ? 'EAN13' : 'CODE128';
  try { JsBarcode(c, String(v || '0'), { format: fmt, lineColor: fill || '#000', background: 'rgba(0,0,0,0)', displayValue: text !== false, font: 'Consolas', fontSize: 22, margin: 4, height: 90, width: 3 }); } catch { c.width = 10; c.height = 10; }
  BC.set(key, c); return c;
}
export function drawCode(ctx, l) {
  const { x, y, w, h } = l;
  if (l.bg) { ctx.fillStyle = l.bg; ctx.fillRect(x, y, w, h); }
  if ((l.kind || 'qr') === 'qr') {
    const m = qrMatrix(l.value), n = m.length, q = 2, s = Math.min(w, h) / (n + 2 * q), ox = x + (w - s * (n + 2 * q)) / 2 + q * s, oy = y + (h - s * (n + 2 * q)) / 2 + q * s;
    ctx.fillStyle = l.fill || '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c]) ctx.fillRect(ox + c * s - 0.02, oy + r * s - 0.02, s + 0.04, s + 0.04);
    return;
  }
  const c = barcodeCanvas(l.kind, l.value, l.fill, l.text); if (!c.width) return;
  const prev = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; ctx.drawImage(c, x, y, w, h); ctx.imageSmoothingEnabled = prev;
}
// вектор хэвлэлд (PDF): QR → { qr: матриц }, зураасан код → { bits: '1010…', text }
export function codeModules(kind, value) {
  if ((kind || 'qr') === 'qr') return { qr: qrMatrix(value) };
  const o = {}, fmt = kind === 'ean13' && eanOk(value) ? 'EAN13' : 'CODE128';
  try { JsBarcode(o, String(value || '0'), { format: fmt }); } catch { return null; }
  const enc = o.encodings || [];
  return { bits: enc.map((e) => e.data).join(''), text: enc.map((e) => e.text || '').join('').trim() || String(value) };
}
// загварт хэрэглэх товч үүсгэгч
export const codeLayer = (kind, value, x, y, w, h, o = {}) => ({ id: `cd${Math.random().toString(36).slice(2, 8)}`, type: 'code', kind, value, x, y, w, h, fill: o.fill || '#000000', ...(o.bg ? { bg: o.bg } : {}), name: o.name || (kind === 'qr' ? 'QR код' : 'Зураасан код') });
