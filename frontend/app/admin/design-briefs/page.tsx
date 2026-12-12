'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { AdminPageHeader } from '@/components/admin/AdminPageHeader'
import { PALETTES, SLIDERS, STYLE_CARDS, paletteName, styleName } from '@/app/brief/styles'

type Brief = {
  id: string; code: string; name: string; phone: string; email: string | null; company: string | null
  product: string; size: string | null; quantity: number | null; deadline: string | null; audience: string | null
  liked_styles: string[]; disliked_styles: string[]; sliders: Record<string, number>; colors: string[]
  text_content: string | null; reference_links: string | null; notes: string | null
  files: { url: string; name: string; kind: 'logo' | 'reference' | 'photo' }[]
  details?: Record<string, any>; scope?: 'free' | 'quote'
  status: string; admin_note: string | null; created_at: string; design_request_id?: string | null
}

const STATUS: Record<string, { label: string; color: string }> = {
  new: { label: 'Шинэ', color: '#D9531F' },
  contacted: { label: 'Холбогдсон', color: '#8B5CF6' },
  quoted: { label: 'Үнэ өгсөн', color: '#3B82F6' },
  won: { label: 'Захиалга болсон', color: '#10B981' },
  archived: { label: 'Архив', color: '#9CA3AF' },
}

const fmtDate = (s: string) => new Date(s).toLocaleString('mn-MN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
const colorChip = (c: string) => (c.startsWith('#') ? [c] : PALETTES.find((p) => p.id === c)?.colors || [])

const FILE_KIND: Record<string, string> = { logo: 'Лого', reference: 'Жишээ', photo: 'Хуучин материал' }
const DL: Record<string, string> = {
  business: 'Байгууллага', company: 'Нэр', field: 'Чиглэл', about: 'Тайлбар', phones: 'Утас', address: 'Хаяг', web: 'Вэб, сошиал',
  email: 'Имэйл', slogan: 'Уриа', answers: 'Хариулт', look: 'Харагдах байдал', when: 'Хугацаа', qty: 'Тоо', have_logo: 'Лого байгаа',
  people: 'Хүмүүс', name: 'Нэр', title: 'Албан тушаал', phone: 'Утас', sides: 'Тал', lang: 'Хэл', message: 'Гол үг', content: 'Агуулга',
  pages: 'Хуудас', size: 'Хэмжээ', place: 'Байршил', shape: 'Хэлбэр', light: 'Гэрэл', item: 'Бараа', position: 'Байрлал', feel: 'Мэдрэмж',
}
/** details-ийг мөр мөрөөр (backend-ийн detailsText-тэй ижил). */
function detailsText(v: any, pad = ''): string {
  if (v == null || v === '') return ''
  if (typeof v !== 'object') return String(v)
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? `\n${pad}• ${detailsText(x, pad + '  ').trim()}` : String(x))).join(typeof v[0] === 'object' ? '' : ', ')
  return Object.entries(v).filter(([k, x]) => k !== 'product_id' && x !== '' && x != null).map(([k, x]) => `\n${pad}${DL[k] || k}: ${detailsText(x, pad + '  ')}`).join('')
}

/** Дизайнерт илгээхэд бэлэн текст */
function briefText(b: Brief) {
  const sl = SLIDERS.filter((s) => b.sliders?.[s.key] !== undefined)
    .map((s) => `${s.left} ↔ ${s.right}: ${b.sliders[s.key]}%`).join('; ')
  return [
    `Бриф ${b.code} — ${b.product}`,
    [b.size, b.quantity && `${b.quantity}ш`, b.deadline && `хугацаа ${b.deadline}`].filter(Boolean).join(' · '),
    b.audience && `Зориулалт: ${b.audience}`,
    `Таалагдсан стиль: ${b.liked_styles.map(styleName).join(', ') || '—'}`,
    b.disliked_styles.length ? `Таалагдаагүй: ${b.disliked_styles.map(styleName).join(', ')}` : '',
    sl && `Мэдрэмж: ${sl}`,
    `Өнгө: ${b.colors.map((c) => (c.startsWith('#') ? c : paletteName(c))).join(', ') || '—'}`,
    b.text_content && `Текст:\n${b.text_content}`,
    b.reference_links && `Холбоос: ${b.reference_links}`,
    b.notes && `Тэмдэглэл: ${b.notes}`,
    b.details && Object.keys(b.details).length ? `Дэлгэрэнгүй:${detailsText(b.details)}` : '',
    b.files.length ? `Файл:\n${b.files.map((f) => `${FILE_KIND[f.kind] || f.kind}: ${f.url}`).join('\n')}` : '',
  ].filter(Boolean).join('\n')
}

export default function AdminDesignBriefsPage() {
  const [items, setItems] = useState<Brief[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState<Brief | null>(null)
  const [note, setNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams()
      if (status) qs.set('status', status)
      if (q.trim()) qs.set('q', q.trim())
      const r = await apiFetch<{ items: Brief[]; counts: Record<string, number> }>(`/design-briefs?${qs}`)
      setItems(r.items); setCounts(r.counts || {})
    } catch (e) {
      setMsg((e as Error)?.message || 'Ачаалж чадсангүй')
    } finally {
      setLoading(false)
    }
  }, [status, q])

  useEffect(() => { load() }, [load])
  useEffect(() => { setNote(sel?.admin_note || '') }, [sel?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (patch: Partial<Brief>) => {
    if (!sel) return
    try {
      const u = await apiFetch<Brief>(`/design-briefs/${sel.id}`, { method: 'PATCH', body: patch })
      setSel(u); setItems((l) => l.map((x) => (x.id === u.id ? u : x))); setMsg('Хадгаллаа')
      load()
    } catch (e) { setMsg((e as Error)?.message || 'Хадгалж чадсангүй') }
  }

  const [sending, setSending] = useState(false)
  /** Бриф → дизайнерын самбар (DesignRequest үүснэ, дизайнеруудад мэдэгдэл очно) */
  const sendToDesign = async () => {
    if (!sel) return
    setSending(true)
    try {
      const u = await apiFetch<Brief>(`/design-briefs/${sel.id}/send-to-design`, { method: 'POST', body: { text: briefText(sel) } })
      setSel(u); setItems((l) => l.map((x) => (x.id === u.id ? u : x)))
      setMsg('Дизайнерын самбарт илгээлээ — дизайнер авч ажиллана')
    } catch (e) { setMsg((e as Error).message) } finally { setSending(false) }
  }
  const copy = async () => {
    if (!sel) return
    await navigator.clipboard.writeText(briefText(sel)).catch(() => {})
    setMsg('Дизайнерт илгээх текст хуулагдлаа')
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0)

  return (
    <div className="p-4 sm:p-6">
      <AdminPageHeader title="Дизайны бриф" description={`Хэвлэл бүтээгчээс ирсэн эх бэлтгүүлэх хүсэлтүүд · нийт ${total}`} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button onClick={() => setStatus('')} className={`rounded-full border px-3 py-1 text-sm ${!status ? 'border-foreground bg-foreground text-background' : 'border-border'}`}>Бүгд · {total}</button>
        {Object.entries(STATUS).map(([k, s]) => (
          <button key={k} onClick={() => setStatus(k)} className={`rounded-full border px-3 py-1 text-sm ${status === k ? 'border-foreground bg-foreground text-background' : 'border-border'}`}>
            <span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.label} · {counts[k] || 0}
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Хайх: код, нэр, утас…" className="ml-auto w-56 rounded-lg border border-border bg-transparent px-3 py-1.5 text-sm" />
      </div>
      {msg && <p className="mb-3 text-sm text-muted-foreground" onClick={() => setMsg('')}>{msg}</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        {/* Жагсаалт */}
        <div className="overflow-hidden rounded-xl border border-border">
          {loading && !items.length ? <p className="p-6 text-sm text-muted-foreground">Ачаалж байна…</p>
            : !items.length ? <p className="p-6 text-sm text-muted-foreground">Бриф алга байна.</p>
            : items.map((b) => (
              <button key={b.id} onClick={() => setSel(b)} className={`flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left last:border-0 hover:bg-muted/50 ${sel?.id === b.id ? 'bg-muted' : ''}`}>
                <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: STATUS[b.status]?.color }} />
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2 text-sm"><b className="truncate">{b.product}</b><span className="shrink-0 text-xs text-muted-foreground">{fmtDate(b.created_at)}</span></div>
                  <div className="truncate text-xs text-muted-foreground">{b.code} · {b.name}{b.company ? ` · ${b.company}` : ''} · {b.phone}</div>
                  <div className="mt-1 truncate text-xs">👍 {b.liked_styles.map(styleName).join(', ') || '—'}</div>
                </div>
              </button>
            ))}
        </div>

        {/* Дэлгэрэнгүй */}
        {sel ? (
          <div className="space-y-4 rounded-xl border border-border p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-xs text-muted-foreground">{sel.code} · {fmtDate(sel.created_at)}</div>
                <h2 className="text-lg font-bold">{sel.product}{sel.scope === 'quote' && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 align-middle text-xs font-medium text-amber-800">Үнэ тохиролцох</span>}</h2>
                <div className="text-sm">{sel.name}{sel.company ? ` · ${sel.company}` : ''}</div>
                <div className="text-sm"><a className="text-[#D9531F]" href={`tel:${sel.phone}`}>{sel.phone}</a>{sel.email && <> · <a className="text-[#D9531F]" href={`mailto:${sel.email}`}>{sel.email}</a></>}</div>
              </div>
              <select value={sel.status} onChange={(e) => save({ status: e.target.value })} className="rounded-lg border border-border bg-transparent px-2 py-1.5 text-sm">
                {Object.entries(STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
              </select>
            </div>

            <div className="text-sm">{[sel.size, sel.quantity && `${sel.quantity}ш`, sel.deadline && `Хугацаа: ${sel.deadline}`].filter(Boolean).join(' · ') || '—'}</div>
            {sel.audience && <p className="text-sm"><b>Зориулалт:</b> {sel.audience}</p>}

            <div>
              <div className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Стиль</div>
              <div className="flex flex-wrap gap-2">
                {STYLE_CARDS.filter((s) => sel.liked_styles.includes(s.id) || sel.disliked_styles.includes(s.id)).map((s) => {
                  const like = sel.liked_styles.includes(s.id)
                  return (
                    <span key={s.id} className={`flex items-center gap-2 rounded-full border px-2 py-1 text-sm ${like ? 'border-[#D9531F]' : 'border-border opacity-60 line-through'}`}>
                      <span className="h-4 w-4 rounded-full border border-border" style={{ background: s.bg }} />{like ? '👍' : '👎'} {s.name}
                    </span>
                  )
                })}
              </div>
            </div>

            {SLIDERS.some((s) => sel.sliders?.[s.key] !== undefined) && (
              <div className="space-y-2">
                {SLIDERS.filter((s) => sel.sliders?.[s.key] !== undefined).map((s) => (
                  <div key={s.key} className="text-xs">
                    <div className="flex justify-between text-muted-foreground"><span>{s.left}</span><span>{s.right}</span></div>
                    <div className="relative mt-1 h-1.5 rounded-full bg-muted"><span className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D9531F]" style={{ left: `${sel.sliders[s.key]}%` }} /></div>
                  </div>
                ))}
              </div>
            )}

            {sel.colors.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {sel.colors.map((c) => (
                  <div key={c} className="text-xs">
                    <div className="flex h-6 w-24 overflow-hidden rounded">{colorChip(c).map((x) => <span key={x} className="flex-1" style={{ background: x }} />)}</div>
                    {c.startsWith('#') ? c.toUpperCase() : paletteName(c)}
                  </div>
                ))}
              </div>
            )}

            {sel.text_content && (
              <div><div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Текст</div><pre className="whitespace-pre-wrap rounded-lg bg-muted p-3 font-sans text-sm">{sel.text_content}</pre></div>
            )}

            {sel.details && Object.keys(sel.details).length > 0 && (
              <div><div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Эх бэлтгэлийн мэдээлэл</div><pre className="whitespace-pre-wrap rounded-lg bg-muted p-3 font-sans text-sm">{detailsText(sel.details).trim()}</pre></div>
            )}

            {sel.files.length > 0 && (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {sel.files.map((f) => (
                  <a key={f.url} href={f.url} target="_blank" rel="noreferrer" className="relative block aspect-square overflow-hidden rounded-lg bg-muted">
                    <img src={f.url} alt={f.name} className={`h-full w-full ${f.kind === 'logo' ? 'object-contain p-2' : 'object-cover'}`} />
                    {f.kind !== 'reference' && <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 text-[10px] text-white">{FILE_KIND[f.kind]}</span>}
                  </a>
                ))}
              </div>
            )}

            {sel.reference_links && <p className="break-all text-sm"><b>Холбоос:</b> {sel.reference_links}</p>}
            {sel.notes && <p className="text-sm"><b>Тэмдэглэл:</b> {sel.notes}</p>}

            <div>
              <div className="mb-1 text-xs font-semibold uppercase text-muted-foreground">Дотоод тэмдэглэл</div>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} className="min-h-[70px] w-full rounded-lg border border-border bg-transparent p-2 text-sm" placeholder="ж: Утсаар ярьсан, 3 ноорог Баасанд" />
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={() => save({ admin_note: note })} className="rounded-lg border border-border px-3 py-1.5 text-sm">Тэмдэглэл хадгалах</button>
                {sel.design_request_id ? (
                  <a href={`/admin/design-requests?id=${sel.design_request_id}`} className="rounded-lg bg-[#10B981] px-3 py-1.5 text-sm text-white">✓ Дизайнерын ажил руу очих</a>
                ) : (
                  <button onClick={sendToDesign} disabled={sending} className="rounded-lg bg-[#D9531F] px-3 py-1.5 text-sm text-white disabled:opacity-60">{sending ? 'Илгээж байна…' : 'Дизайнерт илгээх'}</button>
                )}
                <button onClick={copy} className="rounded-lg border border-border px-3 py-1.5 text-sm">Текст хуулах</button>
              </div>
            </div>
          </div>
        ) : (
          <div className="hidden rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground lg:block">Жагсаалтаас бриф сонгоно уу.</div>
        )}
      </div>
    </div>
  )
}
