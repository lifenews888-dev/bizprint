'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import dynamic from 'next/dynamic'
import { Plus, Trash2 } from 'lucide-react'
import type { LightEffect, LitPart, SignFont, SignState, SignWeight } from '@/lib/sign3d/engine'
import { getToken } from '@/lib/api'
import { uploadPrintFile, type PrintFile } from '@/lib/print-upload'
import type { Sign3DApi } from './Sign3DPreview'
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

// 3D харагдац — three.js зөвхөн хэрэгтэй үед ачаална
const Sign3DPreview = dynamic(() => import('./Sign3DPreview'), { ssr: false, loading: () => <div className="aspect-[16/10] w-full rounded-xl bg-[#05070d]" /> })

const LIT: Array<[LitPart, string]> = [['face', 'Нүүр'], ['halo', 'Ар (хананд туяа)'], ['side', 'Хажуу'], ['frame', 'Хүрээ']]
const EFFECTS: Array<[LightEffect, string]> = [['static', 'Тогтмол'], ['rgb', 'RGB солигдох'], ['pulse', 'Анивчих'], ['chase', 'Ээлжлэн асах']]
const DEPTHS: Array<[number, string]> = [[0, 'Авто'], [3, '3 см'], [5, '5 см'], [8, '8 см'], [10, '10 см'], [15, '15 см']]
const WEIGHTS: Array<[SignWeight, string]> = [['bold', 'Бүдүүн'], ['thin', 'Нимгэн']]
const FACES: Array<[string, string]> = [['#ffffff', 'Цагаан'], ['#fff1cf', 'Дулаан цагаан'], ['#e31e24', 'Улаан'], ['#1d6fe0', 'Цэнхэр'], ['#ffc400', 'Шар'], ['#1db954', 'Ногоон']]
const SIDES: Array<[string, string]> = [['#1b1b1b', 'Хар'], ['#c9ccd1', 'Мөнгөлөг'], ['#c8a24a', 'Алтлаг'], ['#f4f4f4', 'Цагаан']]
const FONTS: Array<[SignFont, string]> = [['roboto', 'Roboto — энгийн, тод'], ['montserrat', 'Montserrat — орчин үеийн'], ['oswald', 'Oswald — нарийн, өндөр']]
const nameOf = (list: Array<[string, string]>, v: string) => list.find(([k]) => k === v)?.[1] || v

/** design: зөвхөн 3D загвар (үнэ, сагсгүй) — м²-аар бодогддог хаягийн хуудсанд ItemBuilder-ийн дээр харуулна */
/** Захиалгын specs.sign3d — үйлдвэрлэгч biz3dsign-д шууд нээнэ */
export type Sign3DSpec = { rows: Array<{ text: string; h: number }>; font: SignFont; weight: SignWeight; lit: LitPart[]; effect: LightEffect; depth: number; light: string; side: string; frame: boolean }
export type SignDesignLink = { onNote: (note: string, spec: Sign3DSpec | null) => void; onApi: (api: Sign3DApi | null) => void }

export default function SignBuilder({ type, onAdd, initialCode, design }: { type: ProductType; initialCode?: string; onAdd: (groups: Group[], note: string, files?: PrintFile[], spec?: Sign3DSpec | null) => void; design?: SignDesignLink }) {
  // Нэг үсгийн үнэтэй (ш) хувилбарууд — өндрөөр эрэмбэлсэн
  const sizes = useMemo(
    () => type.codes.map((c) => getItem(c)).filter((i): i is Item => !!i && i.unit === 'pcs' && !i.addon && heightOf(i) > 0).sort((a, b) => heightOf(a) - heightOf(b)),
    [type.codes],
  )
  const areaItems = useMemo(() => type.codes.map((c) => getItem(c)).filter((i): i is Item => !!i && i.unit === 'm2' && !i.addon), [type.codes])
  const addonItems = useMemo(() => (type.addons || []).map((c) => getItem(c)).filter((i): i is Item => !!i), [type.addons])
  const defCode = (initialCode && sizes.some((s) => s.code === initialCode) ? initialCode : sizes.find((s) => heightOf(s) === 40)?.code) || sizes[0]?.code || ''

  const [lines, setLines] = useState<SignLine[]>([{ text: '', code: defCode }])
  const [logo, setLogo] = useState({ on: false, code: areaItems[0]?.code || '', w: 60, h: 60 })
  const [addons, setAddons] = useState<Record<string, number>>({})
  const [measure, setMeasure] = useState(true)
  const [look, setLook] = useState<{ lit: LitPart[]; light: string; side: string; effect: LightEffect; frame: boolean; depth: number; weight: SignWeight; font: SignFont; night: boolean }>(
    { lit: ['face'], light: FACES[0][0], side: SIDES[0][0], effect: 'static', frame: false, depth: 0, weight: 'bold', font: 'roboto', night: true },
  )
  const toggleLit = (p: LitPart) => setLook((x) => {
    const lit = x.lit.includes(p) ? x.lit.filter((q) => q !== p) : [...x.lit, p]
    return { ...x, lit, frame: p === 'frame' && lit.includes('frame') ? true : x.frame }
  })
  const snap = useRef<Sign3DApi | null>(null)
  const [saving, setSaving] = useState(false)
  const [logoSvg, setLogoSvg] = useState<{ name: string; svg: string } | null>(null)

  const view: SignState = useMemo(() => {
    const rows = lines.map((l) => ({ text: l.text, h: heightOf(getItem(l.code) || ({} as Item)) }))
    const empty = !rows.some((r) => r.text.trim())
    return {
      rows: empty ? [{ text: 'ТАНЫ ХАЯГ', h: rows[0]?.h || 40 }] : rows,
      ...look,
      logoSvg: logo.on && logoSvg ? logoSvg.svg : null,
      logoH: logo.on ? logo.h : 0,
    }
  }, [lines, look, logo.on, logo.h, logoSvg])
  const lookNote = [
    `3D загвар: ${FONTS.find(([k]) => k === look.font)?.[1].split(' —')[0]} фонт (${nameOf(WEIGHTS, look.weight).toLowerCase()})`,
    `гүн ${look.depth ? `${look.depth} см` : 'авто'}`,
    look.lit.length ? `гэрэлтэх: ${look.lit.map((p) => nameOf(LIT, p).toLowerCase()).join(', ')}` : 'гэрэлгүй',
    look.lit.length ? `гэрэл ${look.effect === 'rgb' ? 'RGB' : nameOf(FACES, look.light)}` : '',
    look.effect !== 'static' ? `эффект: ${nameOf(EFFECTS, look.effect)}` : '',
    `их бие ${nameOf(SIDES, look.side)}`,
    look.frame ? (look.lit.includes('frame') ? 'гэрэлтэй хүрээтэй' : 'хүрээтэй') : '',
    logo.on && logoSvg ? `лого файл: ${logoSvg.name}` : '',
  ].filter(Boolean).join(' · ')
  const extras = look.lit.includes('side') || look.lit.includes('frame') || look.frame || look.effect !== 'static'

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

  const loggedIn = useSyncExternalStore(() => () => {}, () => !!getToken(), () => true)

  const spec: Sign3DSpec | null = useMemo(() => {
    const rows = lines.filter((l) => l.text.trim()).map((l) => ({ text: l.text.trim(), h: heightOf(getItem(l.code) || ({} as Item)) }))
    return rows.length ? { rows, font: look.font, weight: look.weight, lit: look.lit, effect: look.effect, depth: look.depth, light: look.light, side: look.side, frame: look.frame } : null
  }, [lines, look])
  /** Сагсанд нэмэх: нэвтэрсэн бол 3D харагдацын зургийг (PNG) захиалгын файлд хавсаргана */
  const submit = async () => {
    const note = [lookNote, measure ? 'Фасадыг хэмжүүлэх, гэрэлтүүлэг/материалыг газар дээр нь тохирох' : ''].filter(Boolean).join(' · ')
    const files: PrintFile[] = []
    if (getToken() && snap.current) {
      setSaving(true)
      try {
        const blob = await snap.current.snapshot()
        files.push(await uploadPrintFile(new File([blob], "3d-hayag.png", { type: 'image/png' })))
      } catch { /* зураггүйгээр үргэлжилнэ — загварын тайлбар тэмдэглэлд байгаа */ }
      setSaving(false)
    }
    onAdd(groups, note, files, spec)
  }

  const setLine = (i: number, patch: Partial<SignLine>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  const designNote = useMemo(() => {
    const texts = lines.filter((l) => l.text.trim()).map((l) => `«${l.text.trim()}» ${heightOf(getItem(l.code) || ({} as Item))}см`)
    return texts.length ? `Хаягийн текст: ${texts.join(', ')} · ${lookNote}` : ''
  }, [lines, lookNote])
  const onNote = design?.onNote
  useEffect(() => { onNote?.(designNote, designNote ? spec : null) }, [onNote, designNote, spec])

  if (!sizes.length) return null

  return (
    <div className="rounded-2xl border border-gray-200 p-4 sm:p-5">
      {design ? (
        <>
          <p className="text-[19px] font-medium text-gray-900">Хаягаа 3D-ээр харах</p>
          <p className="mt-1 text-[14.5px] text-gray-600">Текстээ бичээд гэрэл, өнгө, эффектээ сонгоно. Сонгосон загвар захиалгад хавсарна, үнэ доорх хэмжээгээр бодогдоно.</p>
        </>
      ) : (
        <>
          <p className="text-[19px] font-medium text-gray-900">Хаягийнхаа текстийг бичээд үнээ шууд харах</p>
          <p className="mt-1 text-[14.5px] text-gray-600">Мөр бүрийн үсгийг автоматаар тоолно — зай, цэг, таслал тооцогдохгүй. Нэг үсгийн үнэ өндрөөрөө, албан жагсаалтаар.</p>
        </>
      )}

      <div className="mt-4">
        <Sign3DPreview state={view} onNight={(night) => setLook((x) => ({ ...x, night }))} onApi={(a) => { snap.current = a; design?.onApi(a) }} />
        <div className="mt-3 grid gap-3 rounded-xl bg-gray-50 p-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <span className={label}>Гэрэлтэх хэсэг (хэд хэдийг сонгож болно)</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Гэрэлтэх хэсэг">
              {LIT.map(([v, t]) => (
                <button key={v} type="button" aria-pressed={look.lit.includes(v)} onClick={() => toggleLit(v)} className={`rounded-full border px-3 py-1.5 text-[14px] ${look.lit.includes(v) ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-800 hover:border-gray-400'}`}>{t}</button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <span className={label}>Эффект</span>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Гэрлийн эффект">
              {EFFECTS.map(([v, t]) => (
                <button key={v} type="button" role="radio" aria-checked={look.effect === v} disabled={!look.lit.length} onClick={() => setLook((x) => ({ ...x, effect: v }))} className={`rounded-full border px-3 py-1.5 text-[14px] ${look.effect === v ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-800 hover:border-gray-400'}` + ' disabled:opacity-40'}>{t}</button>
              ))}
            </div>
          </div>
          <div>
            <span className={label}>Гэрлийн өнгө</span>
            <div className="flex flex-wrap items-center gap-2">
              {FACES.map(([v, t]) => (
                <button key={v} type="button" title={t} aria-label={t} aria-pressed={look.light === v} onClick={() => setLook((x) => ({ ...x, light: v, effect: x.effect === 'rgb' ? 'static' : x.effect }))}
                  className={`h-7 w-7 rounded-full border-2 border-white ${look.light === v && look.effect !== 'rgb' ? 'ring-2 ring-gray-900' : 'ring-1 ring-gray-300'}`} style={{ background: v }} />
              ))}
              <label title="Дурын өнгө (RGB)" className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full ring-1 ring-gray-300" style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
                <input type="color" aria-label="Дурын гэрлийн өнгө" value={look.light} onChange={(e) => setLook((x) => ({ ...x, light: e.target.value, effect: x.effect === 'rgb' ? 'static' : x.effect }))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
              </label>
            </div>
          </div>
          <div>
            <span className={label}>Их биеийн өнгө</span>
            <div className="flex flex-wrap gap-2">
              {SIDES.map(([v, t]) => (
                <button key={v} type="button" title={t} aria-label={t} aria-pressed={look.side === v} onClick={() => setLook((x) => ({ ...x, side: v }))}
                  className={`h-7 w-7 rounded-full border-2 border-white ${look.side === v ? 'ring-2 ring-gray-900' : 'ring-1 ring-gray-300'}`} style={{ background: v }} />
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <span className={label}>Үсгийн зузаан (хайрцгийн гүн)</span>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Үсгийн зузаан">
              {DEPTHS.map(([v, t]) => (
                <button key={v} type="button" role="radio" aria-checked={look.depth === v} onClick={() => setLook((x) => ({ ...x, depth: v }))} className={`rounded-full border px-3 py-1.5 text-[14px] ${look.depth === v ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-800 hover:border-gray-400'}`}>{t}</button>
              ))}
            </div>
          </div>
          <div>
            <span className={label}>Үсгийн зураас</span>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Үсгийн зураас">
              {WEIGHTS.map(([v, t]) => (
                <button key={v} type="button" role="radio" aria-checked={look.weight === v} onClick={() => setLook((x) => ({ ...x, weight: v }))} className={`rounded-full border px-3 py-1.5 text-[14px] ${look.weight === v ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-200 bg-white text-gray-800 hover:border-gray-400'}`}>{t}</button>
              ))}
            </div>
          </div>
          <div>
            <span className={label}>Хүрээ</span>
            <label className="flex items-center gap-2 text-[14.5px] text-gray-800">
              <input type="checkbox" className="h-4 w-4" checked={look.frame} onChange={(e) => setLook((x) => ({ ...x, frame: e.target.checked, lit: e.target.checked ? x.lit : x.lit.filter((q) => q !== 'frame') }))} />
              Хаягийг хүрээлсэн тууз
            </label>
          </div>
          <div className="sm:col-span-2">
            <label className={label} htmlFor="sign-font">Фонт</label>
            <select id="sign-font" className={input} value={look.font} onChange={(e) => setLook((x) => ({ ...x, font: e.target.value as SignFont }))}>
              {FONTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </div>
        </div>
        {extras && !design && <p className="mt-2 rounded-lg bg-[#FFF2EC] p-2.5 text-[13px] text-[#B8431A]">Хажуу/хүрээний гэрэл, RGB болон эффектийн нэмэлт (RGB LED, удирдлагын блок) үнийг хэмжилтийн дараа тооцож баталгаажуулна.</p>}
        <p className="mt-2 text-[13px] text-gray-500">3D зураг нь ойролцоо харагдац — өнгө, гэрэлтүүлгийг хэмжилтийн үеэр бодитоор тохирно. Үнэ доорх албан жагсаалтаар бодогдоно.</p>
      </div>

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
              {!design && n > 0 && (() => { const it = getItem(l.code); return it ? <p className="mt-2 text-[14px] text-gray-600">{n} үсэг × {fmt(it.inc)} = <b className="text-gray-900">{fmt(n * it.inc)}</b></p> : null })()}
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

      {design && (
        <label className="mt-4 block rounded-xl bg-gray-50 p-3 text-[14px] text-gray-700">
          <span className="block">Логоны SVG файл (заавал биш) — 3D дээр товойж харагдана</span>
          <input type="file" accept=".svg,image/svg+xml" className="mt-1 block text-[14px]"
            onChange={async (e) => { const f = e.target.files?.[0]; const v = f && f.size < 2_000_000 ? { name: f.name, svg: await f.text() } : null; setLogoSvg(v); setLogo((x) => ({ ...x, on: !!v, h: 0 })) }} />
        </label>
      )}

      {!design && areaItems.length > 0 && (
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
              <label className="text-[14px] text-gray-700 sm:col-span-3">
                <span className="block">Логоны SVG файл (заавал биш) — 3D дээр товойж харагдана</span>
                <input type="file" accept=".svg,image/svg+xml" className="mt-1 block text-[14px]"
                  onChange={async (e) => { const f = e.target.files?.[0]; setLogoSvg(f && f.size < 2_000_000 ? { name: f.name, svg: await f.text() } : null) }} />
              </label>
            </div>
          )}
        </div>
      )}

      {!design && (<>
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
        {total > 0 && <div className="mt-3 flex items-baseline justify-between">
          <span className="text-[15px] text-gray-600">Нийт{letters ? ` · ${letters} үсэг` : ''}{hasAddons ? ' · нэмэлттэй' : ''}</span>
          <span className="text-[26px] font-semibold text-gray-900">{fmt(total)}</span>
        </div>}
        <p className="mt-1 text-[13px] text-gray-500">НӨАТ орсон. Суурилуулалтын нөхцөлийг захиалгын дараа тохирно. Гэрэлтэй эсэх, үсгийн материалаас үнэ хэлбэлзэж болох тул хэмжилтээр баталгаажуулна.</p>
        <button type="button" disabled={!ready || saving} onClick={() => void submit()}
          className="mt-4 w-full rounded-full py-3.5 text-[16px] font-medium text-white transition-colors hover:bg-[#B8431A] disabled:opacity-40" style={{ background: BLUE }}>
          {saving ? '3D зургийг хадгалж байна…' : 'Сагсанд нэмэх'}
        </button>
        {!loggedIn && <p className="mt-2 text-center text-[13px] text-gray-500">Нэвтэрсэн бол таны 3D загварын зураг захиалгад автоматаар хавсарна.</p>}
      </div>
      </>)}
    </div>
  )
}
