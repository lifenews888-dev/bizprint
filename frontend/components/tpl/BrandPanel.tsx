'use client'
/** «Миний мэдээлэл» — нэг удаа бөглөхөд бүх загварт нэр, утас, лого, зураг, брэндийн өнгө автоматаар орно */
import { ImagePlus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { Brand } from '@/lib/tpl/engine'
import { readImage } from '@/lib/tpl/image'

const FIELDS: [keyof Brand, string, string][] = [
  ['name', 'Байгууллагын нэр', 'ж: Сарана гоо сайхан'],
  ['slogan', 'Уриа, үйл ажиллагаа', 'ж: Таны гоо сайхны төв'],
  ['phone', 'Утас', 'ж: 9911 2233'],
  ['email', 'И-мэйл', 'ж: info@sarana.mn'],
  ['web', 'Вэб / Facebook', 'ж: www.sarana.mn'],
  ['address', 'Хаяг', 'ж: СБД, 1-р хороо, Их тойруу 12'],
  ['regNo', 'Регистрийн дугаар', 'ж: 6543210'],
]

export default function BrandPanel({ brand, onChange, compact = false }: { brand: Brand; onChange: (b: Brand) => void; compact?: boolean }) {
  const [err, setErr] = useState('')
  const up = async (f: File | undefined, kind: 'logo' | 'photo') => {
    if (!f) return
    setErr('')
    try {
      const { url, ar } = await readImage(f, kind === 'logo' ? 1200 : 1800)
      onChange(kind === 'logo' ? { ...brand, logo: url, logoAR: ar } : { ...brand, photos: [...brand.photos, url].slice(-4) })
    } catch (e) { setErr(e instanceof Error ? e.message : 'Зураг оруулахад алдаа гарлаа') }
  }
  return (
    <div className={`grid gap-3 ${compact ? '' : 'sm:grid-cols-2 lg:grid-cols-3'}`}>
      {FIELDS.map(([k, label, ph]) => (
        <label key={k} className="block text-[14px]">
          <span className="mb-1 block font-semibold text-gray-700">{label}</span>
          <input value={String(brand[k] ?? '')} onChange={(e) => onChange({ ...brand, [k]: e.target.value })} placeholder={ph} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 outline-none focus:border-gray-400" />
        </label>
      ))}
      <div className="text-[14px]">
        <span className="mb-1 block font-semibold text-gray-700">Лого</span>
        <div className="flex items-center gap-2">
          {brand.logo ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={brand.logo} alt="Лого" className="h-11 max-w-[120px] rounded-lg border border-gray-200 bg-white object-contain p-1" />
              <button onClick={() => onChange({ ...brand, logo: '', logoAR: 0 })} className="rounded-full p-2 text-gray-500 hover:bg-gray-100" aria-label="Лого хасах"><Trash2 className="h-4 w-4" /></button>
            </>
          ) : (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-gray-300 px-3 py-2.5 text-gray-600 hover:border-gray-400">
              <ImagePlus className="h-4 w-4" /> Лого оруулах (PNG)
              <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={(e) => { void up(e.target.files?.[0], 'logo'); e.target.value = '' }} />
            </label>
          )}
        </div>
      </div>
      <div className="text-[14px]">
        <span className="mb-1 block font-semibold text-gray-700">Зураг (бараа, байр, баг)</span>
        <div className="flex flex-wrap items-center gap-2">
          {brand.photos.map((p, i) => (
            <button key={i} onClick={() => onChange({ ...brand, photos: brand.photos.filter((_, j) => j !== i) })} className="group relative" aria-label="Зураг хасах">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-11 w-11 rounded-lg object-cover" />
              <span className="absolute inset-0 hidden items-center justify-center rounded-lg bg-black/50 group-hover:flex"><Trash2 className="h-4 w-4 text-white" /></span>
            </button>
          ))}
          {brand.photos.length < 4 && (
            <label className="inline-flex h-11 cursor-pointer items-center gap-1 rounded-xl border border-dashed border-gray-300 px-3 text-gray-600 hover:border-gray-400">
              <ImagePlus className="h-4 w-4" /> Нэмэх
              <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { void up(e.target.files?.[0], 'photo'); e.target.value = '' }} />
            </label>
          )}
        </div>
      </div>
      <div className="text-[14px]">
        <span className="mb-1 block font-semibold text-gray-700">Брэндийн өнгө</span>
        <div className="flex items-center gap-2">
          <input type="color" value={brand.color1} onChange={(e) => onChange({ ...brand, color1: e.target.value, useColors: true })} className="h-11 w-12 cursor-pointer rounded-lg border border-gray-200" aria-label="Үндсэн өнгө" />
          <input type="color" value={brand.color2} onChange={(e) => onChange({ ...brand, color2: e.target.value, useColors: true })} className="h-11 w-12 cursor-pointer rounded-lg border border-gray-200" aria-label="Хоёрдогч өнгө" />
          <label className="flex items-center gap-2 text-gray-700">
            <input type="checkbox" checked={brand.useColors} onChange={(e) => onChange({ ...brand, useColors: e.target.checked })} className="h-4 w-4" />
            Бүх загварт хэрэглэх
          </label>
        </div>
      </div>
      {err && <p className="text-[13px] text-red-600">{err}</p>}
    </div>
  )
}
