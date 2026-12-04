'use client'

import { useEffect, useRef, useState } from 'react'
import type { SignScene, SignState } from '@/lib/sign3d/engine'

/**
 * Хаягийн 3D харагдац — three.js-ийг зөвхөн энэ компонент дэлгэцэнд орж ирэхэд ачаална.
 * Дэлгэцээс гарвал зурахаа зогсооно (батарей, CPU хэмнэнэ).
 */
export type Sign3DApi = { snapshot: () => Promise<Blob> }

export default function Sign3DPreview({ state, onNight, onApi }: { state: SignState; onNight: (night: boolean) => void; onApi?: (api: Sign3DApi | null) => void }) {
  const wrap = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<SignScene | null>(null)
  const latest = useRef(state)
  const apiCb = useRef(onApi)
  useEffect(() => { apiCb.current = onApi }, [onApi])
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [dims, setDims] = useState<[number, number] | null>(null)

  useEffect(() => { latest.current = state }, [state])

  // Дэлгэцэнд ойртоход л ачаална
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    let disposed = false
    let visible = false
    const io = new IntersectionObserver(async ([e]) => {
      visible = e.isIntersecting
      if (visible && !scene.current && !disposed) {
        setStatus('loading')
        try {
          const { SignScene } = await import('@/lib/sign3d/engine')
          if (disposed || !canvas.current) return
          const s = new SignScene(canvas.current)
          s.onSize = (w, h) => setDims(w ? [w, h] : null)
          scene.current = s
          await s.update(latest.current)
          s.start()
          setStatus('ready')
          apiCb.current?.({ snapshot: () => s.snapshot() })
        } catch {
          setStatus('error')
        }
      } else if (scene.current) {
        if (visible) scene.current.start()
        else scene.current.stop()
      }
    }, { rootMargin: '200px' })
    io.observe(el)
    return () => { disposed = true; io.disconnect(); apiCb.current?.(null); scene.current?.dispose(); scene.current = null }
  }, [])

  useEffect(() => { void scene.current?.update(state) }, [state])

  const seg = (on: boolean) => `rounded-full px-3.5 py-1.5 text-[13px] font-semibold ${on ? 'bg-gray-900 text-white' : 'text-gray-900'}`

  return (
    <div ref={wrap} className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-[#05070d]">
      <canvas ref={canvas} className="block h-full w-full touch-none" aria-label="Хаягийн 3D харагдац" />
      <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
        <span className="pointer-events-auto rounded-full bg-white/90 px-3 py-1.5 text-[13px] font-semibold text-gray-900">
          {dims ? `${dims[0]} × ${dims[1]} см` : '3D харагдац'}
        </span>
        <div className="pointer-events-auto inline-flex rounded-full bg-white/90 p-[3px]" role="group" aria-label="Өдөр эсвэл шөнө">
          <button type="button" aria-pressed={!state.night} onClick={() => onNight(false)} className={seg(!state.night)}>Өдөр</button>
          <button type="button" aria-pressed={state.night} onClick={() => onNight(true)} className={seg(state.night)}>Шөнө</button>
        </div>
      </div>
      {status !== 'ready' && (
        <p className="absolute inset-0 flex items-center justify-center text-[14px] text-white/70">
          {status === 'error' ? '3D харагдац энэ төхөөрөмж дээр ажиллахгүй байна' : '3D ачаалж байна…'}
        </p>
      )}
      {status === 'ready' && <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-[12px] text-white/70">Чирж эргүүлнэ · дугуй/хоёр хуруугаар ойртуулна</p>}
    </div>
  )
}
