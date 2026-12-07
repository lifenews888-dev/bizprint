'use client'
/**
 * «Чимэглэл, өнгө» — дэвсгэрт векторын дүрс, хээ, хүрээ нэмэх, өнгөний хослол сонгох.
 * Нэг талд 4 хүртэл чимэглэл давхарлана; өнгө, тод-бүдэг, эргүүлэлтийг тус бүрд нь өөрчилнө.
 */
import { useEffect, useRef, useState } from 'react'
import { FlipHorizontal2, Trash2 } from 'lucide-react'
import { restyle, uid, type Design, type Side } from '@/lib/bizcard/design'
import { DECOS, DECO_GROUPS, PALETTES, PALETTES_MORE, contrastInk, drawDeco, type Deco } from '@/lib/bizcard/deco'

const MAX = 4

function Thumb({ bg, deco, active, onClick, title }: { bg: string; deco: Deco | null; active?: boolean; onClick: () => void; title: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    const x = c.getContext('2d')!
    const s = c.width / 90
    x.setTransform(1, 0, 0, 1, 0, 0)
    x.fillStyle = bg
    x.fillRect(0, 0, c.width, c.height)
    if (deco) drawDeco(x, deco, s)
  }, [bg, deco])
  return (
    <button type="button" title={title} onClick={onClick} className={`overflow-hidden rounded-md border ${active ? 'border-blue-600 ring-2 ring-blue-600/40' : 'border-gray-200 hover:border-blue-400'}`}>
      <canvas ref={ref} width={108} height={66} className="block h-auto w-full" />
    </button>
  )
}

export default function DecoPanel({ design, setDesign, sideKey, show = 'all' }: { design: Design; setDesign: (d: Design) => void; sideKey: 'front' | 'back'; show?: 'all' | 'palette' | 'deco' }) {
  const side = (sideKey === 'back' ? design.back : design.front) as Side
  const decos = side?.deco || []
  const [group, setGroup] = useState(DECO_GROUPS[0])
  const [more, setMore] = useState(false)
  const [colors, setColors] = useState<[string, string]>(() => [decos[0]?.c1 || '#0b5cff', decos[0]?.c2 || '#93c5fd'])
  if (!side) return null

  const put = (s: Side) => setDesign(sideKey === 'back' ? { ...design, back: s } : { ...design, front: s })
  const setDecos = (list: Deco[]) => put({ ...side, deco: list })
  const toggle = (shape: string) => {
    const has = decos.find((d) => d.shape === shape)
    if (has) return setDecos(decos.filter((d) => d !== has))
    setDecos([...decos.slice(-(MAX - 1)), { id: uid('d'), shape, c1: colors[0], c2: colors[1], op: 1, flip: 0 }])
  }
  const patch = (id: string, p: Partial<Deco>) => setDecos(decos.map((d) => (d.id === id ? { ...d, ...p } : d)))

  /** Хослол: дэвсгэр, чимэглэлийн өнгө, текстийн өнгийг нэг дор */
  const palette = (p: [string, string, string]) => {
    setColors([p[1], p[2]])
    const ink = contrastInk(p[0])
    const recolor = (s: Side | null) => s && { ...s, bgColor: p[0], deco: (s.deco || []).map((d) => ({ ...d, c1: p[1], c2: p[2] })) }
    const accent = contrastInk(p[1]) === ink ? ink : p[1]
    setDesign(restyle({ front: recolor(design.front)!, back: recolor(design.back) }, { ink, accent }))
  }

  return (
    <div className="space-y-4">
      {show !== 'deco' && <div>
        <p className="text-[12.5px] text-gray-600">Өнгөний хослол <span className="text-gray-400">— дэвсгэр, чимэглэл, текст хамт солигдоно</span></p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {(more ? [...PALETTES, ...PALETTES_MORE] : PALETTES).map((p, i) => (
            <button key={i} type="button" onClick={() => palette(p)} title="Хослол сонгох" className="flex h-7 overflow-hidden rounded-full border border-gray-300 hover:ring-2 hover:ring-blue-500">
              {p.map((c, j) => <span key={j} style={{ background: c, width: j ? 9 : 12 }} />)}
            </button>
          ))}
          <button type="button" onClick={() => setMore(!more)} className="rounded-full border border-gray-200 px-2.5 text-[12px] text-gray-600 hover:border-blue-500">{more ? 'Цөөн' : `+${PALETTES_MORE.length} хослол`}</button>
        </div>
      </div>}

      {show !== 'palette' && <>
      <div>
        <p className="text-[12.5px] text-gray-600">Чимэглэл ({sideKey === 'front' ? 'нүүр' : 'ар'} тал, {MAX} хүртэл давхарлана)</p>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {DECO_GROUPS.map((g) => (
            <button key={g} type="button" onClick={() => setGroup(g)} className={`rounded-full border px-2.5 py-1 text-[12px] ${g === group ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-gray-200 text-gray-600'}`}>{g}</button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {DECOS.filter((d) => d.group === group).map((d) => {
            const cur = decos.find((x) => x.shape === d.id)
            return <Thumb key={d.id} title={d.name} bg={side.bgColor} active={!!cur} onClick={() => toggle(d.id)} deco={cur || { id: d.id, shape: d.id, c1: colors[0], c2: colors[1] }} />
          })}
        </div>
      </div>

      {decos.length > 0 && (
        <div className="space-y-1.5">
          {decos.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-gray-200 px-2 py-1.5 text-[12px] text-gray-700">
              <b className="min-w-[90px] font-medium">{DECOS.find((x) => x.id === d.shape)?.name || d.shape}</b>
              <input type="color" value={d.c1} onChange={(e) => patch(d.id, { c1: e.target.value })} title="Үндсэн өнгө" className="h-6 w-6 cursor-pointer" />
              <input type="color" value={d.c2} onChange={(e) => patch(d.id, { c2: e.target.value })} title="Хоёрдогч өнгө" className="h-6 w-6 cursor-pointer" />
              <select value={Math.round((d.op ?? 1) * 100)} onChange={(e) => patch(d.id, { op: Number(e.target.value) / 100 })} title="Тод-бүдэг" className="h-6 rounded border border-gray-200 px-1 text-[11.5px]">{[100, 80, 60, 40, 25, 15].map((v) => <option key={v} value={v}>{v}%</option>)}</select>
              <button type="button" title="Эргүүлэх" onClick={() => patch(d.id, { flip: (((d.flip || 0) + 1) % 4) as Deco['flip'] })} className="rounded border border-gray-200 p-1 hover:border-blue-500"><FlipHorizontal2 className="h-3.5 w-3.5" /></button>
              <button type="button" title="Хасах" onClick={() => setDecos(decos.filter((x) => x.id !== d.id))} className="rounded border border-gray-200 p-1 text-red-600 hover:border-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>
      )}
      </>}
    </div>
  )
}
