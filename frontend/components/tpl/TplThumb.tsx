'use client'
/** Загварын жижиг зураг — дэлгэцэнд ойртох үед л загварыг үүсгэж canvas-аар зурна (олон зуун загвартай ангилалд ч хурдан). */
import { useEffect, useRef, useState } from 'react'
import { build, drawBuilt, fontsReady, prepare, type Brand, type Spec } from '@/lib/tpl/engine'

export default function TplThumb({ spec, sizeKey, brand, width = 260 }: { spec: Spec; sizeKey: string; brand: Brand; width?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [seen, setSeen] = useState(false)
  const [ratio, setRatio] = useState<number | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setSeen(true); io.disconnect() } }, { rootMargin: '400px' })
    io.observe(el)
    return () => io.disconnect()
  }, [seen])

  useEffect(() => {
    if (!seen) return
    let live = true
    void fontsReady().then(async () => {
      if (!live || !ref.current) return
      const b = build(spec, sizeKey, brand)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const draw = () => { if (live && ref.current) drawBuilt(ref.current, b, 0, { widthPx: width * dpr }) }
      setRatio(b.size.w / b.size.h)
      draw()
      await prepare(b)
      draw()
    })
    return () => { live = false }
  }, [seen, spec, sizeKey, brand, width])

  return <canvas ref={ref} className="block h-auto w-full" style={{ aspectRatio: ratio ? String(ratio) : '3 / 4' }} role="img" aria-label="Загвар" />
}
