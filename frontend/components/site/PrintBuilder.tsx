'use client'

import { useMemo, useState } from 'react'
import { ShoppingCart } from 'lucide-react'
import {
  PRINT_SIZE_LABEL,
  fmt,
  priceLine,
  printConstants,
  printInputFrom,
  type Line,
  type Priced,
  type ProductType,
} from '@/lib/pricing'
import { PRINT_RULES, isArt, printMinQty, printRound, quoteBoth, sanitizePrintInput, type CalcInput, type PaperFinish } from '@/lib/pricing/print-engine'
import { Stepper } from './ItemBuilder'

/*
 * Ном, сэтгүүл, каталог, олон нүүртэй хэвлэл: хэрэглэгч хэмжээ, нүүр, цаас, хавтсаа оруулахад
 * дижитал болон офсет хэвлэлийн үнийг зэрэг бодож харуулна (lib/pricing/print-engine.ts — серверт ижил томьёо).
 */

const select = 'w-full max-w-[420px] cursor-pointer rounded-lg border border-gray-300 bg-white px-3.5 py-3 text-[16px] text-gray-900 outline-none focus:border-[#D9531F] focus:ring-2 focus:ring-[#D9531F]/20'
const plabel = 'mb-2 block text-[16px] text-gray-800'
const pill = (on: boolean) =>
  `rounded-full border px-4 py-2 text-[15px] transition-colors ${on ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 bg-white text-gray-800 hover:border-gray-500'}`
let seq = 0
const uid = () => `p${Date.now().toString(36)}${(seq++).toString(36)}`

type Props = {
  type: ProductType
  actionLabel: string
  onAction: (line: Line, priced: Priced) => void
}

export default function PrintBuilder({ type, actionLabel, onAction }: Props) {
  const d = type.print!
  const C = useMemo(() => printConstants(), [])
  const sizes = d.sizes?.length ? d.sizes : ['A4', 'A5', 'B5']
  const [inp, setInp] = useState<CalcInput>(() => ({ ...printInputFrom(d), coverColorMode: 'color' }))
  const [method, setMethod] = useState<'digital' | 'offset' | null>(null)
  const set = <K extends keyof CalcInput>(k: K, v: CalcInput[K]) => setInp((x) => ({ ...x, [k]: v }))

  // Ном, сэтгүүлд нугалаа хавсралтын үнэд багтана — зөвхөн хуудсан бараанд (брошур, флаер) сонгоно
  // Хамгийн бага захиалга (1 ширхэг брошур хэвлэдэггүй) ба үйлдвэрлэлд нийцэхгүй сонголтыг engine засна
  const clean = useMemo(() => {
    const c = sanitizePrintInput(inp, C)
    const o = d.sheet ? c : { ...c, folding: false }
    return { ...o, quantity: Math.max(printMinQty(o), o.quantity) }
  }, [inp, C, d.sheet])
  const minQ = printMinQty(clean)
  const innerLimited = !!clean.bindingType && clean.bindingType !== 'Спираль'
  const surface = clean.hasCover ? clean.coverGsm : clean.paperGsm
  const blocked: Record<string, string | null> = {
    folding: null,
    uvCoating: surface < PRINT_RULES.uvMinGsm ? `${PRINT_RULES.uvMinGsm} г-аас зузаан цаасанд` : null,
    dieCutting: !clean.hasCover && clean.paperGsm < PRINT_RULES.dieCutMinGsm ? `${PRINT_RULES.dieCutMinGsm} г-аас зузаан цаасанд` : null,
    embossing: surface < PRINT_RULES.embossMinGsm ? `${PRINT_RULES.embossMinGsm} г-аас зузаан цаасанд` : null,
  }
  const q = useMemo(() => quoteBoth(clean, C), [clean, C])
  // Хэт жижиг ажилд (100 ш хүртэл, эсвэл машинаар цөөн хуудас) офсет хийхгүй — дижиталаар
  const chosen = method === 'offset' && !q.offsetOk ? 'digital' : method || q.recommended
  const pagesPerSig = clean.paperSize === 'custom' ? 2 : C.pagesPerSignature[clean.paperSize] || 4
  const line: Line = { id: 'draft', kind: 'print', code: type.codes[0], qty: clean.quantity, spec: { ...clean, method: chosen } }
  const priced = priceLine(line)

  // Бэлэн үнийн хүснэгт (MOO, Vistaprint маягаар): хэмжээ × тоо ширхэг — одоогийн цаас, өнгө, нүүрээр, хамгийн хямд аргаар
  const QTYS = (d.sheet ? [50, 100, 250, 500, 1000, 2500, 5000] : [20, 50, 100, 300, 500, 1000]).filter((n) => n >= minQ)
  const grid = useMemo(() => sizes.map((s) => QTYS.map((n) => {
    const qq = quoteBoth(sanitizePrintInput({ ...clean, paperSize: s, quantity: n, method: undefined }, C), C)
    return printRound(qq[qq.recommended].total)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  })), [clean, C, sizes.join(','), d.sheet])

  const card = (m: 'digital' | 'offset') => {
    const r = m === 'digital' ? q.digital : q.offset
    const total = printRound(r.total)
    const on = chosen === m
    const off = m === 'offset' && !q.offsetOk
    if (off) {
      return (
        <div key={m} className="relative rounded-2xl border border-dashed border-gray-200 bg-gray-50 p-4 text-left">
          <span className="block text-[14px] font-medium text-gray-500">Офсет хэвлэл</span>
          <span className="mt-1 block text-[15px] text-gray-600">Энэ тоонд хийхгүй</span>
          <span className="mt-1.5 block text-[12.5px] text-gray-500">{clean.quantity <= (C.offsetMinQty || 101) - 1 ? `${(C.offsetMinQty || 101) - 1} ширхэг хүртэл зөвхөн дижитал хэвлэл` : 'Хэт жижиг ажил — тоо нэмбэл офсетоор хямдарна'}</span>
        </div>
      )
    }
    return (
      <button key={m} type="button" onClick={() => setMethod(m)} aria-pressed={on}
        className={`relative rounded-2xl border p-4 text-left transition-colors ${on ? 'border-[#D9531F] bg-[#D9531F]/[0.06] ring-2 ring-[#D9531F]/20' : 'border-gray-200 bg-white hover:border-gray-400'}`}>
        {q.recommended === m && <span className="absolute right-3 top-3 rounded-full bg-emerald-50 px-2 py-0.5 text-[12px] font-medium text-emerald-700">Хямд</span>}
        <span className="block text-[14px] font-medium text-gray-600">{m === 'digital' ? 'Дижитал хэвлэл' : 'Офсет хэвлэл'}</span>
        <span className="mt-1 block text-[22px] font-bold text-gray-900">{fmt(total).replace('₮', ' ₮')}</span>
        <span className="block text-[13.5px] text-gray-500">{fmt(Math.round(total / clean.quantity))}/ш · НӨАТ орсон</span>
        <span className="mt-1.5 block text-[12.5px] text-gray-500">{m === 'digital' ? 'Бага тиражид. Нийт нүүр ихсэх тусам шатлалаар хямдарна' : 'Бэлтгэлийн зардалтай — тоо ихсэх тусам нэгж үнэ огцом буурна'}</span>
      </button>
    )
  }

  const act = () => {
    if (!priced || priced.inc <= 0) return
    onAction({ ...line, id: uid() }, priced)
  }

  return (
    <div>
      <div className="grid gap-3 pb-4 sm:grid-cols-2">{card('digital')}{card('offset')}</div>
      <div className="mb-4 overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full min-w-[420px] text-[14px]">
          <caption className="px-3.5 pt-3 text-left text-[15px] font-medium text-gray-900">Бэлэн үнэ <span className="text-[13px] font-normal text-gray-500">— хэмжээ, тоогоо дарж сонгоно · НӨАТ орсон</span></caption>
          <thead><tr className="text-left text-[13px] text-gray-500"><th className="px-3.5 py-2 font-normal">Тоо</th>{sizes.map((s) => <th key={s} className="px-3 py-2 font-normal">{s}</th>)}</tr></thead>
          <tbody>
            {QTYS.map((n, qi) => (
              <tr key={n} className="border-t border-gray-100">
                <td className="px-3.5 py-2 text-gray-700">{n.toLocaleString('en-US')} ш</td>
                {sizes.map((s, si) => {
                  const on = clean.paperSize === s && clean.quantity === n
                  const v = grid[si][qi]
                  return (
                    <td key={s} className="px-1.5 py-1">
                      <button type="button" onClick={() => { setInp((x) => ({ ...x, paperSize: s, quantity: n })); setMethod(null) }}
                        className={`w-full rounded-lg px-2 py-1.5 text-left transition-colors ${on ? 'bg-[#D9531F] text-white' : 'hover:bg-[#D9531F]/10'}`}>
                        <span className="block font-medium">{fmt(v)}</span>
                        <span className={`block text-[12px] ${on ? 'text-white/80' : 'text-gray-500'}`}>{fmt(Math.round(v / n))}/ш</span>
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {priced?.warning && <p className="-mt-1 pb-3 text-[14px] text-amber-700">{priced.warning}</p>}

      <div className="space-y-5 border-y border-gray-200 py-5">
        <div>
          <span className={plabel}>Хэмжээ</span>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => (
              <button key={s} type="button" className={pill(inp.paperSize === s)} onClick={() => set('paperSize', s)} title={PRINT_SIZE_LABEL[s]}>{s}</button>
            ))}
            <button type="button" className={pill(inp.paperSize === 'custom')} onClick={() => setInp((x) => ({ ...x, paperSize: 'custom', customW: x.customW || 200, customH: x.customH || 280 }))}>Өөр хэмжээ</button>
          </div>
          {inp.paperSize === 'custom' ? (
            <div className="mt-3 grid max-w-[340px] grid-cols-2 gap-3">
              <label className="text-[15px] text-gray-600">Өргөн (мм)<input type="number" min={50} value={inp.customW || ''} onChange={(e) => set('customW', Number(e.target.value))} className={`${select} mt-1`} /></label>
              <label className="text-[15px] text-gray-600">Өндөр (мм)<input type="number" min={50} value={inp.customH || ''} onChange={(e) => set('customH', Number(e.target.value))} className={`${select} mt-1`} /></label>
            </div>
          ) : (
            <p className="mt-2 text-[13.5px] text-gray-500">{PRINT_SIZE_LABEL[inp.paperSize] || inp.paperSize}</p>
          )}
        </div>

        <div className="grid max-w-[640px] gap-4 sm:grid-cols-2">
          {d.sheet ? (
            <div>
              <span className={plabel}>Хэвлэх тал</span>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={pill(inp.totalPages === 1)} onClick={() => set('totalPages', 1)}>Нэг тал</button>
                <button type="button" className={pill(inp.totalPages === 2)} onClick={() => set('totalPages', 2)}>Хоёр тал</button>
              </div>
            </div>
          ) : (
            <label className="block">
              <span className={plabel}>Дотор нүүрний тоо</span>
              <input type="number" min={1} step={pagesPerSig} value={inp.totalPages || ''} onChange={(e) => set('totalPages', Number(e.target.value))} className={select} />
              <span className="mt-1 block text-[13px] text-gray-500">Хавтасгүй тоо. {pagesPerSig}-оор хуваагдах тоо хэмнэлттэй.</span>
            </label>
          )}
          <label className="block">
            <span className={plabel}>{d.sheet ? 'Цаас' : 'Дотор цаас'}</span>
            <select className={select} value={clean.paperGsm} onChange={(e) => set('paperGsm', Number(e.target.value))}>
              {C.paperPrices.filter((p) => !innerLimited || p.gsm <= PRINT_RULES.innerMaxGsm).map((p) => <option key={p.gsm} value={p.gsm}>{p.label}</option>)}
            </select>
            {innerLimited && <span className="mt-1 block text-[13px] text-gray-500">Наалт, хатуу хавтастай номын дотор цаас {PRINT_RULES.innerMaxGsm} г хүртэл.</span>}
          </label>
          {isArt(C, clean.paperGsm) && (
            <div>
              <span className={plabel}>{d.sheet ? 'Цаасны гадаргуу' : 'Дотор цаасны гадаргуу'}</span>
              <div className="flex flex-wrap gap-2">
                {(['gloss', 'matte'] as PaperFinish[]).map((f) => (
                  <button key={f} type="button" className={pill(clean.paperFinish === f)} onClick={() => set('paperFinish', f)}>{f === 'gloss' ? 'Гялгар' : 'Матт'}</button>
                ))}
              </div>
            </div>
          )}
        </div>
        <p className="-mt-2 max-w-[640px] text-[13px] leading-relaxed text-gray-500">Офсет цаас — бүрэлтгүй, бичихэд тохиромжтой. Арт цаас — бүрэлттэй, өнгө тод гардаг (гялгар эсвэл матт).</p>

        <div>
          <span className={plabel}>{d.sheet ? 'Хэвлэл' : 'Дотор хэвлэл'}</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={pill(inp.colorMode === 'color')} onClick={() => set('colorMode', 'color')}>Өнгөт</button>
            <button type="button" className={pill(inp.colorMode === 'bw')} onClick={() => set('colorMode', 'bw')}>Хар цагаан</button>
          </div>
        </div>

        {!d.sheet && <div className="space-y-3">
          <label className="flex cursor-pointer items-center gap-2.5 text-[16px] text-gray-800">
            <input type="checkbox" checked={inp.hasCover} onChange={(e) => set('hasCover', e.target.checked)} className="h-4 w-4 accent-[#D9531F]" /> Хавтастай
          </label>
          {inp.hasCover && (
            <div className="grid max-w-[640px] gap-4 sm:grid-cols-2">
              <label className="block">
                <span className={plabel}>Хавтасны цаас</span>
                <select className={select} value={clean.coverGsm} onChange={(e) => set('coverGsm', Number(e.target.value))}>
                  {C.paperPrices.filter((p) => p.gsm >= Math.max(150, clean.paperGsm)).map((p) => <option key={p.gsm} value={p.gsm}>{p.label}</option>)}
                </select>
              </label>
              {isArt(C, clean.coverGsm) && (
                <div>
                  <span className={plabel}>Хавтасны гадаргуу</span>
                  <div className="flex flex-wrap gap-2">
                    {(['gloss', 'matte'] as PaperFinish[]).map((f) => (
                      <button key={f} type="button" className={pill(clean.coverFinish === f)} onClick={() => set('coverFinish', f)}>{f === 'gloss' ? 'Гялгар' : 'Матт'}</button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <span className={plabel}>Хавтасны хэвлэл</span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={pill(inp.coverColorMode === 'color')} onClick={() => set('coverColorMode', 'color')}>Өнгөт</button>
                  <button type="button" className={pill(inp.coverColorMode === 'bw')} onClick={() => set('coverColorMode', 'bw')}>Хар цагаан</button>
                </div>
              </div>
            </div>
          )}

        <label className="block">
          <span className={plabel}>Хавтаслалт</span>
          <select className={select} value={clean.bindingType} onChange={(e) => set('bindingType', e.target.value)}>
            <option value="">Хавтаслалтгүй</option>
            {Object.entries(C.bindingPrices).map(([k, v]) => <option key={k} value={k}>{k} (+{fmt(v)}/ш)</option>)}
          </select>
        </label>
        </div>}

        <div>
          <span className={plabel}>Нэмэлт ажилбар <span className="text-[13.5px] text-gray-500">(UV лак, эмбосс — офсетод)</span></span>
          <div className="grid max-w-[640px] gap-2 sm:grid-cols-2">
            {([
              ['folding', 'Нугалаа'],
              ['uvCoating', 'UV лак'],
              ['dieCutting', 'Тигел (хэлбэрээр зүсэх)'],
              ['embossing', 'Эмбосс (товойлгох)'],
            ] as const).filter(([k]) => k !== 'folding' || d.sheet).map(([k, l]) => (
              <label key={k} className={`flex items-center gap-2.5 text-[16px] ${blocked[k] ? 'cursor-not-allowed text-gray-400' : 'cursor-pointer text-gray-800'}`}>
                <input type="checkbox" checked={!!clean[k]} disabled={!!blocked[k]} onChange={(e) => set(k, e.target.checked)} className="h-4 w-4 accent-[#D9531F]" /> {l}
                {blocked[k] && <span className="text-[12.5px]">({blocked[k]})</span>}
              </label>
            ))}
          </div>
        </div>

        <div>
          <span className={plabel}>Тоо ширхэг</span>
          <Stepper value={inp.quantity} onChange={(n) => set('quantity', n)} min={minQ} step={d.sheet ? 50 : 10} />
          <span className={`mt-1 block text-[13px] ${inp.quantity < minQ ? 'font-medium text-[#D9531F]' : 'text-gray-500'}`}>Хамгийн багадаа {minQ} ширхэг{inp.quantity < minQ ? ` — үнийг ${minQ} ширхгээр бодлоо` : ''}.</span>
        </div>

        <p className="text-[14px] leading-[1.55] text-gray-600">
          <span className="font-medium text-gray-900">Захиалахад хэрэгтэй: </span>{d.sheet ? 'хэвлэлийн PDF эх (тал бүр), эсвэл лого, бичвэр, зураг.' : 'хэвлэлийн PDF эх (хавтас, дотор тусдаа), эсвэл бичвэр, зураг.'} Эх бэлтгэлийг шалгаад баталгаажуулсны дараа хэвлэнэ.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-5">
        <button type="button" onClick={act} disabled={!priced || priced.inc <= 0}
          className="inline-flex h-12 items-center gap-2 rounded-full px-7 text-[16px] font-medium text-white transition-colors hover:bg-[#B8431A] disabled:opacity-40" style={{ background: '#D9531F' }}>
          <ShoppingCart className="h-4 w-4" /> {actionLabel} · {chosen === 'offset' ? 'офсет' : 'дижитал'}
        </button>
        {priced && <span className="text-[15px] text-gray-600">{fmt(priced.inc)}</span>}
      </div>
    </div>
  )
}
