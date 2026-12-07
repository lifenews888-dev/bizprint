'use client'
/**
 * Каталог үзүүлэгч — компьютер дээр хоёр хуудсаар (ном шиг), утсан дээр нэг хуудсаар.
 * Сум, гар (← →), шударч эргүүлнэ; бүтээгдэхүүн хайх; бүх хуудсыг жижгээр харах; PDF татах.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { CatalogPageView } from './CatalogPageView'
import { useCatalogLayout } from './useCatalogLayout'
import type { CatalogData } from '@/lib/catalog/types'
import { fmtPrice } from '@/lib/catalog/layout'

type Props = {
  data: CatalogData
  url?: string
  /** PDF татах товч харуулах */
  allowDownload?: boolean
  /** Дээд мөрний баруун талд нэмэлт товч */
  actions?: React.ReactNode
  height?: string
  fileName?: string
  /** Бүтээгдэхүүн дээр дарахад (нийтийн каталогт — дэлгэрэнгүй, сагсанд нэмэх) */
  onProduct?: (id: string) => void
  /** PDF татахад (статистикт) */
  onDownload?: () => void
}

const BTN: React.CSSProperties = { border: '1px solid #e5e7eb', background: '#fff', color: '#111827', borderRadius: 10, padding: '8px 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }

export default function CatalogViewer({ data, url, allowDownload = true, actions, height = 'calc(100vh - 140px)', fileName, onProduct, onDownload }: Props) {
  const layout = useCatalogLayout(data, { url })
  const wrapRef = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 800, h: 600 })
  const [idx, setIdx] = useState(0) // эхний харагдах хуудасны индекс
  const [grid, setGrid] = useState(false)
  const [q, setQ] = useState('')
  const [pdfBusy, setPdfBusy] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)
  const [dir, setDir] = useState(1)
  const [full, setFull] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === rootRef.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await rootRef.current?.requestFullscreen()
    } catch { /* зарим утас дэмжихгүй */ }
  }

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const pages = useMemo(() => layout?.pages || [], [layout])
  const spread = box.w > 720 && box.w / Math.max(1, box.h) > 1.05
  /** Ном шиг: нүүр ганцаараа, дараа нь (2,3), (4,5)…, ар нүүр ганцаараа (тэгш тоотой бол) */
  const views = useMemo(() => {
    if (!pages.length) return [] as number[][]
    if (!spread) return pages.map((_, i) => [i])
    const v: number[][] = [[0]]
    for (let i = 1; i < pages.length; i += 2) v.push(i + 1 < pages.length ? [i, i + 1] : [i])
    return v
  }, [pages, spread])
  const viewIdx = Math.max(0, views.findIndex((v) => v.includes(idx)))
  const cur = views[viewIdx] || []

  const go = useCallback((d: number) => {
    const nv = Math.min(views.length - 1, Math.max(0, viewIdx + d))
    if (nv !== viewIdx) setDir(d > 0 ? 1 : -1)
    if (views[nv]) setIdx(views[nv][0])
  }, [views, viewIdx])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'Escape' && zoom > 1) setZoom(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go, zoom])

  // шудрах
  const touch = useRef<number | null>(null)
  const onTouchStart = (e: React.TouchEvent) => { touch.current = e.touches[0].clientX }
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touch.current == null || zoom > 1) return
    const dx = e.changedTouches[0].clientX - touch.current
    if (Math.abs(dx) > 45) go(dx < 0 ? 1 : -1)
    touch.current = null
  }

  // хайлт
  const results = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s || !layout) return []
    const pageOf = new Map<string, number>()
    layout.pages.forEach((p, i) => p.items?.forEach((id) => pageOf.set(id, i)))
    return data.products
      .filter((p) => [p.name, p.sku, p.category, p.description].some((v) => v && v.toLowerCase().includes(s)))
      .slice(0, 30)
      .map((p) => ({ p, page: pageOf.get(p.id) ?? 0 }))
  }, [q, layout, data.products])

  const download = async () => {
    onDownload?.()
    setPdfBusy('Бэлтгэж байна…')
    try {
      const { buildCatalogPdf } = await import('@/lib/catalog/pdf')
      const { blob } = await buildCatalogPdf(data, { url, onProgress: (d, t) => setPdfBusy(`PDF ${d}/${t}`) })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = (fileName || data.brand.name || 'katalog').replace(/[\\/:*?"<>|]+/g, '-') + '.pdf'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    } catch (e) {
      alert('PDF үүсгэхэд алдаа гарлаа: ' + (e as Error).message)
    } finally { setPdfBusy(null) }
  }

  // Хуудасны хэмжээг талбайд багтаана
  const W = layout?.w || 210, H = layout?.h || 297
  const availW = box.w - 24, availH = box.h - 24
  const ph0 = Math.max(100, Math.min(availH, (availW / (spread ? 2 : 1)) * (H / W)))
  const ph = ph0 * zoom
  const pw = ph * (W / H)

  return (
    <div ref={rootRef} style={{ display: 'flex', flexDirection: 'column', height: full ? '100vh' : height, minHeight: 420, background: '#eef0f3', color: '#111827', borderRadius: 16, overflow: 'hidden', fontFamily: "'DM Sans','Segoe UI',system-ui,sans-serif" }}>
      {/* хэрэгслийн мөр */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: '#fff', borderBottom: '1px solid #e5e7eb', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 200px', maxWidth: 360 }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={data.settings.book && data.settings.book !== 'catalog' ? 'Нэр, гарчгаар хайх…' : 'Бүтээгдэхүүн хайх…'} aria-label="Хайх"
            style={{ width: '100%', padding: '8px 12px', borderRadius: 10, border: '1px solid #e5e7eb', fontSize: 14, background: '#fff', color: '#111827', boxSizing: 'border-box' }} />
          {q && (
            <div style={{ position: 'absolute', top: '110%', left: 0, right: 0, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, boxShadow: '0 12px 30px rgba(0,0,0,.12)', zIndex: 20, maxHeight: 360, overflow: 'auto' }}>
              {results.length === 0 && <div style={{ padding: 12, fontSize: 13, color: '#6b7280' }}>Олдсонгүй</div>}
              {results.map(({ p, page }) => (
                <button key={p.id} onClick={() => { setIdx(page); setQ(''); setGrid(false); onProduct?.(p.id) }}
                  style={{ display: 'flex', width: '100%', gap: 10, alignItems: 'center', padding: '8px 10px', border: 0, borderBottom: '1px solid #f3f4f6', background: '#fff', cursor: 'pointer', textAlign: 'left' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.image ? <img src={p.image} alt="" style={{ width: 36, height: 36, objectFit: 'contain', borderRadius: 6, background: '#f4f5f7' }} /> : <span style={{ width: 36, height: 36, borderRadius: 6, background: '#f4f5f7' }} />}
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#111827', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                    <span style={{ fontSize: 12, color: '#6b7280' }}>{[p.category, data.settings.show_prices ? fmtPrice(p.price, data.settings.currency) : ''].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span style={{ fontSize: 12, color: '#9ca3af' }}>х.{page + 1}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <button style={BTN} onClick={() => setGrid((g) => !g)} aria-pressed={grid}>{grid ? 'Ном шиг үзэх' : 'Бүх хуудас'}</button>
        {allowDownload && <button style={BTN} onClick={download} disabled={!!pdfBusy || !layout}>{pdfBusy || 'PDF татах'}</button>}
        <div style={{ flex: 1 }} />
        {!grid && (
          <span style={{ display: 'inline-flex', border: '1px solid #e5e7eb', borderRadius: 10, overflow: 'hidden' }}>
            <button style={{ ...BTN, border: 0, borderRadius: 0, padding: '8px 11px' }} onClick={() => setZoom((z) => Math.max(1, z - 0.5))} disabled={zoom <= 1} aria-label="Жижигрүүлэх">−</button>
            <span style={{ fontSize: 12, padding: '0 4px', alignSelf: 'center', color: '#6b7280', minWidth: 36, textAlign: 'center' }}>{Math.round(zoom * 100)}%</span>
            <button style={{ ...BTN, border: 0, borderRadius: 0, padding: '8px 11px' }} onClick={() => setZoom((z) => Math.min(3, z + 0.5))} disabled={zoom >= 3} aria-label="Томруулах">+</button>
          </span>
        )}
        <button style={BTN} onClick={toggleFull} aria-label={full ? 'Бүтэн дэлгэцээс гарах' : 'Бүтэн дэлгэц'} title="Бүтэн дэлгэц">{full ? '⤡' : '⤢'}</button>
        {actions}
      </div>

      {/* хуудсууд */}
      <div ref={wrapRef} style={{ flex: 1, position: 'relative', overflow: grid ? 'auto' : 'hidden' }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {!layout && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#6b7280', fontSize: 14 }}>Каталог бэлтгэж байна…</div>}
        {layout && grid && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 16, padding: 16 }}>
            {pages.map((p, i) => (
              <button key={i} onClick={() => { setDir(i >= idx ? 1 : -1); setIdx(i); setGrid(false) }} style={{ border: i === idx ? '2px solid #d9531f' : '1px solid #e5e7eb', padding: 0, borderRadius: 6, overflow: 'hidden', cursor: 'pointer', background: '#fff' }}>
                <CatalogPageView page={p} w={W} h={H} style={{ width: '100%', height: 'auto' }} />
                <div style={{ fontSize: 11, color: '#6b7280', padding: '4px 6px', textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.n}. {p.title}</div>
              </button>
            ))}
          </div>
        )}
        {layout && !grid && (
          <>
            <div style={{ position: 'absolute', inset: 0, overflow: zoom > 1 ? 'auto' : 'hidden', display: 'flex', alignItems: zoom > 1 ? 'flex-start' : 'center', justifyContent: zoom > 1 && pw * (cur.length || 1) > availW ? 'flex-start' : 'center', padding: zoom > 1 ? 12 : 0, perspective: 1600 }}>
              <div key={cur.join('-')} style={{ display: 'flex', flex: '0 0 auto', boxShadow: '0 18px 50px rgba(15,23,42,.22)', animation: `${dir > 0 ? 'catFlipN' : 'catFlipP'} .42s cubic-bezier(.2,.7,.2,1)`, transformOrigin: dir > 0 ? 'left center' : 'right center' }}>
                {cur.map((pi) => <CatalogPageView key={pi} page={pages[pi]} w={W} h={H} style={{ width: pw, height: ph }} onProduct={onProduct} />)}
              </div>
            </div>
            <NavBtn side="left" onClick={() => go(-1)} disabled={viewIdx === 0} />
            <NavBtn side="right" onClick={() => go(1)} disabled={viewIdx >= views.length - 1} />
          </>
        )}
      </div>
      {layout && !grid && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '8px 12px', background: '#fff', borderTop: '1px solid #e5e7eb', fontSize: 13, color: '#374151' }}>
          <input type="range" min={0} max={Math.max(0, views.length - 1)} value={viewIdx} onChange={(e) => setIdx(views[+e.target.value][0])} aria-label="Хуудас" style={{ width: 'min(320px, 50vw)', accentColor: data.brand.primary, appearance: 'auto', height: 20, background: 'transparent' }} />
          <span>{cur.map((i) => i + 1).join('–')} / {pages.length}</span>
        </div>
      )}
      <style>{`@keyframes catFade{from{opacity:.35;transform:scale(.985)}to{opacity:1;transform:none}}@keyframes catFlipN{from{opacity:.25;transform:rotateY(-14deg) translateX(40px)}to{opacity:1;transform:none}}@keyframes catFlipP{from{opacity:.25;transform:rotateY(14deg) translateX(-40px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){[style*=catFlip]{animation:none!important}}`}</style>
    </div>
  )
}

function NavBtn({ side, onClick, disabled }: { side: 'left' | 'right'; onClick: () => void; disabled: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label={side === 'left' ? 'Өмнөх хуудас' : 'Дараагийн хуудас'}
      style={{ position: 'absolute', top: '50%', [side]: 10, transform: 'translateY(-50%)', width: 44, height: 44, borderRadius: 999, border: '1px solid #e5e7eb', background: 'rgba(255,255,255,.92)', boxShadow: '0 4px 14px rgba(0,0,0,.12)', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.35 : 1, fontSize: 20, color: '#111827' }}>
      {side === 'left' ? '‹' : '›'}
    </button>
  )
}
