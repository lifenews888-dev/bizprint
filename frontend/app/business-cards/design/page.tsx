'use client'
/**
 * Нэрийн хуудас бүтээх (Vistaprint/MOO маягийн энгийн урсгал):
 *   загвар сонгох эсвэл өөрийн дэвсгэр/бэлэн дизайнаа оруулах → мэдээллээ бөглөх → шалгах → цаас, тоо → сагс.
 * Харагдаж буй зураг яг хэвлэгдэнэ: хэвлэлийн PDF (96×61 мм, 3 мм bleed, 600 dpi) хөтөч дээр үүсч захиалгад хавсарна.
 */
import DecoPanel from '@/components/bizcard/DecoPanel'
import NfcWrite from '@/components/bizcard/NfcWrite'
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { AlertTriangle, ArrowLeft, Check, Eye, Languages, Ruler, FileUp, ImagePlus, LayoutTemplate, Loader2, Minus, PaintBucket, Palette, Plus, QrCode, Redo2, RotateCcw, Shapes, ShoppingCart, Trash2, Type, Undo2, Upload, X } from 'lucide-react'
import CardThumb from '@/components/bizcard/CardThumb'
import { kindOf } from '@/lib/bizcard/kinds'
import CardCanvas from '@/components/bizcard/CardCanvas'
import ElementPanel from '@/components/bizcard/ElementPanel'
import {
  CARD_SIZES, EN_KEYS, FIELDS, FONTS, INVITE_LIMITS, INVITE_SIZES, PRESETS, SIZE_LIMITS, printSizeOf, SOCIALS, TRIM, applyPreset, bilingualBack, resizeDesign, setTrim, sizeLabel, suggestEn, checkDesign, clone, fromPreset, isDark, isSocial, restyle, stampBack, uid, vcard,
  type CardData, type Design, type El, type FieldKey, type QrMode, type Side, type TextEl,
} from '@/lib/bizcard/design'
import { imageSize, loadImage, measureText } from '@/lib/bizcard/render'
import { getDesign, uploadFile } from '@/lib/bizcard/api'
import { apiFetch, getToken } from '@/lib/api'
import { fmt, getItem, getType, priceLine, type Line } from '@/lib/pricing'
import { cartItemFor, notifyCartAdded } from '@/lib/pricing/cart'
import { useStore } from '@/lib/store'

const DRAFT = 'bp_bizcard_draft_v2'
const MAX_FILE = 10 * 1024 * 1024

/** Материал — үнэ нь каталогоос (BC-*, ширхгийн шатлалтай үнэ) */
type Material = { code: string; name: string; note: string; spot?: 'foil' | 'uv' }
const MATERIALS: Material[] = [
  { code: 'BC-01', name: 'Энгийн', note: '300гр, өнгөлгөөгүй' },
  { code: 'BC-02', name: 'Бүрэлттэй', note: 'Матт/гялгар ламинат' },
  { code: 'BC-03', name: 'Лактай', note: 'Бүтэн гялгар лак' },
  { code: 'BC-04', name: 'Крафт', note: 'Эко бор цаас' },
  { code: 'BC-05', name: 'Дизайны цаас', note: 'Бүтэцтэй, тансаг' },
  { code: 'BC-06', name: 'Зузаан 600гр', note: 'Давхар, хатуу' },
  { code: 'BC-07', name: 'Алт/мөнгөн фойл', note: 'Дарамал гялалзуур', spot: 'foil' },
  { code: 'BC-08', name: 'Товгор UV', note: '3D гялгар лак', spot: 'uv' },
  { code: 'BC-09', name: 'Пластик', note: 'PVC 0.76мм, цагаан' },
  { code: 'BC-10', name: 'Тунгалаг пластик', note: 'Тунгалаг/хөлдүү PVC' },
]
/** Картын төрөл бүрийн санал болгох материал, дугаарлалт */
const KIND_DEFAULT: Record<string, { code: string; numbering?: boolean }> = {
  business: { code: 'BC-02' }, gift: { code: 'BC-02', numbering: true }, loyalty: { code: 'BC-01' },
  discount: { code: 'BC-09', numbering: true }, appointment: { code: 'BC-01' }, promo: { code: 'BC-01' }, thanks: { code: 'BC-01' },
}
const QTYS = [100, 200, 300, 500, 1000, 2000]
const MIN_QTY = 100
const ADDON_CORNER = 'BC-A1'
const ADDON_NUMBER = 'BC-A2'
const SPOT_LABEL = { foil: 'Алт/мөнгөн фойлоор дарах', uv: 'Товгор UV лакаар тодруулах' } as const

function lineFor(code: string, qty: number, id: string, corners = false, numbering = false): Line {
  const q = Math.max(MIN_QTY, Math.round(qty || MIN_QTY))
  const addons: Record<string, number> = {}
  if (corners) addons[ADDON_CORNER] = q
  if (numbering) addons[ADDON_NUMBER] = q
  return { id, kind: 'item', code, qty: q, ...(corners || numbering ? { addons } : {}) }
}

const input = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-[14px] text-gray-900 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100'
const chip = 'rounded-full border px-3 py-1.5 text-[12.5px] transition'
const usedKeys = (d: Design) => new Set([d.front, d.back].flatMap((s) => s?.els ?? []).filter((e): e is TextEl => e.kind === 'text').map((e) => e.key))
const readAsDataUrl = (f: Blob) => new Promise<string>((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(f) })

type Mode = 'template' | 'own' | 'full'
type TabId = 'file' | 'size' | 'text' | 'logo' | 'qr' | 'graphics' | 'color' | 'bg' | 'layout'
/** Vistaprint Studio маягийн хэрэгслийн багана */
const TABS: { id: TabId; label: string; title: string; Icon: typeof Type }[] = [
  { id: 'file', label: 'Файл', title: 'Бэлэн дизайнаа оруулах', Icon: FileUp },
  { id: 'size', label: 'Хэмжээ', title: 'Хэмжээ, чиглэл', Icon: Ruler },
  { id: 'text', label: 'Текст', title: 'Таны мэдээлэл', Icon: Type },
  { id: 'logo', label: 'Лого', title: 'Лого', Icon: ImagePlus },
  { id: 'qr', label: 'QR код', title: 'QR код', Icon: QrCode },
  { id: 'graphics', label: 'Чимэглэл', title: 'Чимэглэл, хээ', Icon: Shapes },
  { id: 'color', label: 'Өнгө', title: 'Загварын өнгө', Icon: Palette },
  { id: 'bg', label: 'Дэвсгэр', title: 'Дэвсгэр', Icon: PaintBucket },
  { id: 'layout', label: 'Загвар', title: 'Байрлал, фонт', Icon: LayoutTemplate },
]
const BG_COLORS = ['#ffffff', '#f8fafc', '#fbf7ef', '#f5efe6', '#fdf2f8', '#f0fdf4', '#eff6ff', '#111827', '#0f172a', '#1e3a8a', '#14532d', '#7a1f1f']
type Draft = { code: string; mode: Mode; design: Design; data: CardData; paper: string; qty: number; corners?: boolean; numbering?: boolean; qrMode?: QrMode; qrExtra?: string; nfc?: boolean; qrOnly?: FieldKey[] }
type Program = { id: string; name: string; required_stamps?: number; reward_description?: string; staff_pin?: string }

function Editor() {
  const sp = useSearchParams()
  const router = useRouter()
  const { addToCart } = useStore()
  const code = sp.get('t') || (sp.get('own') ? 'OWN' : sp.get('full') ? 'FULL' : 'ST-01')
  const mode: Mode = code === 'OWN' ? 'own' : code === 'FULL' ? 'full' : 'template'
  const kind = kindOf(code, sp.get('kind'))
  // Урилга: ?inv=<урилгын id> — цахим урилгын мэдээлэл, QR; ?personal=1 — зочин бүрт нэр, хувийн QR
  const isInvite = kind.id === 'invitation'
  const invId = sp.get('inv')

  const [design, setDesign] = useState<Design | null>(null)
  const [name, setName] = useState('')
  const [data, setData] = useState<CardData>({})
  // QR: холбоос | контакт хадгалах | дижитал нэрийн хуудас | урамшууллын (тамганы) карт
  const [qrMode, setQrMode] = useState<QrMode>('link')
  const [qrExtra, setQrExtra] = useState('') // дижитал картын эсвэл loyalty-ийн холбоос
  const [programs, setPrograms] = useState<Program[] | null>(null)
  const [newProg, setNewProg] = useState({ name: '', stamps: 10, reward: '' })
  const [digital, setDigital] = useState<string | null | undefined>(undefined)
  const [digitalBusy, setDigitalBusy] = useState(false)
  const [digitalMsg, setDigitalMsg] = useState('')
  // NFC чип: QR-тэй ижил холбоос (эсвэл контакт) бичигдэнэ — утсаа хүргэхэд шууд нээгдэнэ
  const [nfc, setNfc] = useState(false)
  // Карт дээр гарахгүй, зөвхөн QR (контакт), NFC, дижитал нэрийн хуудсанд орох мэдээлэл
  const [qrOnly, setQrOnly] = useState<FieldKey[]>([])
  const [addTo, setAddTo] = useState<'card' | 'qr'>('card')
  const [customSize, setCustomSize] = useState<{ w: string; h: string }>({ w: '', h: '' })
  const prevBack = useRef<Design['back'] | undefined>(undefined)
  const [sideKey, setSideKey] = useState<'front' | 'back'>('front')
  const [selected, setSelected] = useState<string | null>(null)
  const [guides, setGuides] = useState(true)
  const kd = KIND_DEFAULT[kind.id] || KIND_DEFAULT.business
  const [paperId, setPaperId] = useState<string>(kd.code)
  const [qty, setQty] = useState(kind.id === 'business' ? 200 : kind.id === 'invitation' ? 100 : 500)
  const [invGsm, setInvGsm] = useState(300)
  const [invLam, setInvLam] = useState(false)
  const [personal, setPersonal] = useState(sp.get('personal') === '1')
  const [invGuests, setInvGuests] = useState<{ name: string; token: string }[]>([])
  const [invSlug, setInvSlug] = useState('')
  const [invMsg, setInvMsg] = useState('')
  const [corners, setCorners] = useState(false)
  const [numbering, setNumbering] = useState(!!kd.numbering)
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [, force] = useState(0)
  const files = useRef<{ logo?: File; front?: File; back?: File; fullFront?: File; fullBack?: File }>({})
  const [fullNames, setFullNames] = useState<{ front?: string; back?: string }>({})
  const [tab, setTab] = useState<TabId>('text')
  const [zoom, setZoom] = useState(1)
  const [preview, setPreview] = useState(false)
  const [review, setReview] = useState(false)

  /* ---------- Эхлүүлэх: ноорог → загвар ---------- */
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const raw = localStorage.getItem(DRAFT)
        const d: Draft | null = raw ? JSON.parse(raw) : null
        if (d && d.code === code && d.design) {
          setDesign(d.design); setData(d.data || {}); if (d.paper?.startsWith('BC-')) setPaperId(d.paper); setQty(Math.max(kind.id === 'invitation' ? 10 : MIN_QTY, d.qty || 500)); setCorners(!!d.corners); if (d.numbering != null) setNumbering(d.numbering); setQrMode(d.qrMode || 'link'); setQrExtra(d.qrExtra || ''); setNfc(!!d.nfc); setQrOnly(d.qrOnly || [])
          setName(code === 'OWN' ? 'Өөрийн дэвсгэр' : code === 'FULL' ? 'Бэлэн дизайн' : '')
          if (code !== 'OWN' && code !== 'FULL') getDesign(code).then((r) => alive && r && setName(r.name))
          return
        }
      } catch { /* ноорог эвдэрсэн */ }
      // каталогт «өөрийн мэдээллээр харах»-д оруулсан нэр, албан тушаал, утсыг шууд бөглөнө
      try {
        const m = JSON.parse(localStorage.getItem('bp_bizcard_preview_v1') || 'null')
        if (m && (m.name || m.title || m.phone)) setData((x) => ({ ...x, name: m.name || x.name, title: m.title || x.title, phone: m.phone || x.phone }))
      } catch { /* */ }
      if (mode === 'own') { setDesign(fromPreset('left')); setName('Өөрийн дэвсгэр'); return }
      if (mode === 'full') { setDesign({ front: { bg: null, bgColor: '#ffffff', els: [] }, back: { bg: null, bgColor: '#ffffff', els: [] } }); setName('Бэлэн дизайн'); return }
      if (kind.id !== 'business') setData((x) => ({ ...kind.sample, ...x }))
      const r = await getDesign(code)
      if (!alive) return
      if (!r) { setNotFound(true); return }
      setDesign(clone(r.design)); setName(r.name)
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, mode])

  // ноорог хадгалах (нэвтрэх рүү шилжсэн ч алдахгүй)
  useEffect(() => {
    if (!design) return
    const t = setTimeout(() => {
      try {
        const safe = { ...data, logo: data.logo?.startsWith('blob:') ? undefined : data.logo }
        const des = JSON.parse(JSON.stringify(design, (_k, v) => (typeof v === 'string' && v.startsWith('blob:') ? null : v)))
        localStorage.setItem(DRAFT, JSON.stringify({ code, mode, design: des, data: safe, paper: paperId, qty, corners, numbering, qrMode, qrExtra, nfc, qrOnly } satisfies Draft))
      } catch { /* хэт том (лого) — алгасна */ }
    }, 400)
    return () => clearTimeout(t)
  }, [design, data, paperId, qty, corners, numbering, code, mode, qrMode, qrExtra, nfc, qrOnly])


  /* ---------- Урилга: цахим урилгын мэдээлэл, зочид ---------- */
  const invLoaded = useRef(false)
  useEffect(() => {
    if (!isInvite || !invId || !design || invLoaded.current || !getToken()) return
    invLoaded.current = true
    ;(async () => {
      type Inv = { id: string; slug: string; title?: string; description?: string; event_date?: string; event_time?: string; venue_name?: string; venue_address?: string; status?: string; hero_section?: { names?: string; subtitle?: string; greeting?: string } }
      const list = await apiFetch<Inv[] | { data: Inv[] }>('/invitations/my').catch(() => [] as Inv[])
      const arr = Array.isArray(list) ? list : list?.data || []
      const inv = arr.find((x) => x.id === invId)
      if (!inv) { setInvMsg('Урилга олдсонгүй — «Миний самбар → Урилга»-аас дахин нээнэ үү.'); return }
      setInvSlug(inv.slug)
      const d = inv.event_date ? new Date(inv.event_date) : null
      const days = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба']
      const date = d && !isNaN(+d) ? `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}, ${days[d.getDay()]} гараг` : ''
      const fill: CardData = {
        event: inv.title || undefined,
        host: inv.hero_section?.names || undefined,
        message: inv.hero_section?.greeting || inv.description || undefined,
        date: date || undefined,
        time: inv.event_time ? `${inv.event_time} цагаас` : undefined,
        venue: [inv.venue_name, inv.venue_address].filter(Boolean).join(', ') || undefined,
      }
      const url = `${window.location.origin}/invite/${inv.slug}`
      setData((x) => ({ ...x, ...Object.fromEntries(Object.entries(fill).filter(([, v]) => v)), qr: url }))
      setQrMode('link')
      const gs = await apiFetch<{ name: string; invite_token: string; delivery?: string }[]>(`/invitations/${inv.id}/guests`).catch(() => [])
      const paper = (Array.isArray(gs) ? gs : []).filter((g) => g.delivery === 'paper' || g.delivery === 'both').map((g) => ({ name: g.name, token: g.invite_token }))
      setInvGuests(paper)
      if (inv.status === 'draft') setInvMsg('Цахим урилга ноорог байна — QR ажиллахын тулд «Нийтлэх» дарна уу.')
    })()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInvite, invId, design])
  /** Хувийн урилгын зочны мөр: «{нэр}»-ийг солино, үгүй бол «Эрхэм хүндэт Нэр танаа» */
  const guestLine = (n: string) => (data.guest && data.guest.includes('{нэр}') ? data.guest.split('{нэр}').join(n) : `Эрхэм хүндэт ${n} танаа`)
  const usePersonal = isInvite && personal && invGuests.length > 0 && !!invSlug

  /* ---------- Буцаах / дахих ---------- */
  const hist = useRef<{ past: Design[]; future: Design[]; last: Design | null; skip: boolean }>({ past: [], future: [], last: null, skip: false })
  useEffect(() => {
    if (!design) return
    const h = hist.current
    if (h.skip) { h.skip = false; h.last = design; return }
    const t = setTimeout(() => {
      if (h.last && h.last !== design) { h.past = [...h.past.slice(-49), h.last]; h.future = []; force((n) => n + 1) }
      h.last = design
    }, 350)
    return () => clearTimeout(t)
  }, [design])
  const undo = useCallback(() => {
    const h = hist.current
    const prev = h.past.pop()
    if (!prev || !h.last) return
    h.future.push(h.last); h.skip = true; h.last = prev; setDesign(prev); setSelected(null); force((n) => n + 1)
  }, [])
  const redo = useCallback(() => {
    const h = hist.current
    const next = h.future.pop()
    if (!next || !h.last) return
    h.past.push(h.last); h.skip = true; h.last = next; setDesign(next); setSelected(null); force((n) => n + 1)
  }, [])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement)?.closest('input,textarea,select')) return
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); undo() }
      else if (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey)) { e.preventDefault(); redo() }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [undo, redo])
  const canUndo = hist.current.past.length > 0
  const canRedo = hist.current.future.length > 0

  const side: Side | null = design ? (sideKey === 'back' ? design.back : design.front) : null
  const setSide = useCallback((fn: (s: Side) => Side) => {
    setDesign((d) => {
      if (!d) return d
      const cur = sideKey === 'back' ? d.back : d.front
      if (!cur) return d
      return sideKey === 'back' ? { ...d, back: fn(cur) } : { ...d, front: fn(cur) }
    })
  }, [sideKey])
  const changeEl = (el: El) => setSide((s) => ({ ...s, els: s.els.map((e) => (e.id === el.id ? el : e)) }))
  const deleteEl = (id: string) => { setSide((s) => ({ ...s, els: s.els.filter((e) => e.id !== id) })); setSelected(null) }
  const selectedEl = side?.els.find((e) => e.id === selected) || null

  /** Дүрслэл, шалгалт, PDF-д ашиглах өгөгдөл — QR-ийн агуулгыг сонголтоос бодно */
  const view: CardData = useMemo(() => {
    const qr = qrMode === 'vcard' ? (data.name || data.phone ? vcard(data) : '') : qrMode === 'link' ? data.qr || '' : qrExtra
    return { ...data, qr: qr || undefined }
  }, [data, qrMode, qrExtra])

  // зургийн хэмжээ мэдэгдмэгц шалгалтыг шинэчилнэ
  useEffect(() => {
    const urls = [design?.front.bg, design?.back?.bg, data.logo].filter(Boolean) as string[]
    Promise.all(urls.map(loadImage)).then(() => force((n) => n + 1))
  }, [design?.front.bg, design?.back?.bg, data.logo])

  const issues = useMemo(() => {
    if (!design || mode === 'full') return []
    try { return checkDesign(design, view, imageSize, (el, v) => measureText(el, v)) } catch { return [] }
  }, [design, view, mode])
  const errors = issues.filter((i) => i.level === 'error')

  const paper = MATERIALS.find((p) => p.code === paperId) || MATERIALS[0]
  /** Урилга — хэвлэлийн хөдөлгүүрээр (PX-17): хэмжээ, нүүр, цаас, тоо ширхэг */
  const inviteLine = (q: number, id = 'invitation'): Line => ({
    id, kind: 'print', code: 'PX-17', qty: q,
    spec: { totalPages: design?.back ? 2 : 1, ...printSizeOf(design?.size), paperGsm: invGsm, colorMode: 'color', folding: false, uvCoating: invLam, dieCutting: false, embossing: false, bindingType: '', hasCover: false, coverGsm: invGsm, coverColorMode: 'color' },
  })
  const pieces = isInvite ? (usePersonal ? invGuests.length : Math.max(10, Math.round(qty || 10))) : Math.max(MIN_QTY, Math.round(qty || MIN_QTY))
  const line = isInvite ? inviteLine(pieces) : lineFor(paper.code, pieces, 'bizcard', corners, numbering)
  const priced = priceLine(line)
  const perPiece = priced ? Math.round(priced.inc / pieces) : 0
  const spotLabel = paper.spot ? SPOT_LABEL[paper.spot] : ''
  const fromPrice = (c: string) => { const it = getItem(c); return it ? (it.tiers?.[0]?.inc ?? it.inc) : 0 }

  // Тайралтын хэмжээ — загвараас (90×55, босоо, квадрат, улсын стандарт…). Зурах, шалгах бүх функц TRIM-ийг уншина
  setTrim(design?.size)

  /* ---------- Хэмжээ ---------- */
  const curSize = design?.size || { w: 90, h: 55 }
  const portrait = curSize.h > curSize.w
  const applySize = (w: number, h: number) => {
    if (!design) return
    const L = isInvite ? INVITE_LIMITS : SIZE_LIMITS
    const W = Math.min(L.max, Math.max(L.min, Math.round(w * 10) / 10))
    const H = Math.min(L.max, Math.max(L.min, Math.round(h * 10) / 10))
    if (W === curSize.w && H === curSize.h) return
    setDesign(resizeDesign(design, { w: W, h: H }))
    setSelected(null)
  }
  const flip = () => applySize(curSize.h, curSize.w)

  /* ---------- Хоёр хэл ---------- */
  const bilingual = !!design?.back?.els.some((e) => e.kind === 'text' && e.lang === 'en')
  const toggleBilingual = () => {
    if (!design) return
    if (bilingual) {
      setDesign({ ...design, back: prevBack.current === undefined ? null : prevBack.current })
      prevBack.current = undefined
      return
    }
    prevBack.current = design.back
    setData((d) => ({ ...d, en: { ...Object.fromEntries(Object.entries(suggestEn(d)).filter(([, v]) => v)), ...(d.en || {}) } }))
    setDesign({ ...design, back: bilingualBack(design.front) })
    setSideKey('back')
  }
  const setEn = (k: FieldKey, v: string) => setData((d) => ({ ...d, en: { ...(d.en || {}), [k]: v } }))

  /* ---------- Зөвхөн QR, NFC-д ---------- */
  const toQrOnly = (k: FieldKey) => {
    if (!design) return
    const strip = (x: Design['back']) => x && { ...x, els: x.els.filter((e) => !(e.kind === 'text' && e.key === k)) }
    setDesign({ ...design, front: strip(design.front)!, back: strip(design.back) })
    setQrOnly((q) => (q.includes(k) ? q : [...q, k]))
    setSelected(null)
  }

  /* ---------- Мэдээлэл ---------- */
  const keys = design ? usedKeys(design) : new Set<string>()
  const missing = FIELDS.filter((f) => !keys.has(f.key) && !qrOnly.includes(f.key) && !isSocial(f.key) && kind.fields.includes(f.key))
  const missingSocial = FIELDS.filter((f) => !keys.has(f.key) && !qrOnly.includes(f.key) && isSocial(f.key))
  const qrOnlyFields = FIELDS.filter((f) => qrOnly.includes(f.key) && !keys.has(f.key))
  const addChip = (k: FieldKey) => (addTo === 'qr' ? setQrOnly((q) => [...q, k]) : addField(k))
  const addField = (k: FieldKey) => {
    if (!design) return
    setQrOnly((q) => q.filter((x) => x !== k))
    const s = design.front
    const texts = s.els.filter((e): e is TextEl => e.kind === 'text')
    const last = texts.reduce<TextEl | null>((a, e) => (!a || e.y > a.y ? e : a), null)
    const base = texts.find((e) => e.key === 'phone') || last
    const y = Math.min(TRIM.h - 8, (last?.y ?? 10) + 4.2)
    const el: TextEl = {
      id: uid(), kind: 'text', key: k, x: base?.x ?? 6, y, w: base?.w ?? 50, size: base?.size ?? 7.5,
      font: base?.font || 'Montserrat', weight: 400, color: base?.color || '#1f2937', align: base?.align || 'left',
      icon: FIELDS.find((f) => f.key === k)?.icon || null,
    }
    setDesign({ ...design, front: { ...s, els: [...s.els, el] } })
    setSideKey('front')
    setSelected(el.id)
  }
  const ensureQr = (v: string) => {
    setData((d) => ({ ...d, qr: v }))
    placeQr(!!v)
  }
  const placeQr = (want: boolean) => {
    if (!design || !want) return
    const has = [design.front, design.back].some((s) => s?.els.some((e) => e.kind === 'qr'))
    if (!has) {
      const target = design.back && design.back.els.length < 3 ? 'back' : 'front'
      const el: El = target === 'back' ? { id: uid(), kind: 'qr', x: 36, y: 12, w: 18, color: '#000000', bg: '#ffffff' } : { id: uid(), kind: 'qr', x: 68, y: 33, w: 16, color: '#000000', bg: '#ffffff' }
      setDesign((d) => d && (target === 'back' ? { ...d, back: { ...d.back!, els: [...d.back!.els, el] } } : { ...d, front: { ...d.front, els: [...d.front.els, el] } }))
    }
  }

  const chooseQr = async (m: QrMode) => {
    setQrMode(m)
    setQrExtra('')
    placeQr(true)
    if ((m === 'digital' || m === 'loyalty') && !getToken()) return
    if (m === 'digital' && digital === undefined) {
      // /digital-card/my → { card: { slug }, subscription } (өмнө нь slug-ийг буруу газраас уншдаг байсан тул үргэлж «алга» гэж гардаг байсан)
      const r = await apiFetch<{ card?: { slug?: string } | null; data?: { card?: { slug?: string } | null } }>('/digital-card/my').catch(() => null)
      const slug = r?.card?.slug || r?.data?.card?.slug
      if (slug) {
        const url = `${window.location.origin}/u/${slug}`
        setDigital(url); setQrExtra(url)
      } else await syncDigital()
    } else if (m === 'digital' && digital) setQrExtra(digital)
    if (m === 'loyalty' && programs === null) {
      const r = await apiFetch<Program[] | { data: Program[] }>('/loyalty/my-programs').catch(() => [])
      setPrograms(Array.isArray(r) ? r : r?.data || [])
    }
  }
  /** Нэрийн хуудасны мэдээллээр дижитал нэрийн хуудсыг үүсгэх / шинэчлэх (байхгүй бол үүсч, туршилтын хугацаа эхэлнэ) */
  const syncDigital = async () => {
    setDigitalBusy(true); setDigitalMsg('')
    const web = (data.web || '').trim()
    const body = {
      display_name: data.name || undefined, job_title: data.title || undefined, company_name: data.company || undefined,
      company_message: data.slogan || undefined, phone: data.phone || undefined, email: data.email || undefined,
      website: web ? (/^https?:/i.test(web) ? web : `https://${web}`) : undefined, address: data.address || undefined,
      logo_url: data.logo && /^https?:/i.test(data.logo) ? data.logo : undefined,
      social_links: SOCIALS.filter((x) => data[x.key]).map((x) => ({ platform: x.key, value: data[x.key] as string })),
    }
    try {
      const r = await apiFetch<{ slug?: string; data?: { slug?: string } }>('/digital-card', { method: 'POST', body })
      const slug = r?.slug || r?.data?.slug
      const url = slug ? `${window.location.origin}/u/${slug}` : null
      setDigital(url)
      if (url) { setQrExtra(url); setDigitalMsg('Нэрийн хуудасны мэдээллээр шинэчлэгдлээ.') }
    } catch {
      setDigital(null); setDigitalMsg('Дижитал нэрийн хуудас үүсгэж чадсангүй — дахин оролдоно уу.')
    } finally { setDigitalBusy(false) }
  }
  const pickProgram = (p: Program) => {
    setQrExtra(`${window.location.origin}/loyalty/stamp/${p.id}`)
    if (!newProg.reward && p.reward_description) setNewProg((n) => ({ ...n, reward: p.reward_description || '' }))
    setNewProg((n) => ({ ...n, stamps: p.required_stamps || n.stamps, name: p.name }))
  }
  const createProgram = async () => {
    setError('')
    try {
      setBusy('Урамшууллын хөтөлбөр үүсгэж байна…')
      const r = await apiFetch<{ program?: Program; staff_pin?: string; data?: { program?: Program } }>('/loyalty/from-card-order', {
        method: 'POST',
        body: { name: newProg.name || data.company || data.name || 'Урамшуулал', required_stamps: newProg.stamps, reward_type: 'free', reward_description: newProg.reward || undefined },
      })
      const p0 = r?.program || r?.data?.program
      if (!p0) throw new Error('Хөтөлбөр үүссэнгүй')
      const p = { ...p0, staff_pin: p0.staff_pin || r?.staff_pin }
      setPrograms((xs) => [p, ...(xs || [])])
      pickProgram(p)
    } catch (e) { setError((e as Error).message) } finally { setBusy('') }
  }
  const makeStampBack = () => {
    if (!design) return
    const t = design.front.els.find((e): e is TextEl => e.kind === 'text')
    const accent = design.front.els.find((e): e is TextEl => e.kind === 'text' && e.key === 'title')?.color || '#0b5cff'
    setDesign({ ...design, back: stampBack(design.back, { count: newProg.stamps, title: newProg.name || data.company || 'Урамшууллын карт', reward: newProg.reward, color: accent, ink: t?.color || '#1f2937', font: t?.font || 'Montserrat' }) })
    setSideKey('back')
  }

  const onLogo = async (f?: File) => {
    setError('')
    if (!f) return
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) return setError('Лого PNG, JPG эсвэл WEBP байх ёстой. AI, PDF, SVG файлаа захиалгын тэмдэглэлд дурдаж илгээж болно.')
    if (f.size > MAX_FILE) return setError('Файл 10MB-аас ихгүй байх ёстой.')
    files.current.logo = f
    const url = f.size < 1.5e6 ? await readAsDataUrl(f) : URL.createObjectURL(f)
    setData((d) => ({ ...d, logo: url }))
    if (design && ![design.front, design.back].some((s) => s?.els.some((e) => e.kind === 'logo'))) {
      setDesign({ ...design, front: { ...design.front, els: [...design.front.els, { id: uid(), kind: 'logo', x: 6, y: 5, w: 22, h: 9, align: 'left' }] } })
    }
  }

  const onBg = async (which: 'front' | 'back', f?: File) => {
    setError('')
    if (!f || !design) return
    if (!/^image\/(png|jpe?g|webp)$/.test(f.type)) return setError('Дэвсгэр PNG, JPG эсвэл WEBP зураг байх ёстой (PDF бол «Бэлэн дизайн оруулах»-ыг ашиглана уу).')
    if (f.size > MAX_FILE) return setError('Файл 10MB-аас ихгүй байх ёстой.')
    files.current[which] = f
    const url = URL.createObjectURL(f)
    const im = await loadImage(url)
    const dark = im ? await averageDark(im) : false
    let next: Design = which === 'back' ? { ...design, back: { ...(design.back || { bgColor: '#ffffff', els: [] }), bg: url } } : { ...design, front: { ...design.front, bg: url } }
    if (mode === 'own' && which === 'front') next = restyle(next, dark ? { ink: '#ffffff', accent: '#facc15' } : { ink: '#1f2937', accent: '#0b5cff' })
    setDesign(next)
    setSideKey(which)
  }

  const onFull = async (which: 'front' | 'back', f?: File) => {
    setError('')
    if (!f || !design) return
    if (!/^(image\/(png|jpe?g|webp)|application\/pdf)$/.test(f.type)) return setError('PDF, PNG, JPG эсвэл WEBP файл оруулна уу.')
    if (f.size > MAX_FILE) return setError('Файл 10MB-аас ихгүй байх ёстой. Илүү том бол үнийн санал хэсгээр илгээнэ үү.')
    files.current[which === 'front' ? 'fullFront' : 'fullBack'] = f
    setFullNames((n) => ({ ...n, [which]: f.name }))
    if (f.type !== 'application/pdf') {
      const url = URL.createObjectURL(f)
      await loadImage(url)
      setDesign((d) => d && (which === 'back' ? { ...d, back: { bg: url, bgColor: '#ffffff', els: [] } } : { ...d, front: { bg: url, bgColor: '#ffffff', els: [] } }))
    }
    setSideKey(which)
  }

  /* ---------- Захиалах ---------- */
  const order = async () => {
    if (!design || !priced) return
    setError('')
    if (!getToken()) {
      router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)
      return
    }
    if (mode === 'full' && !files.current.fullFront && !design.front.bg) return setError('Нүүр талын файлаа оруулна уу.')
    try {
      const tag = Date.now().toString(36)
      const ext = (f: File) => (f.name.split('.').pop() || 'jpg').toLowerCase()
      let printUrl = ''
      let backUrl = ''
      let thumbUrl = ''
      const done: Design = clone(design)
      // өөрийн дэвсгэр, лого — эх файлыг хадгална (дахин засах, үйлдвэрт)
      setBusy('Файл хуулж байна…')
      for (const w of ['front', 'back'] as const) {
        const f = files.current[w]
        const s = done[w]
        if (f && s?.bg?.startsWith('blob:')) s.bg = await uploadFile(f, `bizcard-bg-${tag}-${w}.${ext(f)}`)
      }
      const logoUrl = files.current.logo ? await uploadFile(files.current.logo, `bizcard-logo-${tag}.${ext(files.current.logo)}`) : data.logo && !data.logo.startsWith('data:') && !data.logo.startsWith('blob:') ? data.logo : ''

      const { buildPdf, buildThumb } = await import('@/lib/bizcard/pdf')
      const pdfFront = mode === 'full' && files.current.fullFront?.type === 'application/pdf'
      if (pdfFront) {
        printUrl = await uploadFile(files.current.fullFront!, `business-card-${tag}-front.pdf`)
        if (files.current.fullBack) backUrl = await uploadFile(files.current.fullBack, `business-card-${tag}-back.${ext(files.current.fullBack)}`)
      } else {
        setBusy('Хэвлэлийн PDF бэлтгэж байна…')
        const pdfDesign = mode === 'full' && !files.current.fullBack && !design.back?.bg ? { ...design, back: null } : design
        const variants = usePersonal ? invGuests.map((g) => ({ guest: guestLine(g.name), qr: `${window.location.origin}/invite/${invSlug}?t=${g.token}` })) : undefined
        if (variants) setBusy(`Хувийн урилга бэлтгэж байна (${variants.length} зочин)…`)
        const pdf = await buildPdf(pdfDesign, view, undefined, variants)
        setBusy('Хэвлэлийн файл хуулж байна…')
        printUrl = await uploadFile(pdf, `business-card-${tag}.pdf`)
      }
      const thumb = await buildThumb(design, view).catch(() => null)
      if (thumb) thumbUrl = await uploadFile(thumb, `bizcard-thumb-${tag}.jpg`).catch(() => '')

      setBusy('Сагсанд нэмж байна…')
      const type = getType(isInvite ? 'invitation' : 'bizcard')
      const l = isInvite ? inviteLine(pieces, `invitation-${tag}`) : lineFor(paper.code, pieces, `bizcard-${tag}`, corners, numbering)
      const p = priceLine(l)
      if (!type || !p) throw new Error('Үнийн мэдээлэл олдсонгүй.')
      const product = await apiFetch<{ id?: string; data?: { id: string } }>(isInvite ? '/products/invitation' : '/products/bizcard', { auth: false }).catch(() => null)
      const productId = product?.id || product?.data?.id
      const c = cartItemFor(type, l, p, productId)
      const cleanData = { ...view, logo: logoUrl || undefined }
      const specs = {
        ...c.item.specs,
        // хэвлэлийн эх файл бэлэн (систем үүсгэсэн PDF) — бусад барааны «Файл бэлэн» сонголттой ижил бүртгэгдэнэ
        artwork: { mode: 'ready', note: '', files: [{ url: printUrl, name: `${isInvite ? (usePersonal ? `Хувийн урилга (${invGuests.length} зочин)` : 'Урилга') : 'Нэрийн хуудас'} ${tag}.pdf`, size: 0 }, ...(backUrl ? [{ url: backUrl, name: `Нэрийн хуудас ${tag} — ар.pdf`, size: 0 }] : [])] },
        product_name: isInvite ? 'Урилга' : kind.name,
        business_card: {
          source: 'designer-v2', kind: kind.id, template: code, template_name: name, mode, paper: `${paper.name} (${paper.note})`, material_code: paper.code, pieces, corners, numbering, qr_mode: qrMode,
          nfc: nfc ? { enabled: true, payload: view.qr || null, note: 'NFC чип — QR-тэй ижил агуулга бичнэ, үнийг менежер тохирно' } : null,
          spot_lacquer: !!paper.spot && [design.front, design.back].some((x) => x?.els.some((e) => e.spot)),
          spot_kind: paper.spot || null,
          data: cleanData, design: { ...done, front: { ...done.front }, back: done.back },
          print_file_url: printUrl, back_file_url: backUrl || null, thumb_url: thumbUrl || null, logo_url: logoUrl || null,
          size: `${sizeLabel(done.size)}${(done.size?.h || 55) > (done.size?.w || 90) ? ' (босоо)' : ''}, bleed 3 мм`,
          bilingual: !!done.back?.els.some((e) => e.kind === 'text' && e.lang === 'en'),
          qr_only_fields: qrOnly,
        },
        ...(isInvite ? {
          invitation: {
            invitation_id: invId || null, slug: invSlug || null, url: invSlug ? `${window.location.origin}/invite/${invSlug}` : view.qr || null,
            paper_gsm: invGsm, uv: invLam, personal: usePersonal,
            guests: usePersonal ? invGuests.map((g) => g.name) : [],
            note: usePersonal ? `PDF-д зочин бүрт нүүр+ар хос хуудас (${invGuests.length} зочин), дарааллаар нь хэвлэнэ` : null,
          },
        } : {}),
      }
      const label = isInvite
        ? `Урилга (${name || 'өөрийн загвар'}) — ${sizeLabel(done.size)}, ${invGsm}гр${usePersonal ? ', хувийн' : ''}, ${pieces}ш`
        : `${kind.name} (${name || 'өөрийн загвар'}) — ${paper.name}, ${pieces.toLocaleString('en-US')}ш${nfc ? ' + NFC чип' : ''}`
      const item = { ...c.item, id: `${c.item.id}:${tag}`, name: label, image: thumbUrl || c.item.image, specs }
      addToCart(item, c.qty)
      notifyCartAdded({ ...c.added, name: label, image: thumbUrl || c.added.image })
      if (productId) await apiFetch('/cart/items', { method: 'POST', body: { product_id: productId, quantity: c.qty, unit_price: c.item.price, specs } }).catch(() => null)
      try { localStorage.removeItem(DRAFT) } catch { /* */ }
      router.push('/checkout?source=cart')
    } catch (e) {
      setError((e as Error).message || 'Алдаа гарлаа. Дахин оролдоно уу.')
    } finally {
      setBusy('')
    }
  }

  if (notFound) {
    return (
      <main className="mx-auto max-w-xl px-5 py-20 text-center">
        <p className="text-[15px] text-gray-700">Загвар олдсонгүй эсвэл идэвхгүй болсон байна.</p>
        <Link href="/business-cards" className="mt-4 inline-block rounded-full bg-blue-700 px-5 py-2.5 text-[14px] font-medium text-white">Загварууд руу буцах</Link>
      </main>
    )
  }
  if (!design || !side) return <div className="flex min-h-[60vh] items-center justify-center gap-2 text-gray-500"><Loader2 className="h-5 w-5 animate-spin" /> Ачаалж байна…</div>

  const dataKeys = FIELDS.filter((f) => keys.has(f.key))
  const customs = (['front', 'back'] as const).flatMap((w) => (design[w]?.els || []).filter((e): e is TextEl => e.kind === 'text' && e.key === 'custom').map((el) => ({ el, w })))
  const textColor = (design.front.els.find((e): e is TextEl => e.kind === 'text' && e.key === 'name') || design.front.els.find((e): e is TextEl => e.kind === 'text'))?.color || '#1f2937'
  const accent = design.front.els.find((e): e is TextEl => e.kind === 'text' && e.key === 'title')?.color || '#0b5cff'
  const font = design.front.els.find((e): e is TextEl => e.kind === 'text')?.font || 'Montserrat'
  const tabs = mode === 'full' ? TABS.filter((t) => t.id === 'file') : TABS.filter((t) => t.id !== 'file')
  const cur = tabs.find((t) => t.id === tab) ? tab : tabs[0].id
  // босоо, урт (урилга, босоо нэрийн хуудас) загварт өндрөөр нь багтаана
  const canvasW = Math.round(Math.min(640, (600 * (TRIM.w + 6)) / (TRIM.h + 6)) * zoom)

  return (
    <main className="fixed inset-0 z-[2200] flex flex-col bg-[#eef0f4] text-gray-900">
      {/* ---------- Дээд мөр ---------- */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-gray-200 bg-white px-3 sm:px-4">
        <Link href="/business-cards" className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[13px] text-gray-600 hover:bg-gray-100"><ArrowLeft className="h-4 w-4" /><span className="hidden sm:inline">Загварууд</span></Link>
        <div className="min-w-0 border-l border-gray-200 pl-3">
          <p className="truncate text-[14px] font-semibold">{kind.emoji} {kind.name}{name ? ` · ${name}` : ''}</p>
          <p className="text-[11.5px] text-gray-500">{sizeLabel(design.size)}{portrait ? ' · босоо' : ''} · харагдаж буй нь яг хэвлэгдэнэ</p>
        </div>
        <div className="ml-2 hidden items-center gap-0.5 md:flex">
          <button title="Буцаах (Ctrl+Z)" disabled={!canUndo} onClick={undo} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30"><Undo2 className="h-4 w-4" /></button>
          <button title="Дахих (Ctrl+Y)" disabled={!canRedo} onClick={redo} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-30"><Redo2 className="h-4 w-4" /></button>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <label className="hidden items-center gap-1.5 text-[12.5px] text-gray-600 lg:flex"><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} /> Аюулгүй бүс, тайралт</label>
          <button onClick={() => setPreview(true)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] text-gray-700 hover:bg-gray-100"><Eye className="h-4 w-4" /><span className="hidden sm:inline">Урьдчилан харах</span></button>
          <span className="hidden text-[13px] font-semibold text-gray-900 sm:inline">{priced ? fmt(priced.inc) : ''}</span>
          <button onClick={() => setReview(true)} className="rounded-full bg-blue-700 px-5 py-2 text-[14px] font-medium text-white hover:bg-blue-800">Дараах</button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* ---------- Хэрэгслийн багана ---------- */}
        <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-gray-200 bg-white px-2 py-1.5 md:w-[76px] md:flex-col md:overflow-visible md:border-b-0 md:border-r md:px-1.5 md:py-3">
          {tabs.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`flex min-w-[60px] flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10.5px] leading-tight ${cur === t.id ? 'bg-blue-50 font-semibold text-blue-700' : 'text-gray-600 hover:bg-gray-50'}`}>
              <t.Icon className="h-5 w-5" />{t.label}
            </button>
          ))}
        </nav>

        {/* ---------- Хэрэгслийн самбар ---------- */}
        <aside className="max-h-[38vh] shrink-0 overflow-y-auto border-b border-gray-200 bg-white p-4 md:max-h-none md:w-[320px] md:border-b-0 md:border-r">
          <h2 className="mb-3 text-[15px] font-semibold">{tabs.find((t) => t.id === cur)?.title}</h2>
          {cur === 'file' && (
              <section>
                                <p className="mt-1 text-[12.5px] leading-5 text-gray-500">96×61 мм (тал бүр 3 мм нэмэлт дэвсгэртэй), CMYK, 300 dpi. Текст, логоо ирмэгээс 4 мм дотор байрлуулаарай. PDF, PNG, JPG — 10MB хүртэл.</p>
                {(['front', 'back'] as const).map((w) => (
                  <label key={w} className="mt-3 flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-gray-300 p-3 hover:border-blue-500">
                    <FileUp className="h-5 w-5 text-blue-700" />
                    <span className="min-w-0 flex-1 text-[13px]">
                      <b className="block text-gray-900">{w === 'front' ? 'Нүүр тал' : 'Ар тал (заавал биш)'}</b>
                      <span className="block truncate text-gray-500">{fullNames[w] || 'Файл сонгох'}</span>
                    </span>
                    <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onFull(w, e.target.files?.[0])} />
                  </label>
                ))}
              </section>
          )}
          {cur === 'size' && (
            <div className="space-y-4">
              <div>
                <p className="mb-1.5 text-[12.5px] text-gray-600">Чиглэл</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {([[false, 'Хэвтээ'], [true, 'Босоо']] as const).map(([v, t]) => (
                    <button key={t} type="button" onClick={() => v !== portrait && flip()} className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-[13px] ${v === portrait ? 'border-blue-600 bg-blue-50 font-medium text-blue-800 ring-1 ring-blue-600' : 'border-gray-200 hover:border-gray-300'}`}>
                      <span className={`inline-block border-2 border-current ${v ? 'h-5 w-3.5' : 'h-3.5 w-5'} rounded-[2px]`} />{t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[12.5px] text-gray-600">Стандарт хэмжээ</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {(isInvite ? INVITE_SIZES : CARD_SIZES).map((z) => {
                    const w = portrait && z.w !== z.h ? z.h : z.w, h = portrait && z.w !== z.h ? z.w : z.h
                    const on = Math.abs(curSize.w - w) < 0.05 && Math.abs(curSize.h - h) < 0.05
                    return (
                      <button key={z.id} type="button" onClick={() => applySize(w, h)} className={`rounded-xl border p-2 text-left ${on ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-gray-200 hover:border-gray-300'}`}>
                        <span className="block text-[12.5px] font-medium text-gray-900">{z.label}</span>
                        <span className="block text-[11px] text-gray-500">{portrait && z.w !== z.h ? `${z.h}×${z.w} мм` : z.note}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
              <div>
                <p className="mb-1.5 text-[12.5px] text-gray-600">Өөр хэмжээ (мм, {(isInvite ? INVITE_LIMITS : SIZE_LIMITS).min}–{(isInvite ? INVITE_LIMITS : SIZE_LIMITS).max})</p>
                <div className="flex items-center gap-1.5">
                  <input className={`${input} w-20`} inputMode="decimal" placeholder={String(curSize.w)} value={customSize.w} onChange={(e) => setCustomSize((c) => ({ ...c, w: e.target.value }))} />
                  <span className="text-gray-400">×</span>
                  <input className={`${input} w-20`} inputMode="decimal" placeholder={String(curSize.h)} value={customSize.h} onChange={(e) => setCustomSize((c) => ({ ...c, h: e.target.value }))} />
                  <button type="button" className="rounded-xl bg-blue-700 px-3 py-2 text-[13px] text-white" onClick={() => applySize(Number(customSize.w) || curSize.w, Number(customSize.h) || curSize.h)}>Тохируулах</button>
                </div>
              </div>
              <p className="text-[11.5px] leading-5 text-gray-500">Хэмжээ солиход текст, лого, QR шинэ хэмжээнд шилжинэ — байрлалыг нь чирж засаарай. Дугуй булантай болгохыг захиалахдаа сонгоно. Стандарт бус хэмжээний үнийг манай ажилтан шалгаж баталгаажуулна.</p>
            </div>
          )}
          {cur === 'text' && (
            <div className="space-y-2.5">
              <button type="button" onClick={toggleBilingual} className={`flex w-full items-center gap-2 rounded-xl border p-2.5 text-left ${bilingual ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-gray-300'}`}>
                <Languages className="h-4 w-4 shrink-0 text-blue-700" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-gray-900">{bilingual ? 'Хоёр хэлтэй: нүүр монгол, ар англи' : 'Ар талыг англи хувилбар болгох'}</span>
                  <span className="block text-[11.5px] text-gray-500">{bilingual ? 'Дахин дарвал өмнөх ар тал руу буцна' : 'Нүүрний байрлалаар англи бичвэртэй ар тал үүснэ'}</span>
                </span>
                {bilingual && <Check className="h-4 w-4 text-blue-700" />}
              </button>
              {dataKeys.map((f) => (
                <label key={f.key} className="block">
                  <span className="mb-1 flex items-center justify-between text-[12px] text-gray-600">
                    <span>{f.label}{f.req && <span className="text-red-500"> *</span>}</span>
                    {!f.req && <button type="button" onClick={(e) => { e.preventDefault(); toQrOnly(f.key) }} className="text-[11px] text-gray-400 hover:text-blue-700" title="Карт дээрээс хасаж зөвхөн QR, NFC-д үлдээнэ">→ QR-т шилжүүлэх</button>}
                  </span>
                  {f.key === 'address'
                    ? <textarea rows={2} className={input} placeholder={f.ph} value={data[f.key] || ''} onChange={(e) => setData((d) => ({ ...d, [f.key]: e.target.value }))} />
                    : <input className={input} type={f.type || 'text'} placeholder={f.ph} value={data[f.key] || ''} onChange={(e) => setData((d) => ({ ...d, [f.key]: e.target.value }))} />}
                </label>
              ))}
              {customs.length > 0 && (
                <div className="space-y-2 border-t border-gray-100 pt-3">
                  <p className="text-[12px] text-gray-500">Карт дээрх бичвэр</p>
                  {customs.map(({ el, w }) => (
                    <input key={el.id} className={input} value={el.text || ''} title={w === 'front' ? 'Нүүр тал' : 'Ар тал'}
                      onChange={(e) => setDesign((d) => d && ({ ...d, [w]: { ...d[w]!, els: d[w]!.els.map((x) => (x.id === el.id ? { ...x, text: e.target.value } : x)) } }))} />
                  ))}
                </div>
              )}
              {bilingual && (
                <div className="space-y-2 border-t border-gray-100 pt-3">
                  <p className="text-[12px] font-medium text-gray-700">Англи хувилбар (ар тал)</p>
                  {FIELDS.filter((f) => EN_KEYS.includes(f.key) && keys.has(f.key)).map((f) => (
                    <label key={f.key} className="block">
                      <span className="mb-1 block text-[12px] text-gray-600">{f.label} — англиар</span>
                      <input className={input} value={data.en?.[f.key] || ''} placeholder={f.key === 'name' ? 'B. Munkhbat' : f.key === 'title' ? 'Chief Executive Officer' : ''} onChange={(e) => setEn(f.key, e.target.value)} />
                    </label>
                  ))}
                  <p className="text-[11.5px] text-gray-500">Утас, имэйл, вэб, сошиал хоёр талд ижил. Нэр, байгууллагыг латинаар бичсэн — шалгаж засна уу.</p>
                </div>
              )}
              {qrOnlyFields.length > 0 && (
                <div className="space-y-2 border-t border-gray-100 pt-3">
                  <p className="text-[12px] font-medium text-gray-700">Зөвхөн QR, NFC-д (карт дээр гарахгүй)</p>
                  {qrOnlyFields.map((f) => (
                    <label key={f.key} className="block">
                      <span className="mb-1 flex items-center justify-between text-[12px] text-gray-600">
                        <span>{f.label}</span>
                        <button type="button" onClick={(e) => { e.preventDefault(); addField(f.key) }} className="text-[11px] text-gray-400 hover:text-blue-700">Карт дээр гаргах</button>
                      </span>
                      <input className={input} placeholder={f.ph} value={data[f.key] || ''} onChange={(e) => setData((d) => ({ ...d, [f.key]: e.target.value }))} />
                    </label>
                  ))}
                  {qrMode === 'link' || qrMode === 'loyalty'
                    ? <p className="rounded-lg bg-amber-50 p-2 text-[11.5px] leading-5 text-amber-800">Эдгээр мэдээлэл QR, NFC-д орохын тулд QR кодоо «Утсанд хадгалах» эсвэл «Дижитал нэрийн хуудас» болгоно уу (QR код таб).</p>
                    : <p className="text-[11.5px] text-gray-500">QR уншуулах, NFC-д хүргэхэд утсанд бүгд харагдана.</p>}
                </div>
              )}
              {(missing.length > 0 || missingSocial.length > 0) && (
                <div className="flex gap-1 rounded-lg bg-gray-100 p-0.5 text-[12px]">
                  {([['card', 'Карт дээр нэмэх'], ['qr', 'Зөвхөн QR, NFC-д']] as const).map(([v, t]) => (
                    <button key={v} type="button" onClick={() => setAddTo(v)} className={`flex-1 rounded-md py-1 ${addTo === v ? 'bg-white font-medium text-gray-900 shadow-sm' : 'text-gray-500'}`}>{t}</button>
                  ))}
                </div>
              )}
              {missing.length > 0 && (
                <div className="pt-1">
                  <p className="mb-1 text-[12px] text-gray-500">Мөр нэмэх</p>
                  <div className="flex flex-wrap gap-1.5">
                    {missing.map((f) => <button key={f.key} onClick={() => addChip(f.key)} className={`${chip} border-dashed border-gray-300 text-gray-600 hover:border-blue-500 hover:text-blue-700`}><Plus className="mr-0.5 inline h-3 w-3" />{f.label}</button>)}
                  </div>
                </div>
              )}
              {missingSocial.length > 0 && (
                <div className="pt-1">
                  <p className="mb-1 text-[12px] text-gray-500">Сошиал хаяг</p>
                  <div className="flex flex-wrap gap-1.5">
                    {missingSocial.map((f) => <button key={f.key} onClick={() => addChip(f.key)} className={`${chip} border-dashed border-gray-300 text-gray-600 hover:border-blue-500 hover:text-blue-700`}><Plus className="mr-0.5 inline h-3 w-3" />{f.label}</button>)}
                  </div>
                </div>
              )}
              <p className="pt-1 text-[11.5px] leading-5 text-gray-500">Карт дээрх текстийг дарж хэмжээ, өнгө, тэгшлэлийг өөрчилнө. Чирж байрлалыг нь зөөнө. Карт дээр багтахгүй мэдээллээ «Зөвхөн QR, NFC-д» нэмээрэй.</p>
            </div>
          )}
          {cur === 'logo' && (
            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-gray-300 p-3 hover:border-blue-500">
                {data.logo
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={data.logo} alt="" className="h-12 w-16 object-contain" />
                  : <ImagePlus className="h-6 w-6 text-blue-700" />}
                <span className="text-[13px] text-gray-700">{data.logo ? 'Лого солих' : 'Лого оруулах'}<span className="block text-[11.5px] text-gray-500">PNG (тунгалаг дэвсгэртэй), JPG, WEBP · 10MB хүртэл</span></span>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onLogo(e.target.files?.[0])} />
              </label>
              {data.logo && <button className="inline-flex items-center gap-1 text-[12.5px] text-red-600" onClick={() => { files.current.logo = undefined; setData((d) => ({ ...d, logo: undefined })) }}><Trash2 className="h-3.5 w-3.5" /> Лого хасах</button>}
              <p className="text-[11.5px] leading-5 text-gray-500">Бараан дэвсгэр дээр цайвар (цагаан) хувилбараа оруулбал тод харагдана. AI, PDF, SVG эх файлаа захиалгын тэмдэглэлд илгээж болно.</p>
            </div>
          )}
          {cur === 'qr' && (
            <div>
                  <p className="mt-4 flex items-center gap-1 text-[12.5px] text-gray-600"><QrCode className="h-3.5 w-3.5" /> QR код уншуулахад юу нээгдэх вэ?</p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {([['link', 'Холбоос', 'Вэб, Facebook…'], ['vcard', 'Утсанд хадгалах', 'Контакт шууд хадгална'], ['digital', 'Дижитал нэрийн хуудас', 'bizprint.mn/u/…'], ['loyalty', 'Урамшууллын карт', 'Тамга цуглуулах']] as [QrMode, string, string][]).map(([m, t, d]) => (
                      <button key={m} onClick={() => chooseQr(m)} className={`rounded-xl border p-2 text-left ${qrMode === m ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-gray-200 hover:border-gray-300'}`}>
                        <span className="block text-[12.5px] font-medium text-gray-900">{t}</span>
                        <span className="block text-[11px] text-gray-500">{d}</span>
                      </button>
                    ))}
                  </div>
                  {qrMode === 'link' && (
                    <input className={`${input} mt-2`} placeholder="https://facebook.com/… эсвэл вэб сайт" value={data.qr || ''} onChange={(e) => ensureQr(e.target.value)} />
                  )}
                  {qrMode === 'vcard' && <p className="mt-2 text-[12px] leading-5 text-gray-500">Таны нэр, утас, имэйл, хаяг, сошиал QR-т орно. Уншуулсан хүний утсанд «Контакт хадгалах» гарна.</p>}
                  {(qrMode === 'digital' || qrMode === 'loyalty') && !getToken() && (
                    <p className="mt-2 text-[12px] text-gray-600">Үүнийг ашиглахын тулд <Link className="text-blue-700 underline" href={`/login?next=${encodeURIComponent('/business-cards/design?t=' + code)}`}>нэвтэрнэ үү</Link>.</p>
                  )}
                  {qrMode === 'digital' && getToken() && (
                    <div className="mt-2 space-y-1.5 text-[12px]">
                      {digitalBusy && <p className="text-gray-500">Дижитал нэрийн хуудсыг бэлдэж байна…</p>}
                      {digital && <p className="break-all text-green-700">QR → <a className="underline" href={digital} target="_blank" rel="noopener">{digital}</a></p>}
                      {digital === null && !digitalBusy && <p className="text-gray-600">Дижитал нэрийн хуудас үүсгэж чадсангүй. <Link className="text-blue-700 underline" href="/dashboard/customer/digital-card" target="_blank">Самбараас</Link> үүсгэнэ үү.</p>}
                      {digital && (
                        <button type="button" disabled={digitalBusy} onClick={syncDigital} className="w-full rounded-xl border border-gray-300 py-1.5 text-gray-800 disabled:opacity-50">Нэрийн хуудасны мэдээллээр шинэчлэх</button>
                      )}
                      {digitalMsg && <p className="text-[11.5px] text-gray-500">{digitalMsg}</p>}
                      <p className="text-[11.5px] leading-5 text-gray-500">Нэр, утас, имэйл, сошиал хаягийг нэрийн хуудаснаас авна. Дэлгэрэнгүйг <Link className="underline" href="/dashboard/customer/digital-card" target="_blank">самбараас</Link> засна.</p>
                    </div>
                  )}
                  {qrMode === 'loyalty' && getToken() && (
                    <div className="mt-2 space-y-2 rounded-xl bg-gray-50 p-3 text-[12.5px]">
                      {programs && programs.length > 0 && (
                        <select className={input} value={programs.find((p) => qrExtra.endsWith(p.id))?.id || ''} onChange={(e) => { const p = programs.find((x) => x.id === e.target.value); if (p) pickProgram(p) }}>
                          <option value="">— Өмнөх хөтөлбөрөөс сонгох —</option>
                          {programs.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.required_stamps || 10} тамга)</option>)}
                        </select>
                      )}
                      {!qrExtra && (
                        <>
                          <input className={input} placeholder="Хөтөлбөрийн нэр (жнь: Кофе шоп карт)" value={newProg.name} onChange={(e) => setNewProg({ ...newProg, name: e.target.value })} />
                          <div className="flex gap-2">
                            <label className="flex items-center gap-1 text-gray-600">Тамга <input type="number" min={4} max={12} className={`${input} w-16`} value={newProg.stamps} onChange={(e) => setNewProg({ ...newProg, stamps: Math.max(4, Math.min(12, Number(e.target.value) || 10)) })} /></label>
                            <input className={input} placeholder="Шагнал (жнь: 10 дахь кофе үнэгүй)" value={newProg.reward} onChange={(e) => setNewProg({ ...newProg, reward: e.target.value })} />
                          </div>
                          <button className="w-full rounded-xl bg-blue-700 py-2 text-white disabled:opacity-50" disabled={!!busy} onClick={createProgram}>Шинэ хөтөлбөр үүсгэх</button>
                        </>
                      )}
                      {qrExtra && (
                        <>
                          <p className="break-all text-green-700">QR → {qrExtra}</p>
                          <button className="w-full rounded-xl border border-blue-600 py-2 font-medium text-blue-700" onClick={makeStampBack}>Ар талыг тамганы карт болгох ({newProg.stamps} дугуй)</button>
                          {(() => { const cur = programs?.find((p) => qrExtra.endsWith(`/loyalty/stamp/${p.id}`)); return cur?.staff_pin ? (
                            <p className="rounded-lg bg-amber-50 px-2.5 py-2 text-[12px] text-amber-900">🔐 Ажилтны ПИН: <b className="font-mono tracking-[0.3em]">{cur.staff_pin}</b> — тамга дарах, шагнал олгоход касс оруулна. Үйлчлүүлэгчдэд бүү хэлээрэй.</p>
                          ) : null })()}
                          <p className="text-[11.5px] text-gray-500">Үйлчлүүлэгч картынхаа QR-ийг касс дээр уншуулж утасны дугаараа оруулна, ажилтан ПИН-ээр баталж тамга дарна. Хөтөлбөр, ПИН-ээ «Миний самбар → Урамшуулал»-аас хянана.</p>
                        </>
                      )}
                    </div>
                  )}
                  {/* NFC: QR-тэй ижил агуулга */}
                  <div className="mt-4 rounded-xl border border-gray-200 p-3">
                    <label className="flex cursor-pointer items-start gap-2">
                      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-blue-700" checked={nfc} onChange={(e) => setNfc(e.target.checked)} />
                      <span>
                        <span className="block text-[13px] font-medium text-gray-900">NFC чип нэмэх</span>
                        <span className="block text-[11.5px] leading-5 text-gray-500">Утсаа нэрийн хуудсанд хүргэхэд QR-тэй ижил {qrMode === 'vcard' ? 'контакт' : 'холбоос'} шууд нээгдэнэ. Чипийг хэвлэлийн дараа бичиж хүлээлгэнэ. Үнийг манай ажилтан холбогдож тохирно.</span>
                      </span>
                    </label>
                    {view.qr && <NfcWrite payload={view.qr} className="mt-2" />}
                  </div>
            </div>
          )}
          {cur === 'graphics' && <DecoPanel design={design} setDesign={setDesign} sideKey={sideKey} show="deco" />}
          {cur === 'color' && (
            <div className="space-y-4">
              <DecoPanel design={design} setDesign={setDesign} sideKey={sideKey} show="palette" />
              <div className="grid grid-cols-2 gap-3">
                <label className="text-[12.5px] text-gray-600">Текстийн өнгө
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {['#111827', '#ffffff', '#1e3a8a', '#7c2d12'].map((c) => <button key={c} onClick={() => setDesign(restyle(design, { ink: c }))} className={`h-7 w-7 rounded-full border ${textColor === c ? 'ring-2 ring-blue-600 ring-offset-1' : 'border-gray-300'}`} style={{ background: c }} />)}
                    <input type="color" className="h-7 w-7 cursor-pointer rounded-full" value={textColor} onChange={(e) => setDesign(restyle(design, { ink: e.target.value }))} />
                  </div>
                </label>
                <label className="text-[12.5px] text-gray-600">Онцлох өнгө
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {['#0b5cff', '#dc2626', '#059669', '#d4af37'].map((c) => <button key={c} onClick={() => setDesign(restyle(design, { accent: c }))} className={`h-7 w-7 rounded-full border ${accent === c ? 'ring-2 ring-blue-600 ring-offset-1' : 'border-gray-300'}`} style={{ background: c }} />)}
                    <input type="color" className="h-7 w-7 cursor-pointer rounded-full" value={accent} onChange={(e) => setDesign(restyle(design, { accent: e.target.value }))} />
                  </div>
                </label>
              </div>
            </div>
          )}
          {cur === 'bg' && (
            <div className="space-y-4">
              <div>
                <p className="text-[12.5px] text-gray-600">Дэвсгэр өнгө ({sideKey === 'front' ? 'нүүр' : 'ар'} тал)</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {BG_COLORS.map((c) => <button key={c} onClick={() => setSide((x) => ({ ...x, bgColor: c }))} className={`h-8 w-8 rounded-full border ${side.bgColor === c ? 'ring-2 ring-blue-600 ring-offset-1' : 'border-gray-300'}`} style={{ background: c }} />)}
                  <input type="color" title="Өөр өнгө" className="h-8 w-8 cursor-pointer rounded-full" value={side.bgColor} onChange={(e) => setSide((x) => ({ ...x, bgColor: e.target.value }))} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['front', 'back'] as const).map((w) => (
                  <label key={w} className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 p-2.5 text-[12.5px] text-gray-700 hover:border-blue-500">
                    <Upload className="h-4 w-4 shrink-0" />{w === 'front' ? 'Нүүр дэвсгэр зураг' : 'Ар дэвсгэр зураг'}
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => onBg(w, e.target.files?.[0])} />
                  </label>
                ))}
              </div>
              {side.bg && <button className="text-[12.5px] text-red-600 underline" onClick={() => setSide((x) => ({ ...x, bg: null }))}>Дэвсгэр зургийг хасах</button>}
              <p className="text-[11.5px] leading-5 text-gray-500">Өөрийн зураг: 1150×720 px-ээс том, текстгүй. Ирмэгийн 3 мм тайрагдана. Хээ, дүрс нэмэх бол «Чимэглэл».</p>
            </div>
          )}
          {cur === 'layout' && (
            <div className="space-y-4">
              <div>
                <p className="text-[12.5px] text-gray-600">Байрлал</p>
                <div className="mt-1.5 grid gap-1.5">
                  {PRESETS.map((p) => <button key={p.id} onClick={() => { setDesign(applyPreset(design, p.id)); setSelected(null) }} className="rounded-xl border border-gray-200 px-3 py-2 text-left text-[13px] text-gray-700 hover:border-blue-500">{p.name}</button>)}
                </div>
              </div>
              <label className="block text-[12.5px] text-gray-600">Фонт
                <select className={`${input} mt-1`} value={font} onChange={(e) => setDesign(restyle(design, { font: e.target.value }))}>
                  {FONTS.map((f) => <option key={f.name} value={f.name} style={{ fontFamily: f.name }}>{f.name}</option>)}
                </select>
              </label>
              <Link href="/business-cards" className="block rounded-xl border border-gray-200 px-3 py-2.5 text-center text-[13px] font-medium text-blue-700 hover:border-blue-500">Өөр загвар сонгох</Link>
              <button className="inline-flex items-center gap-1 text-[12.5px] text-gray-500 underline" onClick={() => { try { localStorage.removeItem(DRAFT) } catch { /* */ } window.location.reload() }}><RotateCcw className="h-3.5 w-3.5" /> Эхнээс нь эхлэх</button>
            </div>
          )}
          {error && !review && <p className="mt-3 rounded-xl bg-red-50 p-3 text-[13px] text-red-700">{error}</p>}
        </aside>

        {/* ---------- Ажлын талбар ---------- */}
        <section className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          {selectedEl && mode !== 'full' && (selectedEl.kind === 'text' || selectedEl.kind === 'logo' || selectedEl.kind === 'qr' || selectedEl.kind === 'stamps' || (!!paper.spot && selectedEl.kind !== 'line')) && (
            <div className="absolute left-1/2 top-3 z-10 w-[min(560px,92%)] -translate-x-1/2 rounded-xl bg-white shadow-lg ring-1 ring-black/5">
              <ElementPanel el={selectedEl} spot={spotLabel || false} onChange={changeEl} onDelete={() => deleteEl(selectedEl.id)} />
            </div>
          )}
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-3 md:p-6 md:pt-24" onClick={(e) => { if (e.target === e.currentTarget) setSelected(null) }}>
            {sideKey === 'back' && !design.back ? (
              <div className="flex aspect-[96/61] flex-col items-center justify-center gap-3 rounded-md border border-dashed border-gray-300 bg-white text-[13px] text-gray-500" style={{ width: canvasW }}>
                Ар тал хоосон (зөвхөн нүүр хэвлэнэ)
                <button className="inline-flex items-center gap-1 rounded-full bg-blue-700 px-4 py-2 text-white" onClick={() => setDesign({ ...design, back: fromPreset('left', { tone: isDark(design.front.bgColor) ? 'dark' : 'light', bgColor: design.front.bgColor }).back })}><Plus className="h-4 w-4" /> Ар тал нэмэх</button>
              </div>
            ) : mode === 'full' && !side.bg ? (
              <div className="flex aspect-[96/61] items-center justify-center rounded-md border border-dashed border-gray-300 bg-white px-6 text-center text-[13px] text-gray-500" style={{ width: canvasW }}>
                {fullNames[sideKey] ? `${fullNames[sideKey]} — PDF файлыг манай эх бэлтгэлийн ажилтан шалгаж, асуудал байвал холбогдоно.` : 'Зүүн талаас файлаа оруулна уу.'}
              </div>
            ) : (
              <div style={{ width: canvasW, maxWidth: '100%' }} className="shrink-0">
                <CardCanvas side={side} data={view} selected={selected} onSelect={mode === 'full' ? undefined : setSelected} onChange={changeEl} movable={(e) => e.kind === 'text' || e.kind === 'logo' || e.kind === 'qr' || e.kind === 'stamps'} guides={guides} stamp />
                {guides && (
                  <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11.5px] text-gray-500">
                    <span><span className="mr-1 inline-block h-2 w-3 border border-red-500 align-middle" />Тайралт</span>
                    <span><span className="mr-1 inline-block h-2 w-3 border border-dashed border-sky-500 align-middle" />Аюулгүй бүс — текст, лого дотор нь</span>
                  </p>
                )}
              </div>
            )}
          </div>
          {/* Томруулалт */}
          <div className="absolute bottom-3 left-1/2 hidden -translate-x-1/2 items-center gap-1 md:flex rounded-full bg-white px-2 py-1 text-[12.5px] shadow ring-1 ring-black/5">
            <button className="rounded-full p-1.5 hover:bg-gray-100" onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.1).toFixed(1)))}><Minus className="h-3.5 w-3.5" /></button>
            <button className="w-12 text-center" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
            <button className="rounded-full p-1.5 hover:bg-gray-100" onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(1)))}><Plus className="h-3.5 w-3.5" /></button>
          </div>
        </section>

        {/* ---------- Нүүр / ар ---------- */}
        <div className="flex shrink-0 justify-center gap-3 border-t border-gray-200 bg-white p-2 md:w-[112px] md:flex-col md:justify-start md:border-l md:border-t-0 md:p-3">
          {(['front', 'back'] as const).map((w) => {
            const s = w === 'front' ? design.front : design.back
            return (
              <button key={w} onClick={() => { setSideKey(w); setSelected(null) }} className="w-[88px] text-center text-[11.5px] text-gray-600">
                <span className={`block overflow-hidden rounded-md ${sideKey === w ? 'ring-2 ring-blue-600 ring-offset-2' : 'ring-1 ring-gray-200'}`}>
                  {s ? <CardThumb eager side={s} data={view} className="!rounded-none !shadow-none" /> : <span style={{ aspectRatio: `${TRIM.w} / ${TRIM.h}` }} className="flex items-center justify-center bg-gray-50 text-gray-400"><Plus className="h-4 w-4" /></span>}
                </span>
                <span className={`mt-1 block ${sideKey === w ? 'font-semibold text-blue-700' : ''}`}>{w === 'front' ? 'Нүүр' : 'Ар'}</span>
              </button>
            )
          })}
          {sideKey === 'back' && design.back && mode !== 'full' && <button className="text-[11px] text-gray-500 underline" onClick={() => { setDesign({ ...design, back: null }); setSideKey('front') }}>Ар талыг хоосон үлдээх</button>}
        </div>
      </div>

      {/* ---------- Урьдчилан харах ---------- */}
      {preview && (
        <div className="fixed inset-0 z-[2300] flex items-center justify-center bg-black/60 p-4" onClick={() => setPreview(false)}>
          <div className="w-full max-w-3xl rounded-2xl bg-white p-5" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between"><b>Урьдчилан харах</b><button onClick={() => setPreview(false)} className="rounded-lg p-1.5 hover:bg-gray-100"><X className="h-4 w-4" /></button></div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[design.front, design.back].map((s, i) => s && <div key={i}><CardThumb eager stamp side={s} data={view} /><p className="mt-1 text-center text-[12px] text-gray-500">{i ? 'Ар' : 'Нүүр'}</p></div>)}
            </div>
          </div>
        </div>
      )}

      {/* ---------- Дараах: шалгах, цаас, захиалах ---------- */}
      {review && (
        <div className="fixed inset-0 z-[2300] flex justify-end bg-black/40" onClick={() => setReview(false)}>
          <div className="h-full w-full max-w-[460px] overflow-y-auto bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between"><b className="text-[16px]">Шалгаад захиалах</b><button onClick={() => setReview(false)} className="rounded-lg p-1.5 hover:bg-gray-100"><X className="h-4 w-4" /></button></div>
            <div className="grid grid-cols-2 gap-3">
              {[design.front, design.back].map((s, i) => s && <div key={i}><CardThumb eager stamp side={s} data={view} /><p className="mt-1 text-center text-[11.5px] text-gray-500">{i ? 'Ар' : 'Нүүр'}</p></div>)}
            </div>
            <div className="mt-4">
              {issues.length === 0 ? (
                <p className="flex items-center gap-2 text-[13px] text-green-700"><Check className="h-4 w-4" /> Асуудал илрээгүй.</p>
              ) : (
                <ul className="space-y-1.5">
                  {issues.map((i, n) => <li key={n} className={`flex gap-2 text-[13px] ${i.level === 'error' ? 'text-red-700' : 'text-amber-700'}`}><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{i.text}</li>)}
                </ul>
              )}
              <p className="mt-2 text-[12px] text-gray-500">Нэр, утас, имэйлийн үсгийн алдааг дахин нягтлаарай — хэвлэсний дараа засах боломжгүй.</p>
            </div>
            {isInvite ? (
            <>
              <h3 className="mt-5 text-[14px] font-semibold">Урилгын хэвлэл</h3>
              <p className="mt-0.5 text-[12px] text-gray-500">{sizeLabel(design.size)} · {design.back ? '2 тал' : '1 тал'} өнгөт · зузаан цаас</p>
              {invMsg && <p className="mt-2 rounded-xl bg-amber-50 p-2.5 text-[12.5px] text-amber-800">{invMsg}</p>}
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[250, 300, 350].map((g) => (
                  <button key={g} onClick={() => setInvGsm(g)} className={`rounded-xl border p-2.5 text-left ${invGsm === g ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-gray-200 hover:border-gray-300'}`}>
                    <span className="block text-[13.5px] font-medium text-gray-900">{g} гр</span>
                    <span className="block text-[11.5px] text-gray-500">{g === 250 ? 'Хөнгөн' : g === 300 ? 'Стандарт · санал болгох' : 'Хатуу, тансаг'}</span>
                  </button>
                ))}
                <label className="flex items-center gap-2 rounded-xl border border-gray-200 p-2.5 text-[12.5px] text-gray-700">
                  <input type="checkbox" checked={invLam} onChange={(e) => setInvLam(e.target.checked)} /> UV лак (гялгар)
                </label>
              </div>
              {invSlug ? (
                <div className="mt-4 rounded-xl border border-gray-200 p-3">
                  <label className="flex items-start gap-2 text-[13px] text-gray-800">
                    <input type="checkbox" className="mt-0.5" checked={personal} onChange={(e) => setPersonal(e.target.checked)} disabled={!invGuests.length} />
                    <span>
                      <b>Хувийн урилга</b> — «Цаасан» гэж тэмдэглэсэн {invGuests.length} зочин бүрт нэр, хувийн QR тус тусдаа хэвлэгдэнэ. Хэн ирэхээ хариулсныг самбартаа харна.
                      <span className="mt-1 block text-[11.5px] text-gray-500">Зочны мөр: «{guestLine(invGuests[0]?.name || 'Батбаяр')}». Өөрөөр бичих бол «Зочны нэр» талбарт {'{нэр}'} гэж оруулна (жнь: «{'{нэр}'} гэр бүлийнхэнд»).</span>
                      {!invGuests.length && <span className="mt-1 block text-[11.5px] text-amber-700">Самбарын «Зочид» хэсэгт зочдоо нэмээд «Цаасан» гэж тэмдэглэнэ үү.</span>}
                    </span>
                  </label>
                </div>
              ) : (
                <p className="mt-3 text-[12px] text-gray-500">QR-ийг цахим урилгатай холбох бол «Миний самбар → Урилга»-аас урилгаа үүсгээд «Цаасан урилга хэвлүүлэх» дарна уу. Эсвэл «QR код» хэсэгт өөрийн холбоосыг оруулна.</p>
              )}
              <h3 className="mt-4 text-[14px] font-semibold">Тоо ширхэг</h3>
              {usePersonal ? (
                <p className="mt-2 text-[13px] text-gray-700">{invGuests.length} зочин = {invGuests.length} урилга (зочин бүрт нэг)</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[30, 50, 100, 150, 200, 300].map((q) => {
                    const pr = priceLine(inviteLine(q, 'x'))
                    return (
                      <button key={q} onClick={() => setQty(q)} className={`rounded-xl border px-3 py-2 text-left ${pieces === q ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-gray-200 hover:border-gray-300'}`}>
                        <span className="block text-[13.5px] font-medium text-gray-900">{q}ш</span>
                        {pr && <span className="block text-[11.5px] text-gray-500">{fmt(pr.inc)}</span>}
                      </button>
                    )
                  })}
                  <label className="flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2">
                    <span className="text-[12px] text-gray-500">Бусад:</span>
                    <input type="number" min={10} step={10} value={qty} onChange={(e) => setQty(Number(e.target.value) || 0)} onBlur={() => setQty(pieces)} className="w-16 bg-transparent text-[13.5px] font-medium text-gray-900 outline-none" />
                  </label>
                </div>
              )}
              <p className="mt-1.5 text-[11.5px] text-gray-500">Цөөн тоогоор дижитал, олон тоогоор офсет хэвлэлээр — хамгийн хямд аргаар бодно.</p>
            </>
            ) : (
            <>
            <h3 className="mt-5 text-[14px] font-semibold">Материал</h3>
              <p className="mt-0.5 text-[12px] text-gray-500">Үнэ материалаас хамаарна · 90×55 мм · 2 тал өнгөт хэвлэл · ширхгийн үнэ</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {MATERIALS.map((p) => (
                  <button key={p.code} onClick={() => setPaperId(p.code)} className={`rounded-xl border p-2.5 text-left ${paperId === p.code ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-gray-200 hover:border-gray-300'}`}>
                    <span className="flex items-baseline justify-between gap-1">
                      <span className="text-[13.5px] font-medium text-gray-900">{p.name}</span>
                      <span className="whitespace-nowrap text-[12px] font-semibold text-blue-700">{fmt(fromPrice(p.code))}</span>
                    </span>
                    <span className="block text-[11.5px] text-gray-500">{p.note}{p.code === kd.code ? ' · санал болгох' : ''}</span>
                  </button>
                ))}
              </div>
              {paper.spot && (
                <p className="mt-2 rounded-xl bg-amber-50 p-3 text-[12.5px] leading-5 text-amber-800">
                  {paper.spot === 'foil' ? 'Фойл' : 'Товгор UV'}: нэр, лого зэрэг тодруулах хэсгийг сонгоод «{spotLabel}»-ийг тэмдэглээрэй.
                  {[design.front, design.back].some((x) => x?.els.some((e) => e.spot))
                    ? <b className="block">Сонгосон: {[design.front, design.back].flatMap((x) => x?.els.filter((e) => e.spot) || []).length} хэсэг</b>
                    : <b className="block">Одоогоор сонгоогүй — хэсгээ сонгоогүй бол дизайнер лого, нэрийг тодруулна.</b>}
                </p>
              )}
              <h3 className="mt-4 text-[14px] font-semibold">Тоо ширхэг</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QTYS.map((q) => {
                  const pr = priceLine(lineFor(paper.code, q, 'x', corners, numbering))
                  return (
                    <button key={q} onClick={() => setQty(q)} className={`rounded-xl border px-3 py-2 text-left ${pieces === q ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-gray-200 hover:border-gray-300'}`}>
                      <span className="block text-[13.5px] font-medium text-gray-900">{q.toLocaleString('en-US')}ш</span>
                      {pr && <span className="block text-[11.5px] text-gray-500">{fmt(pr.inc)}</span>}
                    </button>
                  )
                })}
                <label className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 ${QTYS.includes(pieces) ? 'border-gray-200' : 'border-blue-600 bg-blue-50 ring-1 ring-blue-600'}`}>
                  <span className="text-[12px] text-gray-500">Бусад:</span>
                  <input type="number" min={MIN_QTY} step={50} value={qty} onChange={(e) => setQty(Number(e.target.value) || 0)} onBlur={() => setQty(pieces)} className="w-20 bg-transparent text-[13.5px] font-medium text-gray-900 outline-none" />
                </label>
              </div>
              {qty > 0 && qty < MIN_QTY && <p className="mt-1 text-[12px] text-amber-700">Хамгийн бага захиалга {MIN_QTY} ширхэг.</p>}
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5">
                <label className="flex items-center gap-2 text-[12.5px] text-gray-700">
                  <input type="checkbox" checked={corners} onChange={(e) => setCorners(e.target.checked)} />
                  Булан бөөрөнхийлөх <span className="text-gray-500">+{fmt(getItem(ADDON_CORNER)?.inc || 0)}/ш</span>
                </label>
                <label className="flex items-center gap-2 text-[12.5px] text-gray-700">
                  <input type="checkbox" checked={numbering} onChange={(e) => setNumbering(e.target.checked)} />
                  Дугаарлалт (№ 0001…) <span className="text-gray-500">+{fmt(getItem(ADDON_NUMBER)?.inc || 0)}/ш</span>
                </label>
              </div>
            </>
            )}
              <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-gray-100 pt-4">
                <div>
                  <p className="text-[12.5px] text-gray-500">{isInvite ? `Урилга ${invGsm}гр${usePersonal ? ' · хувийн' : ''}` : paper.name} · {pieces.toLocaleString('en-US')} ширхэг{!isInvite && corners ? ' · бөөрөнхий булан' : ''}{!isInvite && numbering ? ' · дугаартай' : ''} · 1ш ≈ {fmt(perPiece)}</p>
                  <p className="text-[26px] font-semibold tracking-tight text-gray-900">{priced ? fmt(priced.inc) : '—'}</p>
                  <p className="text-[11.5px] text-gray-500">НӨАТ орсон · хүргэлтийг дараагийн алхамд сонгоно</p>
                </div>
                <div className="w-full max-w-sm space-y-2">
                  <label className="flex items-start gap-2 text-[12.5px] text-gray-700">
                    <input type="checkbox" className="mt-0.5" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                    Би нүүр, ар талыг шалгасан. Мэдээлэл зөв бөгөөд харагдаж буйгаар хэвлүүлэхийг зөвшөөрч байна.
                  </label>
                  <button
                    onClick={order}
                    disabled={!!busy || !agree || errors.length > 0 || !priced}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-blue-700 px-5 py-3 text-[15px] font-medium text-white transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy ? <><Loader2 className="h-4 w-4 animate-spin" /> {busy}</> : <><ShoppingCart className="h-4 w-4" /> Сагсанд нэмэх</>}
                  </button>
                  {errors.length > 0 && <p className="text-[12px] text-red-600">Дээрх улаан анхааруулгыг засна уу.</p>}
                </div>
              </div>
              {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-[13px] text-red-700">{error}</p>}
          </div>
        </div>
      )}
    </main>
  )
}

/** Дэвсгэр бараан эсэх (текстийн өнгийг автоматаар сонгох) */
async function averageDark(im: HTMLImageElement) {
  try {
    const c = document.createElement('canvas')
    c.width = 24; c.height = 16
    const x = c.getContext('2d')!
    x.drawImage(im, 0, 0, 24, 16)
    const d = x.getImageData(0, 0, 24, 16).data
    let sum = 0
    for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
    return sum / (d.length / 4) < 120
  } catch { return false }
}

export default function BizcardDesignPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-gray-500">Ачаалж байна…</div>}>
      <Editor />
    </Suspense>
  )
}
