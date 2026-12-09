'use client'
/**
 * Цахим урилга засах — нэр, огноо, газрын зураг, нүүр зураг, хөгжим, загварын өнгө,
 * хөтөлбөр, бидний түүх, зургийн цомог, бэлгийн данс, тохиргоо. PATCH /invitations/:id
 */
import { useState, type CSSProperties, type ReactNode } from 'react'
import { apiFetch, API_URL } from '@/lib/api'
import { INVITE_THEMES } from '@/lib/invitation/themes'

type ProgramItem = { time?: string; title?: string; note?: string }
type StoryItem = { date?: string; title?: string; description?: string; image_url?: string }
type Gift = { enabled?: boolean; title?: string; note?: string; bank?: string; account?: string; holder?: string; iban?: string }
export type EditableInvitation = {
  id: string
  slug: string
  title: string
  type?: string
  description?: string
  event_date?: string | null
  event_time?: string
  venue_name?: string
  venue_address?: string
  venue_lat?: number | string | null
  venue_lng?: number | string | null
  cover_image_url?: string
  music_url?: string
  video_urls?: string[]
  gallery_urls?: string[]
  accent_color?: string
  theme?: string
  hero_section?: { names?: string; subtitle?: string; greeting?: string } | null
  story_timeline?: StoryItem[]
  program?: ProgramItem[]
  gift?: Gift | null
  rsvp_enabled?: boolean
  plus_one_allowed?: boolean
  show_countdown?: boolean
  show_map?: boolean
  guest_upload?: boolean
  max_guests?: number
  guest_photos?: { url: string; name?: string; at?: string }[]
  status?: string
}

const ORANGE = '#D9531F'
const inp: CSSProperties = { width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border, #E5E7EB)', fontSize: 14, background: 'var(--bg, #fff)', color: 'var(--text, #111)', boxSizing: 'border-box', fontFamily: 'inherit' }
const lbl: CSSProperties = { display: 'block', fontSize: 12.5, color: '#6B7280', marginBottom: 5 }
const card: CSSProperties = { background: 'var(--surface, #fff)', borderRadius: 16, padding: 20, border: '1px solid var(--border, #E5E7EB)', marginBottom: 16 }
const small: CSSProperties = { padding: '6px 12px', borderRadius: 8, border: '1px solid var(--border, #E5E7EB)', background: 'var(--surface, #fff)', fontSize: 13, cursor: 'pointer', color: 'var(--text, #374151)' }

export const absUrl = (u?: string | null) => (!u ? '' : /^(https?:|data:|blob:)/.test(u) ? u : `${API_URL}${u.startsWith('/') ? '' : '/'}${u}`)

/** Google Maps холбооснаас өргөрөг, уртраг гаргана (…/@47.91,106.91,… эсвэл ?q=47.91,106.91) */
export function parseMapLink(v: string): { lat: number; lng: number } | null {
  const m = v.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || v.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || v.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/)
  if (!m) return null
  const lat = Number(m[1]), lng = Number(m[2])
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
}

async function upload(file: File): Promise<string> {
  const fd = new FormData()
  fd.append('file', file)
  const r = await apiFetch<{ file_url?: string; error?: string }>('/upload/file', { method: 'POST', body: fd })
  if (!r?.file_url) throw new Error(r?.error || 'Файл хуулж чадсангүй')
  return absUrl(r.file_url)
}

export default function InvitationEditor({ inv, onSaved }: { inv: EditableInvitation; onSaved: (x: EditableInvitation) => void }) {
  const [f, setF] = useState<EditableInvitation>(() => ({
    ...inv,
    event_date: inv.event_date ? String(inv.event_date).slice(0, 10) : '',
    hero_section: inv.hero_section || {},
    program: inv.program || [],
    story_timeline: inv.story_timeline || [],
    gallery_urls: inv.gallery_urls || [],
    gift: inv.gift || { enabled: false },
    theme: inv.theme || 'dark',
  }))
  const [mapLink, setMapLink] = useState('')
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState('')
  const set = <K extends keyof EditableInvitation>(k: K, v: EditableInvitation[K]) => setF((x) => ({ ...x, [k]: v }))
  const hero = (k: 'names' | 'subtitle' | 'greeting', v: string) => setF((x) => ({ ...x, hero_section: { ...(x.hero_section || {}), [k]: v } }))
  const gift = (k: keyof Gift, v: string | boolean) => setF((x) => ({ ...x, gift: { ...(x.gift || {}), [k]: v } }))

  const up = async (files: FileList | null, done: (urls: string[]) => void, what: string) => {
    if (!files?.length) return
    setBusy(`${what} хуулж байна…`); setMsg('')
    try { done(await Promise.all(Array.from(files).map(upload))) } catch (e) { setMsg((e as Error).message) } finally { setBusy('') }
  }

  const save = async () => {
    setBusy('Хадгалж байна…'); setMsg('')
    try {
      const body = { ...f, event_date: f.event_date || null }
      const r = await apiFetch<EditableInvitation>(`/invitations/${inv.id}`, { method: 'PATCH', body })
      onSaved({ ...inv, ...r })
      setMsg('✓ Хадгалагдлаа')
    } catch (e) { setMsg((e as Error).message || 'Хадгалж чадсангүй') } finally { setBusy('') }
  }

  const prog = f.program || []
  const story = f.story_timeline || []
  const gal = f.gallery_urls || []
  const photos = inv.guest_photos || []
  const lat = f.venue_lat, lng = f.venue_lng

  return (
    <div>
      <Section title="Үндсэн мэдээлэл">
        <Grid>
          <Field label="Гарчиг *"><input style={inp} value={f.title || ''} onChange={(e) => set('title', e.target.value)} /></Field>
          <Field label="Төрөл">
            <select style={inp} value={f.type || 'wedding'} onChange={(e) => set('type', e.target.value)}>
              {[['wedding', 'Хурим'], ['birthday', 'Төрсөн өдөр'], ['corporate', 'Байгууллага'], ['anniversary', 'Ой, жил'], ['graduation', 'Төгсөлт'], ['baby', 'Хүүхдийн'], ['other', 'Бусад']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Огноо *"><input type="date" style={inp} value={(f.event_date as string) || ''} onChange={(e) => set('event_date', e.target.value)} /></Field>
          <Field label="Цаг"><input type="time" style={inp} value={f.event_time || ''} onChange={(e) => set('event_time', e.target.value)} /></Field>
          <Field label="Газар (танхим, ресторан)"><input style={inp} value={f.venue_name || ''} onChange={(e) => set('venue_name', e.target.value)} /></Field>
          <Field label="Хаяг"><input style={inp} value={f.venue_address || ''} onChange={(e) => set('venue_address', e.target.value)} /></Field>
        </Grid>
        <Field label="Газрын зураг — Google Maps-ийн холбоосоо буулгана (эсвэл «47.918, 106.917»)">
          <div style={{ display: 'flex', gap: 8 }}>
            <input style={inp} placeholder="https://maps.google.com/…" value={mapLink} onChange={(e) => setMapLink(e.target.value)} />
            <button style={small} onClick={() => { const p = parseMapLink(mapLink); if (p) { setF((x) => ({ ...x, venue_lat: p.lat, venue_lng: p.lng, show_map: true })); setMapLink(''); setMsg('Байршил тэмдэглэгдлээ') } else setMsg('Холбооснос байршил олдсонгүй — Google Maps дээр байршлаа баруун товчоор дарж координатыг нь хуулна уу') }}>Тэмдэглэх</button>
          </div>
          <span style={{ fontSize: 12, color: '#6B7280' }}>{lat && lng ? `📍 ${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}` : 'Байршил тэмдэглээгүй бол хаягаар нь хайж харуулна.'}</span>
        </Field>
      </Section>

      <Section title="Нүүр хэсэг">
        <Grid>
          <Field label="Нэрс (жнь: Тэмүүжин & Анужин)"><input style={inp} value={f.hero_section?.names || ''} onChange={(e) => hero('names', e.target.value)} /></Field>
          <Field label="Дэд гарчиг"><input style={inp} placeholder="Бид гэрлэж байна" value={f.hero_section?.subtitle || ''} onChange={(e) => hero('subtitle', e.target.value)} /></Field>
        </Grid>
        <Field label="Мэндчилгээ, урих үг"><textarea style={{ ...inp, minHeight: 70 }} value={f.hero_section?.greeting || ''} onChange={(e) => hero('greeting', e.target.value)} /></Field>
        <Field label="Нэмэлт тайлбар"><textarea style={{ ...inp, minHeight: 60 }} value={f.description || ''} onChange={(e) => set('description', e.target.value)} /></Field>
        <Grid>
          <Field label="Нүүр зураг">
            {f.cover_image_url && <img src={f.cover_image_url} alt="" style={{ width: '100%', maxHeight: 140, objectFit: 'cover', borderRadius: 10, marginBottom: 6 }} />}
            <FileBtn accept="image/*" label={f.cover_image_url ? 'Солих' : 'Зураг сонгох'} onFiles={(fl) => up(fl, ([u]) => set('cover_image_url', u), 'Зураг')} />
            {f.cover_image_url && <button style={{ ...small, marginLeft: 6 }} onClick={() => set('cover_image_url', '')}>Хасах</button>}
          </Field>
          <Field label="Хөгжим (MP3, M4A)">
            {f.music_url && <audio src={f.music_url} controls style={{ width: '100%', marginBottom: 6 }} />}
            <FileBtn accept="audio/mpeg,audio/mp4,.mp3,.m4a" label={f.music_url ? 'Солих' : 'Хөгжим сонгох'} onFiles={(fl) => up(fl, ([u]) => set('music_url', u), 'Хөгжим')} />
            {f.music_url && <button style={{ ...small, marginLeft: 6 }} onClick={() => set('music_url', '')}>Хасах</button>}
          </Field>
        </Grid>
      </Section>

      <Section title="Загвар, өнгө">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 8 }}>
          {INVITE_THEMES.map((t) => (
            <button key={t.id} onClick={() => setF((x) => ({ ...x, theme: t.id, accent_color: t.accent }))} style={{ borderRadius: 12, padding: 0, overflow: 'hidden', cursor: 'pointer', border: f.theme === t.id ? `2px solid ${ORANGE}` : '1px solid var(--border, #E5E7EB)' }}>
              <div style={{ background: t.bg, color: `rgb(${t.fg})`, padding: '14px 8px', fontFamily: "'Cormorant Garamond',serif", fontSize: 17 }}>
                <span style={{ color: t.accent }}>✦</span> Урилга
              </div>
              <div style={{ fontSize: 12, padding: '6px 4px', background: 'var(--surface, #fff)', color: 'var(--text, #374151)' }}>{t.name}</div>
            </button>
          ))}
        </div>
        <Field label="Онцлох өнгө"><input type="color" value={f.accent_color || '#D4AF37'} onChange={(e) => set('accent_color', e.target.value)} style={{ width: 60, height: 36, border: 'none', background: 'none' }} /></Field>
      </Section>

      <Section title="Хөтөлбөр" hint="Ёслолын дараалал — цаг, үйл явдал">
        {prog.map((p, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '90px 1fr auto', gap: 8, marginBottom: 8 }}>
            <input style={inp} placeholder="17:00" value={p.time || ''} onChange={(e) => set('program', prog.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} />
            <input style={inp} placeholder="Зочдыг угтах" value={p.title || ''} onChange={(e) => set('program', prog.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
            <button style={small} onClick={() => set('program', prog.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button style={small} onClick={() => set('program', [...prog, { time: '', title: '' }])}>+ Мөр нэмэх</button>
      </Section>

      <Section title="Бидний түүх" hint="Танилцсан, сүй тавьсан… (заавал биш)">
        {story.map((s, i) => (
          <div key={i} style={{ border: '1px solid var(--border, #E5E7EB)', borderRadius: 12, padding: 10, marginBottom: 8 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr auto', gap: 8, marginBottom: 6 }}>
              <input style={inp} placeholder="2019.05" value={s.date || ''} onChange={(e) => set('story_timeline', story.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)))} />
              <input style={inp} placeholder="Анх танилцсан өдөр" value={s.title || ''} onChange={(e) => set('story_timeline', story.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              <button style={small} onClick={() => set('story_timeline', story.filter((_, j) => j !== i))}>✕</button>
            </div>
            <textarea style={{ ...inp, minHeight: 50 }} placeholder="Товч түүх" value={s.description || ''} onChange={(e) => set('story_timeline', story.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))} />
          </div>
        ))}
        <button style={small} onClick={() => set('story_timeline', [...story, {}])}>+ Түүх нэмэх</button>
      </Section>

      <Section title="Зургийн цомог" hint="Таны оруулах зургууд">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 6, marginBottom: 8 }}>
          {gal.map((u) => (
            <div key={u} style={{ position: 'relative' }}>
              <img src={u} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8 }} />
              <button onClick={() => set('gallery_urls', gal.filter((x) => x !== u))} style={{ position: 'absolute', top: 4, right: 4, ...small, padding: '0 6px' }}>✕</button>
            </div>
          ))}
        </div>
        <FileBtn multiple accept="image/*" label="+ Зураг нэмэх" onFiles={(fl) => up(fl, (us) => set('gallery_urls', [...gal, ...us].slice(0, 40)), 'Зураг')} />
      </Section>

      <Section title="Бэлэг, мөнгөн хандив" hint="Зочид дансны дугаарыг хуулж шилжүүлнэ">
        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, marginBottom: 10 }}>
          <input type="checkbox" checked={!!f.gift?.enabled} onChange={(e) => gift('enabled', e.target.checked)} /> Урилгад дансны мэдээлэл харуулах
        </label>
        {f.gift?.enabled && (
          <Grid>
            <Field label="Гарчиг"><input style={inp} placeholder="Бэлэг, хандив" value={f.gift?.title || ''} onChange={(e) => gift('title', e.target.value)} /></Field>
            <Field label="Банк"><input style={inp} placeholder="Хаан банк" value={f.gift?.bank || ''} onChange={(e) => gift('bank', e.target.value)} /></Field>
            <Field label="Дансны дугаар"><input style={inp} value={f.gift?.account || ''} onChange={(e) => gift('account', e.target.value)} /></Field>
            <Field label="IBAN (заавал биш)"><input style={inp} placeholder="MN…" value={f.gift?.iban || ''} onChange={(e) => gift('iban', e.target.value)} /></Field>
            <Field label="Данс эзэмшигч"><input style={inp} value={f.gift?.holder || ''} onChange={(e) => gift('holder', e.target.value)} /></Field>
            <Field label="Тайлбар"><input style={inp} placeholder="Гүйлгээний утгад нэрээ бичээрэй" value={f.gift?.note || ''} onChange={(e) => gift('note', e.target.value)} /></Field>
          </Grid>
        )}
      </Section>

      <Section title="Тохиргоо">
        {([['show_countdown', 'Тоолуур харуулах'], ['show_map', 'Газрын зураг харуулах'], ['rsvp_enabled', 'Ирэх эсэхээ мэдэгдэх (RSVP)'], ['plus_one_allowed', 'Хамт ирэх хүн нэмж болно'], ['guest_upload', 'Зочид «Агшин» цомогт зураг оруулна']] as const).map(([k, l]) => (
          <label key={k} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14, marginBottom: 8 }}>
            <input type="checkbox" checked={f[k] !== false} onChange={(e) => set(k, e.target.checked)} /> {l}
          </label>
        ))}
      </Section>

      {photos.length > 0 && (
        <Section title={`Зочдын оруулсан зураг (${photos.length})`} hint="Тохиромжгүй зургийг хасна">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(90px, 1fr))', gap: 6 }}>
            {photos.map((p) => (
              <div key={p.url} style={{ position: 'relative' }}>
                <a href={absUrl(p.url)} target="_blank" rel="noreferrer"><img src={absUrl(p.url)} alt="" style={{ width: '100%', aspectRatio: '1', objectFit: 'cover', borderRadius: 8 }} /></a>
                <button onClick={async () => { await apiFetch(`/invitations/${inv.id}/photos/remove`, { method: 'POST', body: { url: p.url } }).catch(() => null); onSaved({ ...inv, guest_photos: photos.filter((x) => x.url !== p.url) }) }} style={{ position: 'absolute', top: 4, right: 4, ...small, padding: '0 6px' }}>✕</button>
                {p.name && <div style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>{p.name}</div>}
              </div>
            ))}
          </div>
        </Section>
      )}

      <div style={{ position: 'sticky', bottom: 0, background: 'var(--bg, #fff)', padding: '12px 0', display: 'flex', gap: 10, alignItems: 'center', borderTop: '1px solid var(--border, #E5E7EB)' }}>
        <button onClick={save} disabled={!!busy} style={{ padding: '11px 26px', background: ORANGE, color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: busy ? 'wait' : 'pointer' }}>{busy || 'Хадгалах'}</button>
        <a href={`/invite/${inv.slug}`} target="_blank" rel="noreferrer" style={{ fontSize: 14, color: ORANGE, textDecoration: 'none' }}>Урьдчилан харах ↗</a>
        {msg && <span style={{ fontSize: 13, color: msg.startsWith('✓') ? '#059669' : '#B45309' }}>{msg}</span>}
      </div>
    </div>
  )
}

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div style={card}>
      <h3 style={{ fontSize: 15, fontWeight: 600, margin: '0 0 4px' }}>{title}</h3>
      {hint && <p style={{ fontSize: 12.5, color: '#6B7280', margin: '0 0 12px' }}>{hint}</p>}
      {!hint && <div style={{ height: 8 }} />}
      {children}
    </div>
  )
}
function Grid({ children }: { children: ReactNode }) {
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 12 }}>{children}</div>
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div style={{ marginBottom: 8 }}><span style={lbl}>{label}</span>{children}</div>
}
function FileBtn({ label, accept, multiple, onFiles }: { label: string; accept: string; multiple?: boolean; onFiles: (f: FileList | null) => void }) {
  return (
    <label style={{ ...small, display: 'inline-block' }}>
      {label}
      <input type="file" hidden accept={accept} multiple={multiple} onChange={(e) => { onFiles(e.target.files); e.target.value = '' }} />
    </label>
  )
}
