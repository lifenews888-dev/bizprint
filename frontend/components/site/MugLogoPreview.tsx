'use client'

import { useEffect, useRef, useState } from 'react'
import { ImageUp } from 'lucide-react'

/** Аяганы төрөл бүрийн хоосон зураг ба хэвлэх хэсгийн хүрээ (1000×1000 зурган дээрх пиксел) */
const MUGS: { key: string; name: string; img: string; x0: number; x1: number; y0: number; y1: number; blend: 'multiply' | 'source-over' }[] = [{"key": "white", "name": "Энгийн цагаан", "img": "/catalog-img/mug/mug-white-tmpl.jpg", "x0": 158, "x1": 643, "y0": 120, "y1": 859, "blend": "multiply"}, {"key": "color-inside", "name": "Дотор, бариул өнгөтэй", "img": "/catalog-img/mug/mug-color-inside-tmpl.jpg", "x0": 152, "x1": 642, "y0": 127, "y1": 859, "blend": "multiply"}, {"key": "spoon", "name": "Халбагатай", "img": "/catalog-img/mug/mug-spoon-tmpl.jpg", "x0": 206, "x1": 639, "y0": 238, "y1": 859, "blend": "multiply"}, {"key": "heart-lid", "name": "Зүрхэн бариултай, тагтай", "img": "/catalog-img/mug/mug-heart-lid-tmpl.jpg", "x0": 167, "x1": 593, "y0": 128, "y1": 859, "blend": "multiply"}, {"key": "magic-black", "name": "Хувирдаг хар (халуун үед)", "img": "/catalog-img/mug/mug-magic-black-tmpl.jpg", "x0": 160, "x1": 664, "y0": 130, "y1": 859, "blend": "multiply"}, {"key": "frosted-gradient", "name": "Царцмал шилэн, өнгө уусгалттай", "img": "/catalog-img/mug/mug-frosted-gradient-tmpl.jpg", "x0": 184, "x1": 677, "y0": 120, "y1": 859, "blend": "multiply"}, {"key": "frosted-white", "name": "Царцмал шилэн, өнгөт бариултай", "img": "/catalog-img/mug/mug-frosted-white-tmpl.jpg", "x0": 339, "x1": 818, "y0": 120, "y1": 859, "blend": "multiply"}, {"key": "glass-clear", "name": "Тунгалаг шилэн", "img": "/catalog-img/mug/mug-glass-clear-tmpl.jpg", "x0": 175, "x1": 658, "y0": 159, "y1": 859, "blend": "multiply"}, {"key": "metallic", "name": "Металлик гялгар", "img": "/catalog-img/mug/mug-metallic-tmpl.jpg", "x0": 155, "x1": 646, "y0": 122, "y1": 859, "blend": "source-over"}, {"key": "color-outside", "name": "Гадна өнгөтэй", "img": "/catalog-img/mug/mug-color-outside-tmpl.jpg", "x0": 165, "x1": 644, "y0": 142, "y1": 859, "blend": "source-over"}, {"key": "special", "name": "Онцгой хэлбэр", "img": "/catalog-img/mug/mug-special-tmpl.jpg", "x0": 158, "x1": 633, "y0": 160, "y1": 857, "blend": "multiply"}] as never

/**
 * «Логогоо аяган дээр харах» — хэрэглэгч логогоо оруулахад сонгосон аяганы бодит зурган дээр
 * цилиндр хэлбэрээр нугалж тавина. Зөвхөн хөтөч дээр ажиллана, файл сервер рүү илгээгдэхгүй.
 */
export default function MugLogoPreview({ initial }: { initial?: string }) {
  const [mug, setMug] = useState(MUGS.some((m) => m.key === initial) ? initial! : MUGS[0].key)
  const [logo, setLogo] = useState<HTMLImageElement | null>(null)
  const [size, setSize] = useState(70)
  const cv = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const m = MUGS.find((x) => x.key === mug) || MUGS[0]
    const c = cv.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    let alive = true
    const bg = new window.Image()
    bg.onload = () => {
      if (!alive) return
      ctx.globalCompositeOperation = 'source-over'
      ctx.clearRect(0, 0, 1000, 1000)
      ctx.drawImage(bg, 0, 0, 1000, 1000)
      if (logo) {
        const W = m.x1 - m.x0, H = m.y1 - m.y0, R = W / 2, cx = (m.x0 + m.x1) / 2
        let pw = (W * size) / 100
        let ph = (pw * logo.height) / logo.width
        if (ph > H * 0.55) { ph = H * 0.55; pw = (ph * logo.width) / logo.height }
        const th = Math.asin(Math.min(0.98, pw / 2 / R))
        const top = m.y0 + H * 0.5 - ph / 2
        // Нугалсан логог тусдаа зурж, дараа нь аяган дээр нийлүүлнэ
        const off = document.createElement('canvas')
        off.width = 1000; off.height = 1000
        const o = off.getContext('2d')!
        for (let x = Math.floor(cx - pw / 2); x < cx + pw / 2; x++) {
          const xn = (x - cx) / R
          if (Math.abs(xn) >= 0.999) continue
          const ang = Math.asin(xn)
          if (Math.abs(ang) > th) continue
          const u = (ang / th + 1) / 2
          const sx = Math.min(logo.width - 1, Math.floor(u * logo.width))
          o.globalAlpha = Math.min(1, (1 - Math.abs(xn)) * 6)
          o.drawImage(logo, sx, 0, 1, logo.height, x, top, 1, ph)
        }
        ctx.globalCompositeOperation = m.blend
        ctx.drawImage(off, 0, 0)
        ctx.globalCompositeOperation = 'source-over'
      }
      ctx.fillStyle = '#6C2BD9'
      ctx.beginPath()
      ctx.roundRect(24, 24, 230, 52, 26)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.font = '600 28px system-ui, sans-serif'
      ctx.fillText('Жишээ загвар', 44, 60)
    }
    bg.src = m.img
    // Хуучин зураг хожуу ачаалагдаж шинэ зургийг дарахаас сэргийлнэ
    return () => { alive = false }
  }, [mug, logo, size])

  const pick = (f?: File) => {
    if (!f || !f.type.startsWith('image/')) return
    const r = new FileReader()
    r.onload = () => { const i = new window.Image(); i.onload = () => setLogo(i); i.src = String(r.result) }
    r.readAsDataURL(f)
  }

  return (
    <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-4">
      <p className="text-[17px] font-semibold text-gray-900">Логогоо аяган дээр харах</p>
      <p className="mt-1 text-[14px] text-gray-600">Аяганы төрлөө сонгоод логогоо (PNG, JPG) оруулбал хэвлэсний дараах байдлыг жишээгээр харуулна. Файл тань зөвхөн таны төхөөрөмж дээр харагдана.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <select value={mug} onChange={(e) => setMug(e.target.value)} className="h-10 rounded-lg border border-gray-300 px-3 text-[15px]">
          {MUGS.map((m) => <option key={m.key} value={m.key}>{m.name}</option>)}
        </select>
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-[15px] font-medium text-white" style={{ background: '#D9531F' }}>
          <ImageUp size={18} /> {logo ? 'Лого солих' : 'Лого оруулах'}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        {logo && (
          <label className="flex items-center gap-2 text-[14px] text-gray-600">Хэмжээ
            <input type="range" min={35} max={95} value={size} onChange={(e) => setSize(Number(e.target.value))} />
          </label>
        )}
      </div>
      <canvas ref={cv} width={1000} height={1000} className="mt-3 w-full rounded-xl bg-gray-50" />
      <p className="mt-2 text-[13px] text-gray-500">Энэ бол жишээ харагдац. Бодит хэвлэлийн өнгө, байрлал бага зэрэг ялгаатай байж болно — эх загварыг хэвлэхээс өмнө тантай батлуулна.</p>
    </div>
  )
}
