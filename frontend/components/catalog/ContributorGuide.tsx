'use client'
/**
 * Оролцогчийн зурагтай заавар: системийг хэрхэн ашиглах алхмууд, зургийн стандарт (зөв/буруу жишээ,
 * батлагдсан харьцаа, өнцөг, файлын нэр), байгууллагын батлагдсан стандарт баримт.
 * Аймаг, дүүргийн ажилтан, үйлдвэрлэгч хэн ч уншаад ойлгохоор — текст бага, зураг их.
 */
import { useEffect } from 'react'
import type { CatalogSettings } from '@/lib/catalog/types'

const OK = '#15803D', BAD = '#B91C1C', INK = '#111827', MUTED = '#6B7280'

/** Батлагдсан зургийн хүрээ (өргөн:өндөр) ба тайлбар */
export function imageFrame(s: Pick<CatalogSettings, 'template' | 'image_ratio'>) {
  if (s.template === 'regions') return { r: 90 / 88, label: '90 × 88 мм (бараг дөрвөлжин)' }
  if (s.image_ratio === '1:1') return { r: 1, label: '1 : 1 (дөрвөлжин)' }
  if (s.image_ratio === '3:4') return { r: 3 / 4, label: '3 : 4 (босоо)' }
  if (s.image_ratio === '4:3') return { r: 4 / 3, label: '4 : 3 (хэвтээ)' }
  return { r: 1, label: '1 : 1 (дөрвөлжин)' }
}

/** Энгийн бараа (цүнх) — зургийн жишээнд */
function Bag({ x, y, s, color = '#B45309', dim = 1 }: { x: number; y: number; s: number; color?: string; dim?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={dim}>
      <path d="M-22 -10 Q-22 -34 0 -34 Q22 -34 22 -10" fill="none" stroke={color} strokeWidth="5" />
      <rect x="-34" y="-12" width="68" height="52" rx="8" fill={color} />
      <rect x="-34" y="4" width="68" height="6" fill="#00000022" />
      <rect x="-6" y="0" width="12" height="14" rx="2" fill="#FDE68A" />
    </g>
  )
}

function Tile({ ok, title, note, children }: { ok: boolean; title: string; note: string; children: React.ReactNode }) {
  return (
    <figure style={{ margin: 0, display: 'grid', gap: 4 }}>
      <svg viewBox="0 0 120 120" style={{ width: '100%', borderRadius: 10, border: `2.5px solid ${ok ? OK : BAD}`, background: '#fff' }} role="img" aria-label={title}>
        {children}
        <circle cx="104" cy="16" r="11" fill={ok ? OK : BAD} />
        <text x="104" y="21" textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff">{ok ? '✓' : '✕'}</text>
      </svg>
      <figcaption style={{ fontSize: 12.5, lineHeight: 1.35 }}><b style={{ color: ok ? OK : BAD }}>{title}</b><br /><span style={{ color: MUTED }}>{note}</span></figcaption>
    </figure>
  )
}

function Step({ n, title, children, icon }: { n: number; title: string; children: React.ReactNode; icon: React.ReactNode }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '54px 1fr', gap: 10, alignItems: 'start', background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12, padding: 10 }}>
      <div style={{ position: 'relative' }}>
        <svg viewBox="0 0 54 54" width="54" height="54" aria-hidden>{icon}</svg>
        <span style={{ position: 'absolute', top: -6, left: -6, width: 22, height: 22, borderRadius: 99, background: INK, color: '#fff', fontSize: 12, fontWeight: 800, display: 'grid', placeItems: 'center' }}>{n}</span>
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.5 }}><b style={{ fontSize: 14 }}>{title}</b><div style={{ color: '#374151' }}>{children}</div></div>
    </div>
  )
}

export default function ContributorGuide({ settings, codes, onClose, primary = '#D9531F' }: {
  settings: CatalogSettings; codes: string[]; onClose: () => void; primary?: string
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  const fr = imageFrame(settings)
  const code = codes[0] || '03-001'
  const minPx = settings.detailed ? settings.min_px : 0
  const minImg = settings.detailed ? settings.min_images : 1
  // хүрээ 80 өргөн → өндөр харьцаагаар
  const fw = fr.r >= 1 ? 80 : 80 * fr.r, fh = fr.r >= 1 ? 80 / fr.r : 80
  const fx = 60 - fw / 2, fy = 62 - fh / 2
  const std = settings.org?.standard_pages || []
  const H: React.CSSProperties = { fontSize: 17, margin: '18px 0 8px', color: INK }
  return (
    <div role="dialog" aria-modal="true" aria-label="Заавар" onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(17,24,39,.55)', zIndex: 1000, display: 'grid', placeItems: 'start center', overflowY: 'auto', padding: '16px 8px' }}>
      <div onClick={(e) => e.stopPropagation()} style={{ width: 'min(980px, 100%)', background: '#F6F7F9', borderRadius: 16, padding: '16px clamp(12px, 3vw, 24px) 22px', color: INK, fontFamily: "'DM Sans','Segoe UI',system-ui,sans-serif" }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <h2 style={{ margin: 0, fontSize: 20 }}>📘 Мэдээлэл оруулах заавар</h2>
          <button onClick={onClose} style={{ border: 0, background: INK, color: '#fff', borderRadius: 10, padding: '8px 14px', fontWeight: 700, cursor: 'pointer' }}>Ойлголоо ✓</button>
        </div>

        <h3 style={H}>1. Системийг хэрхэн ашиглах вэ</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 8 }}>
          <Step n={1} title="Байгууллагын мэдээлэл" icon={<><rect x="8" y="10" width="38" height="34" rx="4" fill="#E0E7FF" /><rect x="14" y="17" width="26" height="4" rx="2" fill="#6366F1" /><rect x="14" y="25" width="20" height="3" rx="1.5" fill="#A5B4FC" /><rect x="14" y="31" width="23" height="3" rx="1.5" fill="#A5B4FC" /></>}>
            Нэр, утас, хаяг, товч танилцуулгаа бичнэ. Аймаг/дүүрэг таны кодоор автоматаар сонгогдсон байна.
          </Step>
          <Step n={2} title={codes.length ? `Код бүрт бараа (${codes.length} код)` : 'Бараа нэмэх'} icon={<><rect x="6" y="8" width="42" height="11" rx="3" fill="#DBEAFE" /><rect x="6" y="22" width="42" height="11" rx="3" fill="#DBEAFE" /><rect x="6" y="36" width="42" height="11" rx="3" fill="#FEF3C7" /><text x="10" y="16.5" fontSize="7" fontWeight="800" fill="#1D4ED8">{code}</text></>}>
            {codes.length ? <>Танд олгосон код бүрт яг нэг бараа оруулна. Мөрөн дээр дарж дэлгэрэнгүйг нээгээд бөглөнө.</> : <>«+ Нэмэх» товчоор бараа нэмээд мөрөн дээр дарж бөглөнө.</>}
          </Step>
          <Step n={3} title="Эсвэл Excel-ээр" icon={<><rect x="10" y="6" width="34" height="42" rx="4" fill="#DCFCE7" /><path d="M18 18 L30 34 M30 18 L18 34" stroke="#15803D" strokeWidth="4" strokeLinecap="round" /></>}>
            «Стандарт Excel татах» → бөглөх → «Excel / CSV оруулах». «Код» баганад <b>{code}</b> эсвэл 1, 2, 3 гэж бичнэ.
          </Step>
          <Step n={4} title="Зургуудаа бөөнөөр" icon={<><rect x="6" y="12" width="30" height="26" rx="3" fill="#FDE68A" /><rect x="14" y="18" width="30" height="26" rx="3" fill="#FCD34D" /><circle cx="24" cy="27" r="3" fill="#fff" /><path d="M16 42 L26 32 L34 38 L42 30 L42 42 Z" fill="#B45309" /></>}>
            Зургийн файлаа кодоор нэрлээд (<code>{code}_1.jpg</code>, <code>{code}_2.jpg</code>) «Зураг бөөнөөр»-өөр нэг дор сонгоно — өөрөө таарна.
          </Step>
          <Step n={5} title="«✓ Бүрэн» болтол шалгах" icon={<><circle cx="27" cy="27" r="20" fill="#DCFCE7" /><path d="M17 27 L24 34 L38 19" stroke="#15803D" strokeWidth="5" fill="none" strokeLinecap="round" /></>}>
            Шар хүрээтэй бараа дутуу байна — «Дутуу: …» гэж юу дутууг бичнэ. Бүгд ногоон «✓ Бүрэн» болоход илгээнэ. Баруун талд каталогт яг хэрхэн харагдахыг харна.
          </Step>
          <Step n={6} title="Илгээх, засах, хүсэлт" icon={<><path d="M8 27 L46 10 L36 46 L27 32 Z" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2.5" strokeLinejoin="round" /></>}>
            Баталгаажуулж нэрээ бичээд «Илгээх». Дараа нь ч засаад дахин илгээж болно. Бараа дутвал/илүүдвэл «Код дутах / илүүдэх хүсэлт» илгээнэ.
          </Step>
        </div>

        <h3 style={H}>2. Зургийн стандарт</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 300px) 1fr', gap: 14, alignItems: 'start' }} className="cg-two">
          <figure style={{ margin: 0, background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12, padding: 10 }}>
            <svg viewBox="0 0 120 124" style={{ width: '100%' }} role="img" aria-label="Батлагдсан хүрээ">
              <rect x={fx} y={fy} width={fw} height={fh} fill="#fff" stroke={primary} strokeWidth="1.4" strokeDasharray="3 2" />
              <rect x={fx + fw * 0.1} y={fy + fh * 0.1} width={fw * 0.8} height={fh * 0.8} fill="none" stroke="#CBD5E1" strokeWidth=".6" strokeDasharray="2 2" />
              <Bag x={60} y={64} s={fw / 100} />
              <text x="60" y={fy - 4} textAnchor="middle" fontSize="6.5" fontWeight="700" fill={primary}>{fr.label}</text>
              <text x="60" y={fy + fh + 9} textAnchor="middle" fontSize="5.5" fill={MUTED}>бараа хүрээний ~80%, эргэн тойронд зай</text>
            </svg>
            <figcaption style={{ fontSize: 12.5, lineHeight: 1.45 }}>
              <b>Батлагдсан хэмжээ:</b> каталогт зураг <b>{fr.label}</b> хүрээнд орно. Барааг голд нь, бүтнээр, эргэн тойронд нь бага зэрэг зай үлдээж ав — систем ирмэгийн хоосон зайг өөрөө жигдэлнэ.
            </figcaption>
          </figure>
          <div style={{ display: 'grid', gap: 8, fontSize: 13.5, lineHeight: 1.5 }}>
            {[
              ['📐', `Нягтрал: урт тал нь ${minPx || 1000}px-ээс багагүй (утасны камераар бүтэн хэмжээгээр). ${minPx ? 'Жижиг зургийг систем хүлээж авахгүй.' : ''}`],
              ['📷', `Бараа бүрт ${minImg > 1 ? `хамгийн багадаа ${minImg} зураг` : 'дор хаяж 1 зураг'}: 1) урдаас (нүүр зураг), 2) хажуу/ар тал, 3) хэрэглээнд буй байдал.`],
              ['⬜', 'Дэвсгэр: цагаан эсвэл цайвар саарал, нэг өнгийн. Ширээний бүтээлэг, өрөөний эд зүйл орохгүй.'],
              ['💡', 'Гэрэл: өдрийн гэрэлд цонхны дэргэд, сүүдэр бага. Флаш хэрэглэхгүй.'],
              ['🏷️', `Файлын нэр = код: ${code}_1.jpg (нүүр), ${code}_2.jpg, ${code}_3.jpg … JPG эсвэл PNG.`],
            ].map(([i, t]) => <div key={t} style={{ display: 'flex', gap: 8, background: '#fff', border: '1px solid #E5E7EB', borderRadius: 10, padding: '8px 10px' }}><span style={{ fontSize: 18 }}>{i}</span><span>{t}</span></div>)}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 10, marginTop: 12 }}>
          <Tile ok title="Зөв" note="Цагаан дэвсгэр, бүтэн, голдоо, тод">
            <Bag x={60} y={66} s={0.85} />
          </Tile>
          <Tile ok={false} title="Дэвсгэр эмх замбараагүй" note="Ширээ, хана, бусад эд зүйл харагдаж байна">
            <rect x="0" y="0" width="120" height="120" fill="#A16207" opacity=".35" /><rect x="8" y="10" width="30" height="40" fill="#1E3A8A" opacity=".5" /><circle cx="95" cy="90" r="18" fill="#15803D" opacity=".5" /><rect x="70" y="20" width="40" height="14" fill="#BE185D" opacity=".45" />
            <Bag x={60} y={68} s={0.75} />
          </Tile>
          <Tile ok={false} title="Тайрагдсан" note="Барааны хэсэг хүрээнээс гарсан">
            <Bag x={92} y={88} s={1.5} />
          </Tile>
          <Tile ok={false} title="Хэт жижиг, хол" note="Бараа зургийн багахан хэсэг эзэлсэн">
            <Bag x={60} y={64} s={0.28} />
          </Tile>
          <Tile ok={false} title="Харанхуй, бүдэг" note="Гэрэл муу, сүүдэртэй">
            <rect x="0" y="0" width="120" height="120" fill="#111827" opacity=".55" />
            <Bag x={60} y={66} s={0.85} dim={0.45} />
          </Tile>
          <Tile ok={false} title="Хэвтээ/хазгай" note="Утсаа эгц барьж, барааг шулуун тавина">
            <g transform="rotate(-28 60 64)"><Bag x={60} y={66} s={0.8} /></g>
          </Tile>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 12 }}>
          {[['1. Урдаас (нүүр)', `${code}_1.jpg`, 0], ['2. Хажуу / ар тал', `${code}_2.jpg`, 1], ['3. Хэрэглээнд', `${code}_3.jpg`, 2]].map(([t, f, k]) => (
            <figure key={String(t)} style={{ margin: 0, background: '#fff', border: '1px solid #E5E7EB', borderRadius: 10, padding: 6, textAlign: 'center' }}>
              <svg viewBox="0 0 120 90" style={{ width: '100%' }} aria-hidden>
                {k === 0 && <Bag x={60} y={50} s={0.7} />}
                {k === 1 && <g><path d="M48 40 Q60 18 72 40" fill="none" stroke="#B45309" strokeWidth="3.5" /><rect x="50" y="38" width="20" height="36" rx="5" fill="#B45309" /></g>}
                {k === 2 && <g><circle cx="40" cy="26" r="9" fill="#94A3B8" /><rect x="30" y="36" width="20" height="40" rx="8" fill="#94A3B8" /><path d="M50 46 L64 52" stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" /><Bag x={76} y={62} s={0.45} /></g>}
              </svg>
              <figcaption style={{ fontSize: 12 }}><b>{t}</b><br /><code style={{ color: '#1D4ED8' }}>{f}</code></figcaption>
            </figure>
          ))}
        </div>

        <h3 style={H}>3. Үйлчилгээ оруулах (засвар, оёдол, үсчин, тээвэр, сургалт…)</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
          <div style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12, padding: 12, fontSize: 13.5, lineHeight: 1.55 }}>
            <b>Бараа шиг л оруулна</b> — мөрөө нээгээд дээд хэсгээс <b>«🛠 Үйлчилгээ»</b>-г сонгоно. Тэгэхэд үйлчилгээний талбарууд гарна:
            <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
              <li><b>Үйлчилгээнд багтах зүйл</b> — юу хийж өгөх, материал багтсан эсэх</li>
              <li><b>Үнэ + үнийн нөхцөл</b> — «5,000₮-өөс / удаа», «цагаар», эсвэл «тохиролцоно»</li>
              <li><b>Гүйцэтгэх хугацаа</b>, <b>үйлчлэх бүс</b> (гэрт очих эсэх), ажлын цаг</li>
              <li>Туршлага, захиалах арга, төлбөрийн хэлбэр, тусгай зөвшөөрөл</li>
            </ul>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {[['Ажиллаж буй', 0], ['Гүйцэтгэсэн ажил (өмнө / дараа)', 1], ['Ажлын байр, баг', 2]].map(([t, k]) => (
              <figure key={String(t)} style={{ margin: 0, background: '#fff', border: `2px solid ${OK}`, borderRadius: 10, padding: 6, textAlign: 'center' }}>
                <svg viewBox="0 0 120 90" style={{ width: '100%' }} aria-hidden>
                  {k === 0 && <g><circle cx="44" cy="26" r="9" fill="#94A3B8" /><rect x="34" y="36" width="20" height="34" rx="8" fill="#94A3B8" /><path d="M54 46 L72 56" stroke="#94A3B8" strokeWidth="5" strokeLinecap="round" /><rect x="66" y="54" width="34" height="18" rx="3" fill="#7C3AED" /></g>}
                  {k === 1 && <g><rect x="10" y="20" width="44" height="50" rx="4" fill="#E5E7EB" /><path d="M18 60 L30 40 L40 52 L46 44" stroke="#9CA3AF" strokeWidth="3" fill="none" /><text x="32" y="80" fontSize="8" textAnchor="middle" fill={MUTED}>өмнө</text><rect x="66" y="20" width="44" height="50" rx="4" fill="#EDE9FE" /><path d="M76 50 L86 60 L102 36" stroke="#7C3AED" strokeWidth="4" fill="none" strokeLinecap="round" /><text x="88" y="80" fontSize="8" textAnchor="middle" fill={MUTED}>дараа</text></g>}
                  {k === 2 && <g><rect x="16" y="30" width="88" height="44" rx="3" fill="#F3F4F6" stroke="#CBD5E1" /><rect x="24" y="40" width="24" height="16" fill="#C4B5FD" /><circle cx="70" cy="46" r="6" fill="#94A3B8" /><circle cx="88" cy="46" r="6" fill="#94A3B8" /><rect x="64" y="54" width="12" height="16" rx="4" fill="#94A3B8" /><rect x="82" y="54" width="12" height="16" rx="4" fill="#94A3B8" /><path d="M10 30 L60 10 L110 30 Z" fill="#7C3AED" /></g>}
                </svg>
                <figcaption style={{ fontSize: 11.5 }}><b>{t}</b></figcaption>
              </figure>
            ))}
          </div>
        </div>
        <div style={{ fontSize: 12.5, color: MUTED, marginTop: 6 }}>Үйлчилгээнд «stock» буюу интернэтээс авсан зураг хэрэглэхгүй — өөрийн бодит ажил, ажлын байрны зураг итгэл төрүүлнэ. Файлын нэрлэх журам бараатай адил ({code}_1.jpg, {code}_2.jpg).</div>

        {std.length > 0 && (
          <>
            <h3 style={H}>4. Байгууллагын батлагдсан стандарт</h3>
            <div style={{ fontSize: 13, color: MUTED, marginBottom: 6 }}>Доорх нь каталогийн захиалагч байгууллагын баталсан стандарт. Томоор харах бол дарна уу.{settings.org.standard_pdf && <> · <a href={settings.org.standard_pdf} target="_blank" rel="noopener noreferrer">PDF татах</a></>}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
              {std.map((p, i) => (
                <a key={p.url} href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`Стандарт ${i + 1}-р нүүр`}
                  style={{ display: 'block', aspectRatio: `${p.w || 210} / ${p.h || 297}`, background: `#fff url("${p.url}") center/contain no-repeat`, border: '1px solid #E5E7EB', borderRadius: 8 }} />
              ))}
            </div>
          </>
        )}
        <style>{`@media(max-width:640px){.cg-two{grid-template-columns:1fr !important}}`}</style>
      </div>
    </div>
  )
}
