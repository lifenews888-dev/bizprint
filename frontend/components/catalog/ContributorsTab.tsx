'use client'
/**
 * Каталогийн эзэн: оролцогчдыг нэмж нууц холбоос өгөх, илгээсэн мэдээллийг хянаж батлах / буцаах.
 * Батлагдсан хэсэг каталогт автоматаар нэмэгдэнэ (сервер нэгтгэнэ).
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { catalogsApi, contribUrl } from '@/lib/catalog/api'
import ContributorGuide from './ContributorGuide'
import { fmtPrice } from '@/lib/catalog/layout'
import { contribGroup, productIssues, type CatalogContributor, type CatalogData, type CatalogRecord } from '@/lib/catalog/types'

const ORANGE = '#D9531F'
const INP: React.CSSProperties = { width: '100%', padding: '9px 12px', borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 14, background: '#fff', color: '#111827', boxSizing: 'border-box' }
const BTN: React.CSSProperties = { border: '1px solid #E5E7EB', background: '#fff', color: '#111827', borderRadius: 10, padding: '7px 11px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }
const PRIMARY: React.CSSProperties = { ...BTN, background: ORANGE, border: `1px solid ${ORANGE}`, color: '#fff' }
const STATUS: Record<CatalogContributor['status'], { t: string; c: string; bg: string }> = {
  invited: { t: 'Хүлээж байна', c: '#6B7280', bg: '#F3F4F6' },
  submitted: { t: 'Илгээсэн — хянах', c: '#B45309', bg: '#FEF3C7' },
  returned: { t: 'Засуулахаар буцаасан', c: '#B91C1C', bg: '#FEE2E2' },
  approved: { t: 'Батлагдсан', c: '#15803D', bg: '#DCFCE7' },
}

export default function ContributorsTab({ catalogId, data, onError, flush, goDesign, onCatalog }: {
  catalogId: string; data: CatalogData; onError: (e: string) => void; flush: () => Promise<string>; goDesign: () => void; onCatalog: (r: CatalogRecord) => void
}) {
  const [list, setList] = useState<CatalogContributor[] | null>(null)
  const [names, setNames] = useState('')
  const [busy, setBusy] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [copied, setCopied] = useState('')
  const [guide, setGuide] = useState(false)
  const approved = data.settings.design_approved

  const load = useCallback(() => catalogsApi.contributors(catalogId).then(setList).catch((e) => onError(e.message)), [catalogId, onError])
  useEffect(() => { load() }, [load])

  const counts = useMemo(() => {
    const c = { invited: 0, submitted: 0, returned: 0, approved: 0 }
    list?.forEach((x) => { c[x.status]++ })
    return c
  }, [list])

  const add = async () => {
    // Мөр бүр: «Нэр» эсвэл «Нэр | утас, хариуцагч»
    // Мөр: «Нэр | утас | код» — код нь «03-001..03-012» эсвэл тоо («12», хоосон бол квот)
    const items = names.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const [name, contact = '', codes = ''] = l.split('|').map((x) => x.trim()); return { name, contact, codes } })
    if (!items.length) return
    setBusy('add')
    try { await flush(); await catalogsApi.addContributors(catalogId, items); setNames(''); await load() } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }
  const act = async (c: CatalogContributor, action: 'approve' | 'return' | 'remove') => {
    let note = ''
    if (action === 'return') { const n = prompt(`«${c.name}»-д юуг засуулах вэ? (оролцогч энэ тэмдэглэлийг харна)`); if (n === null) return; note = n }
    if (action === 'remove' && !confirm(`«${c.name}»-г хасах уу? Түүний холбоос ажиллахаа болино${c.status === 'approved' ? ', каталогоос бараа нь хасагдана' : ''}.`)) return
    setBusy(c.id)
    try { const r = await catalogsApi.review(catalogId, c.id, action, { note }); onCatalog(r); await load() } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }
  const byRegion = data.settings.group_by === 'region' && data.settings.groups.length > 0
  const quota = data.settings.quota || 0
  const regionOf = (c: CatalogContributor) => { const code = c.data?.codes?.[0]?.slice(0, 2) || contribGroup(c.name, c.data?.profile?.region, data.settings.groups); return data.settings.groups.find((g) => g.code === code) }
  /** Квот: каталогт орох барааг сонгох (дарааллаар нь) */
  const pick = async (c: CatalogContributor, pid: string) => {
    const prods = c.data?.products || []
    const cur = c.data?.picks?.length ? c.data.picks.filter((id) => prods.some((p) => p.id === id)) : prods.slice(0, quota).map((p) => p.id)
    const ids = cur.includes(pid) ? cur.filter((x) => x !== pid) : cur.length >= quota ? cur : [...cur, pid]
    if (!cur.includes(pid) && cur.length >= quota) return onError(`${quota}-аас илүү сонгохгүй — эхлээд нэгийг хасна уу`)
    setBusy(c.id)
    try { const r = await catalogsApi.review(catalogId, c.id, 'pick', { ids }); onCatalog(r); await load() } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }
  const codeSpan = (c: CatalogContributor) => { const k = c.data?.codes || []; return k.length ? `${k[0]}${k.length > 1 ? '…' + k[k.length - 1] : ''} (${k.length})` : '' }
  const pendingReq = (c: CatalogContributor) => (c.data?.requests || []).filter((r) => r.status === 'pending')
  const incomplete = (c: CatalogContributor) => (c.data?.products || []).filter((p) => productIssues(p, data.settings, c.data?.profile).length).length
  const decide = async (c: CatalogContributor, rid: string, approve: boolean) => {
    let note = ''
    if (!approve) { const n = prompt('Татгалзах шалтгаан (оролцогч харна)'); if (n === null) return; note = n }
    setBusy(c.id)
    try { const r = await catalogsApi.review(catalogId, c.id, 'request', { rid, approve, note }); onCatalog(r); await load() } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }
  const setCodes = async (c: CatalogContributor) => {
    const v = prompt('Кодууд (ж: 03-001..03-012 эсвэл 03-001, 03-005)', codeSpan(c) ? `${c.data!.codes![0]}..${c.data!.codes![c.data!.codes!.length - 1]}` : '')
    if (v === null) return
    setBusy(c.id)
    try { const r = await catalogsApi.review(catalogId, c.id, 'codes', { codes: v }); onCatalog(r); await load() } catch (e) { onError((e as Error).message) } finally { setBusy('') }
  }
  const copy = async (text: string, key: string) => { try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied(''), 1500) } catch { /* */ } }
  const allLinks = () => (list || []).map((c) => `${c.name}${c.contact ? ` (${c.contact})` : ''}: ${contribUrl(c.token)}`).join('\n')
  const downloadCsv = () => {
    const rows = [['Оролцогч', 'Холбоо барих', 'Кодууд', 'Төлөв', 'Бараа', 'Дутуу', 'Холбоос'], ...(list || []).map((c) => [c.name, c.contact, (c.data?.codes || []).join(' '), STATUS[c.status].t, String(c.products_count), String(incomplete(c)), contribUrl(c.token)])]
    const csv = '﻿' + rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'oroltsogchid.csv'; a.click()
  }

  if (!approved) return (
    <div style={{ display: 'grid', gap: 10, fontSize: 14, color: '#111827' }}>
      <b>Эхлээд загвараа батална уу</b>
      <p style={{ margin: 0, color: '#4B5563', fontSize: 13.5, lineHeight: 1.6 }}>Оролцогчид таны баталсан брэнд, нүүр, хуудасны загварын дагуу мэдээллээ оруулна. Загвар батлагдсаны дараа энд оролцогчдыг нэмж, тус бүрт нууц холбоос илгээнэ.</p>
      <button style={{ ...PRIMARY, justifySelf: 'start' }} onClick={goDesign}>Загвар руу очих</button>
    </div>
  )

  return (
    <div style={{ display: 'grid', gap: 14, color: '#111827' }}>
      {guide && <ContributorGuide settings={data.settings} codes={list?.find((c) => c.data?.codes?.length)?.data?.codes || []} primary={data.brand.primary} onClose={() => setGuide(false)} />}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
        {(['invited', 'submitted', 'returned', 'approved'] as const).map((k) => (
          <div key={k} style={{ background: STATUS[k].bg, borderRadius: 10, padding: '8px 6px', textAlign: 'center' }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: STATUS[k].c }}>{counts[k]}</div>
            <div style={{ fontSize: 10.5, color: STATUS[k].c, fontWeight: 600 }}>{STATUS[k].t}</div>
          </div>
        ))}
      </div>

      <section>
        <label style={{ fontSize: 12.5, fontWeight: 600, color: '#4B5563', display: 'block', marginBottom: 4 }}>Оролцогч нэмэх — мөр бүрт нэг: «Нэр | утас | кодууд»</label>
        <div style={{ fontSize: 12, color: '#6B7280', marginBottom: 4 }}>Кодууд: <code>03-001..03-012</code> гэж шууд, эсвэл тоо (<code>12</code>) — аймаг/дүүргийн нэрээр нь дараагийн чөлөөт кодыг олгоно. Хоосон бол квотоор ({data.settings.quota || 0}). Үйлдвэрлэгч бүрт тусдаа линк бол: <code>Б.Сараа (Баянгол) | 9911 | 03-001..03-002</code>.</div>
        <textarea value={names} onChange={(e) => setNames(e.target.value)} rows={4} style={{ ...INP, resize: 'vertical' }}
          placeholder={'Баянгол дүүргийн ХХҮХ | 7011-2233 | 12\nХан-Уул дүүргийн ХХҮХ | 7011-4455\nБ.Сараа (Баянгол) | 9911-2233 | 03-013..03-014'} />
        <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
          <button style={PRIMARY} onClick={add} disabled={busy === 'add' || !names.trim()}>{busy === 'add' ? 'Нэмж байна…' : 'Нэмж, холбоос үүсгэх'}</button>
          {!!list?.length && <>
            <button style={BTN} onClick={() => copy(allLinks(), 'all')}>{copied === 'all' ? 'Хуулагдлаа ✓' : 'Бүх холбоосыг хуулах'}</button>
            <button style={BTN} onClick={downloadCsv}>Жагсаалт (Excel)</button>
          </>}
          <button style={{ ...BTN, color: '#1D4ED8' }} onClick={() => setGuide(true)}>📘 Оролцогчийн заавар</button>
        </div>
      </section>

      {list === null && <p style={{ color: '#6B7280', fontSize: 13 }}>Ачаалж байна…</p>}
      {list?.length === 0 && <p style={{ color: '#6B7280', fontSize: 13, margin: 0 }}>Одоогоор оролцогч алга.</p>}
      <div style={{ display: 'grid', gap: 8 }}>
        {list?.map((c) => {
          const st = STATUS[c.status]
          const prods = c.data?.products || []
          const prof = c.data?.profile
          const noImg = prods.filter((p) => !p.image).length
          return (
            <div key={c.id} style={{ border: '1px solid #E5E7EB', borderRadius: 12, background: '#fff' }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 10, flexWrap: 'wrap' }}>
                <button onClick={() => setOpen(open === c.id ? null : c.id)} style={{ flex: '1 1 180px', minWidth: 0, textAlign: 'left', border: 0, background: 'none', cursor: 'pointer', padding: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: '#111827' }}>{c.name}</div>
                  <div style={{ fontSize: 12, color: '#6B7280' }}>{[c.contact, codeSpan(c) && `код ${codeSpan(c)}`, pendingReq(c).length ? `⚑ ${pendingReq(c).length} хүсэлт` : '', c.status !== 'invited' && incomplete(c) ? `⚠ ${incomplete(c)} дутуу` : '', c.status === 'submitted' && c.data?.approved ? 'засвар илгээсэн' : '', byRegion ? (regionOf(c) ? `${regionOf(c)!.code}. ${regionOf(c)!.name}` : '⚠ аймаг/дүүрэг тодорхойгүй') : prof?.region, `${c.products_count} бараа`, prof?.confirmed_by ? `✓ баталгаажуулсан: ${prof.confirmed_by}` : '', c.submitted_at ? `илгээсэн ${new Date(c.submitted_at).toLocaleDateString('mn-MN')}` : ''].filter(Boolean).join(' · ')}</div>
                </button>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 999, background: st.bg, color: st.c }}>{st.t}</span>
                <button style={BTN} onClick={() => copy(contribUrl(c.token), c.id)}>{copied === c.id ? '✓' : 'Холбоос'}</button>
              </div>
              {open === c.id && (
                <div style={{ borderTop: '1px solid #F3F4F6', padding: 10, display: 'grid', gap: 8, fontSize: 13 }}>
                  <a href={contribUrl(c.token)} target="_blank" rel="noopener noreferrer" style={{ color: '#1D4ED8', wordBreak: 'break-all', fontSize: 12 }}>{contribUrl(c.token)}</a>
                  {prof && (prof.about || prof.phone || prof.address) && (
                    <div style={{ background: '#F9FAFB', borderRadius: 8, padding: 8 }}>
                      <b>{prof.name}</b>{prof.phone ? ` · ${prof.phone}` : ''}{prof.address ? ` · ${prof.address}` : ''}
                      {prof.about && <div style={{ color: '#4B5563', marginTop: 4 }}>{prof.about}</div>}
                    </div>
                  )}
                  {c.review_note && <div style={{ color: '#B91C1C' }}>Буцаасан тэмдэглэл: {c.review_note}</div>}
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span>Кодууд: <b>{codeSpan(c) || 'олгоогүй'}</b></span>
                    <button style={{ ...BTN, padding: '3px 8px' }} disabled={!!busy} onClick={() => setCodes(c)}>Код засах</button>
                  </div>
                  {pendingReq(c).map((r) => (
                    <div key={r.id} style={{ background: '#FFF7ED', border: '1px solid #FED7AA', borderRadius: 8, padding: 8, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ flex: 1, minWidth: 180 }}><b>{r.type === 'add' ? `${r.count} код нэмүүлэх` : `${r.code} хасуулах`}</b> — {r.reason}</span>
                      <button style={{ ...PRIMARY, background: '#15803D', borderColor: '#15803D' }} disabled={!!busy} onClick={() => decide(c, r.id, true)}>Зөвшөөрөх</button>
                      <button style={BTN} disabled={!!busy} onClick={() => decide(c, r.id, false)}>Татгалзах</button>
                    </div>
                  ))}
                  {incomplete(c) > 0 && <div style={{ color: '#B45309' }}>{incomplete(c)} бараа стандартын дагуу бүрэн биш: {(c.data?.products || []).map((p) => ({ p, is: productIssues(p, data.settings, c.data?.profile) })).filter((x) => x.is.length).slice(0, 3).map((x) => `${x.p.sku || x.p.name} — ${x.is.join(', ')}`).join('; ')}</div>}
                  {quota > 0 && prods.length > 0 && (() => {
                    const sel = c.data?.picks?.length ? c.data.picks : prods.slice(0, quota).map((p) => p.id)
                    return <div style={{ color: sel.length === Math.min(quota, prods.length) ? '#15803D' : '#B45309' }}>Каталогт орох: <b>{Math.min(sel.length, quota)}/{quota}</b> {c.data?.picks?.length ? '(таны сонголт)' : '(эхний ' + quota + ' — зураг дээр дарж сонгоно)'}</div>
                  })()}
                  {prods.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 6 }}>
                      {prods.slice(0, quota ? 300 : 24).map((p) => {
                        const sel = quota > 0 && (c.data?.picks?.length ? c.data.picks.includes(p.id) : prods.slice(0, quota).some((x) => x.id === p.id))
                        return (
                        <div key={p.id} title={p.name} onClick={quota ? () => pick(c, p.id) : undefined}
                          style={{ fontSize: 11, color: '#374151', cursor: quota ? 'pointer' : undefined, opacity: quota && !sel ? 0.45 : 1, outline: sel ? '2px solid #15803D' : undefined, borderRadius: 6 }}>
                          <div style={{ aspectRatio: '1', borderRadius: 6, background: p.image ? `#F4F5F7 url("${p.image}") center/contain no-repeat` : '#FEF3C7', border: '1px solid #F3F4F6' }} />
                          <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                          <div style={{ color: '#6B7280' }}>{byRegion && p.attrs?.maker ? p.attrs.maker : fmtPrice(p.price, data.settings.currency)}</div>
                        </div>
                      )})}
                      {!quota && prods.length > 24 && <div style={{ fontSize: 12, color: '#6B7280', alignSelf: 'center' }}>+{prods.length - 24}</div>}
                    </div>
                  )}
                  {noImg > 0 && <div style={{ color: '#B45309' }}>{noImg} бараанд зураг байхгүй</div>}
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {c.status !== 'approved' && <button style={{ ...PRIMARY, background: '#15803D', borderColor: '#15803D' }} disabled={!!busy || !prods.length} onClick={() => act(c, 'approve')}>Батлах — каталогт нэмэх</button>}
                    {c.status === 'approved' && <button style={PRIMARY} disabled={!!busy} onClick={() => act(c, 'approve')} title="Оролцогчийн одоогийн өгөгдлөөр дахин нэгтгэнэ">Дахин нэгтгэх</button>}
                    {(c.status === 'submitted' || c.status === 'approved') && <button style={BTN} disabled={!!busy} onClick={() => act(c, 'return')}>Засуулахаар буцаах</button>}
                    <button style={{ ...BTN, color: '#B91C1C' }} disabled={!!busy} onClick={() => act(c, 'remove')}>Хасах</button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
