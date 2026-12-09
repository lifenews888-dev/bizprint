'use client'
/**
 * Нэрийн хуудасны засварлах талбай: canvas-аар зурсан бодит харагдац + чирж зөөх, хэмжээ өөрчлөх давхарга.
 * Хэвлэлийн хил: тайралт (тасралтгүй), аюулгүй бүс (тасархай), bleed (саарал).
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BLEED, SAFE, TRIM, valueOf, type CardData, type El, type Side } from '@/lib/bizcard/design'
import { drawSide, measureText, prepare } from '@/lib/bizcard/render'

const pct = (mm: number, of: number) => `${(mm / of) * 100}%`

export type CanvasProps = {
  side: Side
  data: CardData
  selected?: string | null
  onSelect?: (id: string | null) => void
  onChange?: (el: El) => void
  /** Хэрэглэгч зөвхөн текст, лого, QR-ийг зөөнө; админ бүгдийг */
  movable?: (el: El) => boolean
  guides?: boolean
  className?: string
  /** BizPrint тамга (усан тэмдэг) — дэлгэцийн харагдацад л, хэвлэлд орохгүй */
  stamp?: boolean
}

function boxOf(el: El, data: CardData) {
  if (el.kind === 'text') {
    const v = valueOf(el, data) || ' '
    const m = measureText(el, v)
    return { x: el.x, y: el.y, w: el.w, h: Math.max(m.h, el.size * 0.3528 * 1.2) }
  }
  if (el.kind === 'qr') return { x: el.x, y: el.y, w: el.w, h: el.w }
  return { x: el.x, y: el.y, w: el.w, h: Math.max(el.h, 0.8) }
}

export default function CardCanvas({ side, data, selected, onSelect, onChange, movable = () => true, guides = true, className = '', stamp = false }: CanvasProps) {
  // Тайралтын хэмжээ загвар бүрт өөр (90×55, 85×55, босоо, квадрат…)
  const FW = TRIM.w + 2 * BLEED
  const FH = TRIM.h + 2 * BLEED
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [width, setWidth] = useState(0)
  const [tick, setTick] = useState(0)
  const drag = useRef<{ id: string; mode: 'move' | 'size'; sx: number; sy: number; el: El } | null>(null)

  useLayoutEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    setWidth(el.clientWidth)
    return () => ro.disconnect()
  }, [])

  // фонт, зураг ачаалагдмагц дахин зурна
  useEffect(() => {
    let alive = true
    prepare({ front: side, back: null }, data).then(() => alive && setTick((t) => t + 1))
    return () => { alive = false }
  }, [side, data])

  useEffect(() => {
    const c = canvas.current
    if (!c || !width) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    const s = (width / FW) * dpr
    c.width = Math.round(FW * s)
    c.height = Math.round(FH * s)
    drawSide(c.getContext('2d')!, side, { s, withBleed: true, data, placeholders: true })
  }, [side, data, width, tick, FW, FH])

  const mmPerPx = width ? FW / width : 1
  const onDown = (e: React.PointerEvent, el: El, mode: 'move' | 'size') => {
    e.stopPropagation()
    onSelect?.(el.id)
    if (!onChange || !movable(el)) return
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { id: el.id, mode, sx: e.clientX, sy: e.clientY, el }
  }
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || !onChange) return
    const dx = (e.clientX - d.sx) * mmPerPx
    const dy = (e.clientY - d.sy) * mmPerPx
    const r = (n: number) => Math.round(n * 2) / 2
    const el = d.el
    if (d.mode === 'move') {
      let x = r(el.x + dx)
      const b = boxOf(el, data)
      if (Math.abs(x + b.w / 2 - TRIM.w / 2) < 1) x = r(TRIM.w / 2 - b.w / 2) // голд наалдана
      onChange({ ...el, x, y: r(el.y + dy) } as El)
    } else {
      const w = Math.max(3, r(el.w + dx))
      if (el.kind === 'qr') onChange({ ...el, w })
      else if (el.kind === 'text') onChange({ ...el, w })
      else onChange({ ...el, w, h: Math.max(0.3, r(el.h + dy)) } as El)
    }
  }
  const onUp = () => { drag.current = null }

  return (
    <div
      ref={wrap}
      className={`relative w-full select-none overflow-hidden rounded-md bg-gray-200 shadow-[0_10px_30px_-12px_rgba(15,23,42,.35)] ${className}`}
      style={{ aspectRatio: `${FW} / ${FH}`, touchAction: 'none' }}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerDown={() => onSelect?.(null)}
    >
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" onContextMenu={(e) => e.preventDefault()} draggable={false} />
      {stamp && <StampOverlay />}
      {guides && (
        <div className="pointer-events-none absolute inset-0">
          {/* bleed бүс — тайрагдаж хаягдана */}
          <div className="absolute inset-0" style={{ boxShadow: `inset 0 0 0 ${(BLEED / FW) * width}px rgba(255,255,255,.45)` }} />
          <div className="absolute border border-red-500/70" style={{ left: pct(BLEED, FW), top: pct(BLEED, FH), width: pct(TRIM.w, FW), height: pct(TRIM.h, FH) }} />
          <div className="absolute border border-dashed border-sky-500/70" style={{ left: pct(BLEED + SAFE, FW), top: pct(BLEED + SAFE, FH), width: pct(TRIM.w - 2 * SAFE, FW), height: pct(TRIM.h - 2 * SAFE, FH) }} />
        </div>
      )}
      {onSelect &&
        side.els.map((el) => {
          const b = boxOf(el, data)
          const sel = selected === el.id
          const canMove = !!onChange && movable(el)
          return (
            <div
              key={el.id}
              onPointerDown={(e) => onDown(e, el, 'move')}
              className={`absolute rounded-[2px] ${sel ? 'outline outline-2 outline-blue-600' : 'hover:outline hover:outline-1 hover:outline-blue-400/70'} ${canMove ? 'cursor-move' : 'cursor-pointer'}`}
              style={{ left: pct(BLEED + b.x, FW), top: pct(BLEED + b.y, FH), width: pct(b.w, FW), height: pct(b.h, FH) }}
            >
              {sel && canMove && (
                <span
                  onPointerDown={(e) => onDown(e, el, 'size')}
                  className="absolute -bottom-1.5 -right-1.5 h-3 w-3 cursor-nwse-resize rounded-sm border-2 border-white bg-blue-600 shadow"
                />
              )}
            </div>
          )
        })}
    </div>
  )
}

/** Дэлгэцийн усан тэмдэг: «bizprint.mn» хөндлөн давтагдана (хэвлэлийн PDF-д байхгүй) */
export function StampOverlay({ opacity = 0.09 }: { opacity?: number }) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='180' height='90'><text x='0' y='55' transform='rotate(-20 90 45)' font-family='Arial' font-size='16' font-weight='700' fill='%23000'>bizprint.mn</text></svg>`
  return <div aria-hidden className="pointer-events-none absolute inset-0" style={{ opacity, backgroundImage: `url("data:image/svg+xml;utf8,${svg}")`, backgroundRepeat: 'repeat' }} />
}
