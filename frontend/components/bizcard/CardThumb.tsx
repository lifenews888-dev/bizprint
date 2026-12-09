'use client'
/** Загварын жижиг зураг — дэлгэц дээр гарч ирэхэд жишээ мэдээллээр зурна */
import { useEffect, useRef, useState } from 'react'
import { SAMPLE, TRIM, setTrim, type CardData, type CardSize, type Side } from '@/lib/bizcard/design'
import { drawSide, prepare, stampCanvas } from '@/lib/bizcard/render'

export default function CardThumb({ side, data = SAMPLE, className = '', eager = false, stamp = false, size }: { side: Side; /** өөр хэмжээтэй загвар (галерейд урилга г.м.) — өгвөл тэр хэмжээгээр зурна */ size?: CardSize | null; data?: CardData; className?: string; /** харагдахыг хүлээлгүй шууд зурна */ eager?: boolean; /** BizPrint усан тэмдэг */ stamp?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [seen, setSeen] = useState(eager)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { rootMargin: '200px' })
    io.observe(c)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (!seen) return
    let alive = true
    prepare({ front: side, back: null }, data).then(() => {
      const c = ref.current
      if (!alive || !c) return
      const prev = { ...TRIM }
      if (size) setTrim(size)
      try {
        const w = c.clientWidth || 300
        const s = (w * Math.min(window.devicePixelRatio || 1, 2)) / TRIM.w
        c.width = Math.round(TRIM.w * s)
        c.height = Math.round(TRIM.h * s)
        const ctx = c.getContext('2d')!
        drawSide(ctx, side, { s, data })
        if (stamp) stampCanvas(ctx, c.width, c.height)
      } finally { if (size) setTrim(prev) }
    })
    return () => { alive = false }
  }, [seen, side, data, stamp, size?.w, size?.h, TRIM.w, TRIM.h])
  return <canvas ref={ref} onContextMenu={(e) => e.preventDefault()} draggable={false} className={`block w-full rounded-[6px] bg-white shadow-[0_6px_18px_-8px_rgba(15,23,42,.35)] ${className}`} style={{ aspectRatio: `${(size || TRIM).w} / ${(size || TRIM).h}` }} />
}
