'use client'
/** Сонгосон элементийн тохиргоо — хэрэглэгчид энгийн (хэмжээ, тод, тэгшлэл, өнгө), админд бүрэн */
import { AlignCenter, AlignLeft, AlignRight, Bold, CaseUpper, Minus, Plus, Trash2 } from 'lucide-react'
import { FIELDS, FONTS, fieldLabel, type Align, type El, type FieldKey, type IconName } from '@/lib/bizcard/design'

const btn = 'inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-lg border border-gray-200 bg-white px-2 text-[12px] text-gray-700 hover:bg-gray-50'
const on = 'border-blue-600 bg-blue-50 text-blue-700'
const num = 'h-8 w-16 rounded-lg border border-gray-200 px-2 text-[12px] outline-none focus:border-blue-500'

const KIND: Record<El['kind'], string> = { text: 'Текст', logo: 'Лого', qr: 'QR код', rect: 'Дөрвөлжин', line: 'Зураас', image: 'Зураг', stamps: 'Тамганы дугуйнууд' }

/** RGB ↔ CMYK (хэвлэлийн өнгийг ойролцоогоор оруулах — хуучин засварлагчаас) */
export function hexToCmyk(hex: string): [number, number, number, number] {
  const n = parseInt((hex || '#000000').replace('#', '').padEnd(6, '0').slice(0, 6), 16)
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255
  const k = 1 - Math.max(r, g, b)
  if (k >= 1) return [0, 0, 0, 100]
  return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k].map((v) => Math.round(v * 100)) as [number, number, number, number]
}
export function cmykToHex(c: number, m: number, y: number, k: number) {
  const f = (v: number) => Math.round(255 * (1 - v / 100) * (1 - k / 100)).toString(16).padStart(2, '0')
  return `#${f(c)}${f(m)}${f(y)}`
}
function Cmyk({ color, onChange }: { color: string; onChange: (hex: string) => void }) {
  const v = hexToCmyk(color)
  return (
    <span className="flex items-center gap-1 text-[11px] text-gray-500">
      {(['C', 'M', 'Y', 'K'] as const).map((l, i) => (
        <label key={l} className="flex items-center gap-0.5">{l}
          <input type="number" min={0} max={100} className="h-7 w-11 rounded border border-gray-200 px-1 text-[11px]" value={v[i]}
            onChange={(e) => { const n = [...v] as [number, number, number, number]; n[i] = Math.max(0, Math.min(100, Number(e.target.value) || 0)); onChange(cmykToHex(...n)) }} />
        </label>
      ))}
    </span>
  )
}

export default function ElementPanel({ el, onChange, onDelete, admin = false, spot = false }: { el: El; onChange: (el: El) => void; onDelete?: () => void; admin?: boolean; spot?: boolean | string }) {
  const set = (p: Partial<El>) => onChange({ ...el, ...p } as El)
  const round = (n: number) => Math.round(n * 10) / 10
  return (
    <div className="space-y-2 rounded-xl border border-blue-100 bg-blue-50/40 p-3">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold text-gray-700">{el.kind === 'text' ? fieldLabel(el.key) : KIND[el.kind]}</span>
        {onDelete && (
          <button className={`${btn} text-red-600`} onClick={onDelete} title="Хасах"><Trash2 className="h-3.5 w-3.5" /></button>
        )}
      </div>

      {el.kind === 'text' && (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <button className={btn} title="Жижигрүүлэх" onClick={() => set({ size: Math.max(5, round(el.size - 0.5)) })}><Minus className="h-3.5 w-3.5" /></button>
            <span className="w-12 text-center text-[12px] text-gray-700">{el.size}pt</span>
            <button className={btn} title="Томруулах" onClick={() => set({ size: Math.min(40, round(el.size + 0.5)) })}><Plus className="h-3.5 w-3.5" /></button>
            <button className={`${btn} ${el.weight >= 600 ? on : ''}`} title="Тод" onClick={() => set({ weight: el.weight >= 600 ? 400 : 700 })}><Bold className="h-3.5 w-3.5" /></button>
            <button className={`${btn} ${el.upper ? on : ''}`} title="Том үсгээр" onClick={() => set({ upper: !el.upper })}><CaseUpper className="h-3.5 w-3.5" /></button>
            {(['left', 'center', 'right'] as Align[]).map((a) => {
              const I = a === 'left' ? AlignLeft : a === 'center' ? AlignCenter : AlignRight
              return <button key={a} className={`${btn} ${el.align === a ? on : ''}`} onClick={() => set({ align: a })}><I className="h-3.5 w-3.5" /></button>
            })}
            <label className={`${btn} relative cursor-pointer`} title="Өнгө">
              <span className="h-4 w-4 rounded-full border border-gray-300" style={{ background: el.color }} />
              <input type="color" className="absolute inset-0 cursor-pointer opacity-0" value={el.color} onChange={(e) => set({ color: e.target.value })} />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <select className="h-8 rounded-lg border border-gray-200 bg-white px-2 text-[12px]" value={el.font} onChange={(e) => set({ font: e.target.value })}>
              {FONTS.map((f) => <option key={f.name} value={f.name} style={{ fontFamily: f.name }}>{f.name}</option>)}
            </select>
            <select className="h-8 rounded-lg border border-gray-200 bg-white px-2 text-[12px]" value={el.icon || ''} onChange={(e) => set({ icon: (e.target.value || null) as IconName | null })}>
              <option value="">Дүрсгүй</option>
              <option value="phone">📞 Утас</option>
              <option value="mail">✉ Имэйл</option>
              <option value="web">🌐 Вэб</option>
              <option value="pin">📍 Хаяг</option>
            </select>
          </div>
          {!admin && el.key === 'custom' && (
            <input className="h-8 w-full rounded-lg border border-gray-200 px-2 text-[12.5px]" value={el.text || ''} onChange={(e) => set({ text: e.target.value })} placeholder="Бичвэр" />
          )}
          {admin && (
            <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-gray-600">
              <select className="h-8 rounded-lg border border-gray-200 bg-white px-2" value={el.key} onChange={(e) => set({ key: e.target.value as FieldKey | 'custom' })}>
                {FIELDS.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
                <option value="custom">Тогтмол текст</option>
              </select>
              {el.key === 'custom' && <input className="h-8 flex-1 rounded-lg border border-gray-200 px-2" value={el.text || ''} onChange={(e) => set({ text: e.target.value })} placeholder="Бичвэр" />}
              <label>Зай <input type="number" step="0.01" className={num} value={el.spacing || 0} onChange={(e) => set({ spacing: Number(e.target.value) || 0 })} /></label>
              <label>Мөр <input type="number" step="0.05" className={num} value={el.lh || 1.25} onChange={(e) => set({ lh: Number(e.target.value) || 1.25 })} /></label>
            </div>
          )}
        </>
      )}

      {(el.kind === 'rect' || el.kind === 'line' || (el.kind === 'qr' && admin)) && (
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-gray-600">
          <label className="flex items-center gap-1">Өнгө <input type="color" value={(el as { color?: string }).color || '#000000'} onChange={(e) => set({ color: e.target.value } as Partial<El>)} /></label>
          {el.kind === 'qr' && <label className="flex items-center gap-1">Дэвсгэр <input type="color" value={el.bg || '#ffffff'} onChange={(e) => set({ bg: e.target.value })} /></label>}
          {el.kind === 'rect' && <label>Булан <input type="number" step="0.5" className={num} value={el.radius || 0} onChange={(e) => set({ radius: Number(e.target.value) || 0 })} /></label>}
        </div>
      )}

      {admin && 'color' in el && typeof el.color === 'string' && <Cmyk color={el.color} onChange={(c) => set({ color: c } as Partial<El>)} />}

      {el.kind === 'stamps' && (
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-gray-600">
          <label className="flex items-center gap-1">Тамганы тоо
            <input type="number" min={4} max={12} className={num} value={el.count} onChange={(e) => set({ count: Math.max(4, Math.min(12, Number(e.target.value) || 10)) } as Partial<El>)} />
          </label>
          <label className="flex items-center gap-1">Өнгө <input type="color" value={el.color} onChange={(e) => set({ color: e.target.value } as Partial<El>)} /></label>
        </div>
      )}

      {(spot || admin) && (
        <label className="flex items-center gap-2 text-[12px] text-gray-700">
          <input type="checkbox" checked={!!el.spot} onChange={(e) => set({ spot: e.target.checked || undefined })} />
          {typeof spot === 'string' ? spot : 'Цэгэн лак (гялгар тодруулга) түрхэх'}
        </label>
      )}

      {admin && (
        <div className="flex flex-wrap gap-2 text-[12px] text-gray-600">
          {(['x', 'y', 'w', ...(el.kind === 'qr' || el.kind === 'text' ? [] : ['h'])] as const).map((k) => (
            <label key={k} className="flex items-center gap-1">{k.toUpperCase()}
              <input type="number" step="0.5" className={num} value={(el as unknown as Record<string, number>)[k]} onChange={(e) => set({ [k]: Number(e.target.value) || 0 } as Partial<El>)} />
            </label>
          ))}
          <span className="self-center text-gray-400">мм</span>
        </div>
      )}
      {!admin && <p className="text-[11px] text-gray-500">Чирж зөөнө · цэнхэр булангаас татаж өргөнийг өөрчилнө</p>}
    </div>
  )
}
