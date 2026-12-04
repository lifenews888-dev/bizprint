'use client'

import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { fmt, getItem, priceLine, type Item, type Line, type Priced, type ProductType } from '@/lib/pricing'
import { countLetters } from '@/lib/pricing/sign'
import { Stepper, input, label } from './ItemBuilder'
import { BLUE } from './blue'

/**
 * Биет үсгийн хаягийн тооцоолуур — хаягийн текстээ бичихэд мөр бүрийн үсгийг тоолж,
 * албан жагсаалтын «нэг үсгийн үнэ»-ээр (өндрөөр) бодно. Лого м²-аар, нэмэлт (реле, тог бууруулагч, кран) тоогоор.
 * Үнийг зөвхөн каталогийн мөрүүд (сагс → сервер дахин шалгана) гаргана — энд шинэ үнэ зохиохгүй.
 */

export type SignLine = { text: string; code: string }
type Group = { line: Line; priced: Priced }


const heightOf = (it: Item) => Number((it.option || '').match(/(\d+)\s*см/)?.[1] || 0)

export default function SignBuilder({ type, onAdd }: { type: ProductType; onAdd: (groups: Group[], note: string) => void }) {
  // Нэг үсгийн үнэтэй (ш) хувилбарууд — өндрөөр эрэмбэлсэн
  const sizes = useMemo(
    () => type.codes.map((c) => getItem(c)).filter((i): i is Item => !!i && i.unit === 'pcs' && !i.addon && heightOf(i) > 0).sort((a, b) => heightOf(a) - heightOf(b)),
    [type.codes],
  )
  const areaItems = useMemo(() => type.codes.map((c) => getItem(c)).filter((i): i is Item => !!i && i.unit === 'm2' && !i.addon), [type.codes])
  const addonItems = useMemo(() => (type.addons || []).map((c) => getItem(c)).filter((i): i is Item => !!i), [type.addons])
  const defCode = sizes.find((s) => heightOf(s) === 40)?.code || sizes[0]?.code || ''

  const [lines, setLines] = useState<SignLine[]>([{ text: '', code: defCode }])
  const [logo, setLogo] = useState({ on: false, code: areaItems[0]?.code || '', w: 60, h: 60 })
  const [addons, setAddons] = useState<Record<string, number>>({})
  const [measure, setMeasure] = useState(true)

  // Ижил өндрийн мөрүүдийг нэг сагсны мөр болгоно (үнэ ижил, сагс цэгцтэй)
  const groups = useMemo(() => {
    const byCode = new Map<string, { qty: number; texts: string[] }>()
    for (const l of lines) {
      const n = countLetters(l.text)
      if (!n || !l.code) continue
      const g = byCode.get(l.code) || { qty: 0, texts: [] }
      g.qty += n
      g.texts.push(l.text.trim())
      byCode.set(l.code, g)
    }
    const out: Group[] = []
    let first = true
    for (const [code, g] of byCode) {
      const activeAddons = first ? Object.fromEntries(Object.entries(addons).filter(([, n]) => n > 0)) : undefined
      const line: Line = { id: `sign-${code}-${g.texts.join('|').slice(0, 40)}`, kind: 'item', code, qty: g.qty, ...(activeAddons && Object.keys(activeAddons).length ? { addons: activeAddons } : {}) }
      const p = priceLine(line)
      if (p) out.push({ line, priced: { ...p, subtitle: `${p.subtitle} · «${g.texts.join(' / ')}» — ${g.qty} үсэг` } })
      first = false
    }
    if (logo.on && logo.code && logo.w > 0 && logo.h > 0) {
      const line: Line = { id: `sign-logo-${logo.code}-${logo.w}x${logo.h}`, kind: 'item', code: logo.code, w: logo.w / 100, h: logo.h / 100, qty: 1 }
      const p = priceLine(line)
      if (p) out.push({ line, priced: { ...p, title: `Лого — ${p.title}`, subtitle: [p.subtitle, `${logo.w}×${logo.h} см`].filter(Boolean).join(' · ') } })
    }
    return out
  }, [lines, logo, addons])

  const total = groups.reduce((s, g) => s + g.priced.inc, 0)
  const letters = lines.reduce((s, l) => s + countLetters(l.text), 0)
  const hasAddons = Object.values(addons).some((n) => n > 0)
  const ready = groups.some((g) => !g.line.id.startsWith('sign-logo')) || (logo.on && groups.length > 0)

  const setLine = (i: number, patch: Partial<SignLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  if (!sizes.length) return null

  return (
    <div className="rounded-2xl border border-gray-200 p-4 sm:p-5">
      <p className="text-[19px] font-medium text-gray-900">Хаягийнхаа текстийг бичээд үнээ шууд харах</p>
      <p className="mt-1 text-[14.5px] text-gray-600">Мөр бүрийн үсгийг автоматаар тоолно — зай, цэг, таслал тооцогдохгүй. Нэг үсгийн үнэ өндрөөрөө, албан жагсаалтаар.</p>

      <div className="mt-4 space-y-3">
        {lines.map((l, i) => {
          const n = countLetters(l.text)
          return (
            <div key={i} className="rounded-xl bg-gray-50 p-3">
              <div className="flex items-center justify-between">
                <span className={label + ' mb-1'}>{i + 1}-р мөр{n ? ` · ${n} үсэг` : ''}</span>
                {lines.length > 1 && (
                  <button type="button" onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} aria-label={`${i + 1}-р мөрийг хасах`} className="rounded-full p-1.5 text-gray-500 hover:bg-white hover:text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <input className={input} value={l.text} onChange={(e) => setLine(i, { text: e.target.value })} placeholder={i === 0 ? 'Жишээ: НОМИН ТРЕЙД' : 'Жишээ: Хүнсний дэлгүүр'} aria-label={`${i + 1}-р мөрийн текст`} maxLength={80} />
              <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label={`${i + 1}-р мөрийн үсгийн өндөр`}>
                {sizes.map((s) => (
                  <button key={s.code} type="button" role="radio" aria-checked={l.code === s.code} onClick={() => setLine(i, { code: s.code })}
                    className={`rounded-full border px-3 py-1.5 text-[14px] ${l.code === s.code ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-800 hover:border-gray-400'}`}>
                    {heightOf(s)} см
                  </button>
                ))}
              </div>
              {n > 0 && (() => { const it = getItem(l.code); return it ? <p className="mt-2 text-[14px] text-gray-600">{n} үсэг × {fmt(it.inc)} = <b className="text-gray-900">{fmt(n * it.inc)}</b></p> : null })()}
            </div>
          )
        })}
        {lines.length < 4 && (
          <button type="button" onClick={() => setLines((ls) => [...ls, { text: '', code: sizes.find((s) => heightOf(s) === 20)?.code || sizes[0].code }])}
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-4 py-2 text-[15px] text-gray-800 hover:border-gray-400">
            <Plus className="h-4 w-4" /> Мөр нэмэх
          </button>
        )}
      </div>

      {areaItems.length > 0 && (
        <div className="mt-4 rounded-xl bg-gray-50 p-3">
          <label className="flex items-center gap-2 text-[15.5px] text-gray-900">
            <input type="checkbox" checked={logo.on} onChange={(e) => setLogo({ ...logo, on: e.target.checked })} className="h-4 w-4" />
            Лого нэмэх (м²-аар)
          </label>
          {logo.on && (
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_6rem_6rem]">
              <select className={input} value={logo.code} onChange={(e) => setLogo({ ...logo, code: e.target.value })} aria-label="Логоны хийц">
                {areaItems.map((a) => <option key={a.code} value={a.code}>{a.family} — {fmt(a.inc)}/м²</option>)}
              </select>
              <input className={input} type="number" inputMode="numeric" min={5} value={logo.w} onChange={(e) => setLogo({ ...logo, w: Number(e.target.value) })} aria-label="Логоны өргөн, см" placeholder="Өргөн" />
              <input className={input} type="number" inputMode="numeric" min={5} value={logo.h} onChange={(e) => setLogo({ ...logo, h: Number(e.target.value) })} aria-label="Логоны өндөр, см" placeholder="Өндөр" />
              <p className="text-[13px] text-gray-500 sm:col-span-3">Өргөн × өндөр, сантиметрээр</p>
            </div>
          )}
        </div>
      )}

      {addonItems.length > 0 && (
        <div className="mt-4">
          <span className={label}>Нэмэлт</span>
          <div className="space-y-2">
            {addonItems.map((a) => (
              <div key={a.code} className="flex items-center justify-between gap-3">
                <span className="text-[15px] text-gray-800">{a.family} <span className="text-gray-500">· {fmt(a.inc)}</span></span>
                <Stepper value={addons[a.code] || 0} min={0} onChange={(n) => setAddons((x) => ({ ...x, [a.code]: Math.max(0, Math.round(n) || 0) }))} />
              </div>
            ))}
          </div>
        </div>
      )}

      <label className="mt-4 flex items-start gap-2 text-[15px] text-gray-800">
        <input type="checkbox" checked={measure} onChange={(e) => setMeasure(e.target.checked)} className="mt-1 h-4 w-4" />
        <span>Фасадыг хэмжүүлэх, гэрэлтүүлэг, материалыг газар дээр нь тохирох <span className="text-gray-500">(эцсийн үнийг хэмжилтийн дараа баталгаажуулна)</span></span>
      </label>

      <div className="mt-5 border-t border-gray-200 pt-4">
        {groups.length > 0 ? (
          <ul className="space-y-1 text-[14.5px] text-gray-700">
            {groups.map((g) => (
              <li key={g.line.id} className="flex justify-between gap-3"><span>{g.priced.title} · {g.priced.subtitle}</span><span className="shrink-0 font-medium text-gray-900">{fmt(g.priced.inc)}</span></li>
            ))}
          </ul>
        ) : <p className="text-[14.5px] text-gray-500">Текстээ бичихэд үнэ гарна</p>}
        <div className="mt-3 flex items-baseline justify-between">
          <span className="text-[15px] text-gray-600">Нийт{letters ? ` · ${letters} үсэг` : ''}{hasAddons ? ' · нэмэлттэй' : ''}</span>
          <span className="text-[26px] font-semibold text-gray-900">{fmt(total)}</span>
        </div>
        <p className="mt-1 text-[13px] text-gray-500">НӨАТ орсон. Суурилуулалтын нөхцөлийг захиалгын дараа тохирно. Гэрэлтэй эсэх, үсгийн материалаас үнэ хэлбэлзэж болох тул хэмжилтээр баталгаажуулна.</p>
        <button type="button" disabled={!ready} onClick={() => onAdd(groups, measure ? 'Фасадыг хэмжүүлэх, гэрэлтүүлэг/материалыг газар дээр нь тохирох' : '')}
          className="mt-4 w-full rounded-full py-3.5 text-[16px] font-medium text-white transition-colors hover:bg-[#B8431A] disabled:opacity-40" style={{ background: BLUE }}>
          Сагсанд нэмэх
        </button>
      </div>
    </div>
  )
}
