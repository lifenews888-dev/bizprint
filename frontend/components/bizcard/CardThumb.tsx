'use client'
/** Загварын жижиг зураг — дэлгэц дээр гарч ирэхэд жишээ мэдээллээр зурна */
import { useEffect, useRef, useState } from 'react'
import { SAMPLE, TRIM, type CardData, type Side } from '@/lib/bizcard/design'
import { drawSide, prepare } from '@/lib/bizcard/render'

export default function CardThumb({ side, data = SAMPLE, className = '', eager = false }: { side: Side; data?: CardData; className?: string; /** харагдахыг хүлээлгүй шууд зурна */ eager?: boolean }) {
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
      const w = c.clientWidth || 300
      const s = (w * Math.min(window.devicePixelRatio || 1, 2)) / TRIM.w
      c.width = Math.round(TRIM.w * s)
      c.height = Math.round(TRIM.h * s)
      drawSide(c.getContext('2d')!, side, { s, data })
    })
    return () => { alive = false }
  }, [seen, side, data])
  return <canvas ref={ref} className={`block w-full rounded-[6px] bg-white shadow-[0_6px_18px_-8px_rgba(15,23,42,.35)] ${className}`} style={{ aspectRatio: `${TRIM.w} / ${TRIM.h}` }} />
}
