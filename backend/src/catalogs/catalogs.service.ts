import { analyzePhoto } from './catalog-vision'
import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { randomBytes } from 'crypto'
import { DataSource } from 'typeorm'
import { NotificationService } from '../notifications/notification.service'

/**
 * КАТАЛОГ ҮҮСГЭГЧ.
 *   Үйлчлүүлэгч брэнд (лого, өнгө, танилцуулга) ба бүтээгдэхүүнийхээ жагсаалтыг оруулна →
 *   frontend нь каталогийг автоматаар байрлуулж хэвлэлд бэлэн PDF, вэб линк гаргана.
 *   Энд зөвхөн өгөгдлийг цэвэрлэж хадгална, нийтэлсэн каталогийг slug-аар нээлттэй өгнө.
 */
export const MAX_PRODUCTS = 5000
export const TEMPLATES = ['classic', 'modern', 'list', 'regions', 'book'] as const
/** Хамтын бүтээлийн төрөл: каталог, ойн ном, ураг удмын ном, хамтын ном/сэтгүүл */
export const BOOKS = ['catalog', 'anniversary', 'genealogy', 'anthology'] as const
export const BOOK_SIZES = ['a4', '220x290', 'b5', '170x240', '165x235', 'a5', '130x200', '115x170', 'sq210', 'sq240', 'sq300', 'a4l', '240x170', 'custom']
export const SIZES = ['A4', 'A5'] as const
export const COVERS = ['split', 'full', 'frame', 'bold', 'side'] as const

const str = (v: unknown, n: number) => (v == null ? '' : String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n))
const color = (v: unknown, d: string) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d)
/** Зөвхөн http(s) эсвэл манай /uploads/ зам */
const url = (v: unknown) => {
  const s = str(v, 600)
  // /book-samples/ — номын жишээ зураглал (frontend/public)
  return /^https?:\/\/[^\s"'<>]+$/i.test(s) || /^\/uploads\/[\w\-./%]+$/.test(s) || /^\/book-samples\/[\w\-.]+$/.test(s) ? s : ''
}
const num = (v: unknown) => {
  if (v === '' || v == null) return null
  const n = Number(String(v).replace(/[\s,₮]/g, ''))
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}

export function cleanBrand(b: any) {
  b = b && typeof b === 'object' ? b : {}
  return {
    name: str(b.name, 120),
    tagline: str(b.tagline, 200),
    about: str(b.about, 3000),
    logo: url(b.logo),
    cover: url(b.cover),
    primary: color(b.primary, '#d9531f'),
    secondary: color(b.secondary, '#1f2937'),
    phone: str(b.phone, 60),
    email: str(b.email, 120),
    website: str(b.website, 200),
    address: str(b.address, 300),
    facebook: str(b.facebook, 200),
  }
}

export const BADGES = ['new', 'hit', 'sale', 'limited']

export function cleanProducts(list: any) {
  if (!Array.isArray(list)) return []
  if (list.length > MAX_PRODUCTS) throw new BadRequestException(`Бүтээгдэхүүн ${MAX_PRODUCTS}-аас ихгүй`)
  return list
    .filter((p) => p && typeof p === 'object')
    .map((p, i) => ({
      id: str(p.id, 40) || `p${i + 1}`,
      sku: str(p.sku, 60),
      name: str(p.name, 160),
      price: num(p.price),
      old_price: num(p.old_price),
      unit: str(p.unit, 30),
      category: str(p.category, 80),
      description: str(p.description, 800),
      image: url(p.image),
      /** Нэмэлт зургууд (хувилбар, өөр өнцөг) — вэб каталогт цомог болно */
      images: (Array.isArray(p.images) ? p.images : []).map(url).filter(Boolean).slice(0, 8),
      /** Шошго: new — шинэ, hit — эрэлттэй, sale — хямдрал, limited — цөөн үлдсэн */
      badge: BADGES.includes(p.badge) ? p.badge : '',
      /** Бараа эсвэл үйлчилгээ */
      kind: ['service', 'article', 'person', 'album'].includes(p.kind) ? p.kind : 'product',
      /** Номын бичвэр (нийтлэл, намтар, дурсамж) */
      body: str(p.body, 30000),
      /** Зураг бүрийн тайлбар: [image, ...images]-тэй ижил дараалал */
      captions: (Array.isArray(p.captions) ? p.captions : []).slice(0, 9).map((c: any) => str(c, 240)),
      /** Зургийн мета: px, EXIF огноо/GPS, хуучин зураг, давхар илрүүлэх hash */
      photo_meta: (Array.isArray(p.photo_meta) ? p.photo_meta : []).slice(0, 9).map(cleanPhotoMeta),
      /** Салбар/бүлгийн код (settings.groups) — дэлгэрэнгүй маягтын горимд */
      group: str(p.group, 10),
      /** Стандарт маягтын нэмэлт мэдээлэл (материал, хэмжээ, бөөний үнэ …) */
      attrs: cleanAttrs(p.attrs),
    }))
    .filter((p) => p.name)
}

const finite = (v: any, lo: number, hi: number) => (Number.isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi ? Number(v) : undefined)
function cleanPhotoMeta(m: any) {
  m = m && typeof m === 'object' ? m : {}
  const o: Record<string, unknown> = { w: Math.max(0, Math.min(40000, Math.round(Number(m.w) || 0))), h: Math.max(0, Math.min(40000, Math.round(Number(m.h) || 0))) }
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(m.date || ''))) o.date = m.date
  const lat = finite(m.lat, -90, 90), lng = finite(m.lng, -180, 180)
  if (lat != null && lng != null) { o.lat = lat; o.lng = lng }
  if (m.old === true) o.old = true
  if (/^[0-9a-f]{16}$/.test(String(m.hash || ''))) o.hash = m.hash
  if (m.ai && typeof m.ai === 'object') o.ai = { kind: str(m.ai.kind, 20), people: Math.max(0, Math.min(200, Math.round(Number(m.ai.people) || 0))), era: str(m.ai.era, 8), text: str(m.ai.text, 300) }
  if (Array.isArray(m.people)) o.people = m.people.map((x: any) => str(x, 120)).filter(Boolean).slice(0, 20)
  return o
}

/** Стандарт маягтын нэмэлт талбарууд (frontend lib/catalog/types.ts ATTR_FIELDS-тэй ижил) */
export const ATTR_KEYS = ['material', 'size', 'color', 'packaging', 'ingredients', 'shelf_life', 'allergens', 'wholesale', 'moq', 'capacity', 'lead_time', 'certs', 'maker', 'region', 'phone', 'sector',
  // үйлчилгээ
  'includes', 'duration', 'price_model', 'service_area', 'schedule', 'experience', 'booking', 'payment',
  // ном: зохиогч, он, анги/төгсөлт, албан тушаал; хүн: төрсөн/нас барсан, газар, эцэг, эх, гэр бүл, мэргэжил, үе
  'author', 'year', 'class_of', 'position', 'born', 'died', 'birthplace', 'father', 'mother', 'spouse', 'occupation', 'gen'] as const
export function cleanAttrs(a: any) {
  const out: Record<string, string> = {}
  if (!a || typeof a !== 'object') return out
  for (const k of ATTR_KEYS) { const v = str(a[k], 300); if (v) out[k] = v }
  return out
}
function cleanGroups(v: any) {
  if (!Array.isArray(v)) return []
  const seen = new Set<string>()
  return v.slice(0, 60).map((g) => ({ code: str(g?.code, 10).replace(/[^\w-]/g, ''), name: str(g?.name, 120), about: str(g?.about, 1200), zone: str(g?.zone, 80), ...(['article', 'person', 'album'].includes(g?.kind) ? { kind: g.kind } : {}) }))
    .filter((g) => g.code && g.name && !seen.has(g.code) && seen.add(g.code))
}

const HINTS = ['plan', 'cover', 'front', 'contents', 'about', 'intro', 'product', 'featured', 'index', 'back', 'other']
function cleanOrgPages(v: any) {
  return (Array.isArray(v) ? v : []).slice(0, 40).map((x: any) => ({ url: url(x?.url), w: Math.max(0, Math.min(2000, Number(x?.w) || 0)), h: Math.max(0, Math.min(2000, Number(x?.h) || 0)), hint: HINTS.includes(x?.hint) ? x.hint : '', why: str(x?.why, 200), ...(x?.auto ? { auto: autoOf(x.auto) } : {}) })).filter((x: any) => x.url)
}
const TPL_ROLES = ['card', 'image', 'name', 'code', 'maker', 'specs', 'desc', 'price', 'phone', 'qr', 'region', 'page',
  'r_kicker', 'r_title', 'r_office', 'r_count', 'r_img1', 'r_img2', 'r_feat', 'r_makers', 'r_about', 'r_head']
const frac = (v: any) => Math.max(0, Math.min(1, Math.round((Number(v) || 0) * 10000) / 10000))
const rect = (r: any) => ({ x: frac(r?.x), y: frac(r?.y), w: frac(r?.w), h: frac(r?.h) })
/** Батлагдсан загварын жишээ нүүр дээрх талбарууд (хувиар) */
export function cleanTpl(t: any, pages: number) {
  t = t && typeof t === 'object' ? t : {}
  const page = Number.isInteger(t.page) && t.page >= 0 && t.page < pages ? t.page : -1
  return {
    page, whiteout: t.whiteout !== false,
    cards: (Array.isArray(t.cards) ? t.cards : []).slice(0, 12).map(rect).filter((r: any) => r.w > 0.01 && r.h > 0.01),
    fields: (Array.isArray(t.fields) ? t.fields : []).slice(0, 60).filter((f: any) => TPL_ROLES.includes(f?.role) && f.role !== 'card')
      .map((f: any) => ({ role: f.role, ...rect(f) })).filter((r: any) => r.w > 0.005 && r.h > 0.005),
  }
}
/** PDF-ээс автоматаар таньсан талбарууд (хуудас бүрт) */
function autoOf(a: any) { const { page: _p, ...rest } = cleanTpl({ ...a, page: -1 }, 0); void _p; return rest }
export function cleanOrg(o: any) {
  o = o && typeof o === 'object' ? o : {}
  const pages = cleanOrgPages(o.pages)
  const idx = (v: any) => (Number.isInteger(v) && v >= 0 && v < pages.length ? v : -1)
  const list = (v: any) => [...new Set((Array.isArray(v) ? v : []).filter((x: any) => Number.isInteger(x) && x >= 0 && x < pages.length))].slice(0, 20)
  return {
    pdf: url(o.pdf), name: str(o.name, 160), pages,
    cover: idx(o.cover), back: idx(o.back), front: list(o.front), end: list(o.end), master_odd: idx(o.master_odd), master_even: idx(o.master_even),
    standard_pdf: url(o.standard_pdf), standard_name: str(o.standard_name, 160), standard_pages: cleanOrgPages(o.standard_pages),
    product_tpl: cleanTpl(o.product_tpl, pages.length), intro_tpl: cleanTpl(o.intro_tpl, pages.length),
  }
}

export function cleanSettings(s: any) {
  s = s && typeof s === 'object' ? s : {}
  return {
    template: (TEMPLATES as readonly string[]).includes(s.template) ? s.template : 'classic',
    cover: (COVERS as readonly string[]).includes(s.cover) ? s.cover : 'split',
    size: (SIZES as readonly string[]).includes(s.size) ? s.size : 'A4',
    show_prices: s.show_prices !== false,
    currency: str(s.currency, 6) || '₮',
    footer: str(s.footer, 160),
    /** Нийтийн каталог дээр сагс, захиалга/үнийн санал авах */
    ordering: s.ordering !== false,
    /** Google Sheet-ийн холбоос — бүтээгдэхүүнийг тэндээс шинэчилнэ */
    sheet_url: sheetUrl(s.sheet_url) ? str(s.sheet_url, 600) : '',
    /** Олон газраас бүрдэх горим */
    multi: s.multi === true,
    /** Загвар баталсан эсэх — баталсны дараа оролцогчдод холбоос өгнө, загвар түгжигдэнэ */
    design_approved: s.design_approved === true,
    /** Оролцогч илгээхдээ бараа бүрт зураг заавал байх эсэх */
    require_images: s.require_images !== false,
    /** Зургийн стандарт харьцаа ба багтаах арга */
    image_ratio: ['auto', '1:1', '3:4', '4:3'].includes(s.image_ratio) ? s.image_ratio : 'auto',
    image_fit: s.image_fit === 'cover' ? 'cover' : 'contain',
    font: ['montserrat', 'lora', 'oswald', 'comfortaa', 'rubik'].includes(s.font) ? s.font : 'montserrat',
    openers: s.openers === true,
    /** Стандарт дэлгэрэнгүй маягт (материал, хэмжээ, бөөний үнэ, гэрчилгээ…) */
    detailed: s.detailed === true,
    /** Салбарууд — бараа салбараар бүлэглэгдэж 01-001 гэх мэт код автоматаар авна */
    groups: cleanGroups(s.groups),
    /** Удиртгалын нэмэлт хуудсууд (мэндчилгээ, хөтөлбөр, захиалах заавар…) */
    pages: (Array.isArray(s.pages) ? s.pages : []).slice(0, 12)
      .map((x: any) => ({ title: str(x?.title, 120), body: str(x?.body, 5000), image: url(x?.image), caption: str(x?.caption, 200) }))
      .filter((x: any) => x.title || x.body),
    /** product — бараа бүр бүлгээ сонгоно (салбар); region — оролцогчийн аймаг/дүүрэг нь бүлэг болно */
    group_by: s.group_by === 'region' ? 'region' : 'product',
    /** Бүлэг бүрт каталогт орох барааны дээд тоо (0 — хязгааргүй) */
    quota: Math.max(0, Math.min(100, Math.floor(Number(s.quota) || 0))),
    /** Бүсчилсэн загвар: нэг нүүрэнд хэдэн бараа (4 — том, онцлохтой; 6; 9 — нягт) */
    per_page: [4, 6, 9].includes(Number(s.per_page)) ? Number(s.per_page) : 4,
    /** Зургийн стандарт: хамгийн бага px (урт тал), бараа бүрт хамгийн бага зургийн тоо */
    min_px: Math.max(0, Math.min(6000, Math.floor(Number(s.min_px ?? 1000) || 0))),
    min_images: Math.max(1, Math.min(8, Math.floor(Number(s.min_images ?? 2) || 1))),
    /** Тайлбарын урт (тэмдэгт) */
    desc_min: Math.max(0, Math.min(800, Math.floor(Number(s.desc_min ?? 150) || 0))),
    desc_max: Math.max(50, Math.min(800, Math.floor(Number(s.desc_max ?? 300) || 300))),
    /** Байгууллагын батлагдсан загвар, стандарт (PDF хуудсууд зураг хэлбэрээр) */
    org: cleanOrg(s.org),
    /** Хамтын бүтээлийн төрөл ба бичвэрийн стандарт (үгээр), зургийн тайлбар заавал эсэх */
    book: (BOOKS as readonly string[]).includes(s.book) ? s.book : 'catalog',
    words_min: Math.max(0, Math.min(5000, Math.floor(Number(s.words_min ?? 80) || 0))),
    words_max: Math.max(50, Math.min(5000, Math.floor(Number(s.words_max ?? 1500) || 1500))),
    caption_required: s.caption_required !== false,
    /** Номын дизайны хэв маяг: сонгодог, орчин үеийн, дурсгалт (хуучны цаас) */
    book_style: ['classic', 'modern', 'heritage'].includes(s.book_style) ? s.book_style : 'classic',
    /** Зургийг AI-аар таних (төрөл, он, бичиг унших, тайлбарын санал) — зардалтай тул эзэн асаана */
    ai_photos: s.ai_photos === true,
    /** Номын хэмжээ (frontend BOOK_SIZES); custom бол book_w × book_h мм */
    book_size: BOOK_SIZES.includes(s.book_size) ? s.book_size : 'a4',
    book_w: Math.max(90, Math.min(420, Math.round(Number(s.book_w) || 170))),
    book_h: Math.max(90, Math.min(420, Math.round(Number(s.book_h) || 240))),
    /** Хэсгийн (оролцогчийн) танилцуулга — ангиллын гарчгийн доор гарна */
    sections: cleanSections(s.sections),
  }
}

export function cleanProfile(p: any) {
  p = p && typeof p === 'object' ? p : {}
  return {
    name: str(p.name, 160), about: str(p.about, 800), phone: str(p.phone, 60), address: str(p.address, 300), logo: url(p.logo),
    /** Аймаг-сум / дүүрэг */
    region: str(p.region, 120),
    email: str(p.email, 120), social: str(p.social, 200),
    /** Мэдээлэл үнэн зөв гэдгийг баталгаажуулсан хүн, огноо */
    confirmed_by: str(p.confirmed_by, 120), confirmed_at: str(p.confirmed_at, 40),
  }
}
function cleanSections(v: any) {
  if (!Array.isArray(v)) return []
  return v.slice(0, 300).map((x) => ({ title: str(x?.title, 160), ...cleanProfile(x), code: str(x?.code, 10), zone: str(x?.zone, 80), makers: cleanMakers(x?.makers) })).filter((x) => x.title)
}
function cleanMakers(v: any) {
  return (Array.isArray(v) ? v : []).slice(0, 2000).map((m) => ({ name: str(m?.name, 160), region: str(m?.region, 120), phone: str(m?.phone, 60) })).filter((m) => m.name)
}

/**
 * Батлагдсан оролцогчдын өгөгдлийг каталогт нэгтгэнэ (эзний өөрийн бараа хэвээр, k: угтвартай нь солигдоно).
 *   groups хоосон бол — оролцогч бүр нэг хэсэг (ангилал = оролцогчийн нэр).
 *   groups байвал — бараа салбараараа бүлэглэгдэж, салбар бүрт 01-001, 01-002… код дараалан авна;
 *   үйлдвэрлэгчийн нэр, аймаг/дүүрэг, утас барааны мэдээлэлд орно; салбарын хэсэгт үйлдвэрлэгчдийн жагсаалт.
 */
type Group = { code: string; name: string; about?: string; zone?: string }
type MergeOpts = { groups?: Group[]; group_by?: string; quota?: number }

/** Оролцогчийн аймаг/дүүрэг → бүлгийн код: сонгосон нэр яг таарвал, эс бөгөөс оролцогчийн нэрэнд агуулагдсан хамгийн урт нэр */
export function contribGroup(c: { name: string; data: any }, groups: Group[]): string {
  const codes: string[] = Array.isArray(c.data?.codes) ? c.data.codes : []
  const pre = codes[0]?.slice(0, 2)
  if (pre && groups.some((g) => g.code === pre)) return pre
  const reg = str(c.data?.profile?.region, 120).toLowerCase()
  const hit = groups.find((g) => g.name.toLowerCase() === reg)
  if (hit) return hit.code
  // «дүүргийн», «аймгийн» → «дүүрэг», «аймаг» (Сүхбаатар дүүрэг ≠ Сүхбаатар аймаг)
  const norm = (x: string) => x.toLowerCase().replace(/дүүрг\S*/g, 'дүүрэг').replace(/аймг\S*/g, 'аймаг')
  const nm = norm(String(c.name || ''))
  return [...groups].sort((a, b) => b.name.length - a.name.length).find((g) => nm.includes(norm(g.name)))?.code || ''
}

/** Квоттой үед эзний сонгосон (picks) барааг эхэнд, үгүй бол дарааллаар нь */
function picked(list: any[], picks: unknown, quota: number) {
  const ids = Array.isArray(picks) ? picks.map(String) : []
  if (!quota) return list
  if (ids.length) return ids.map((id) => list.find((p) => String(p.id) === id)).filter(Boolean).slice(0, quota)
  return list.slice(0, quota)
}

/**
 * Батлагдсан оролцогчдын өгөгдлийг каталогт нэгтгэнэ (эзний өөрийн бараа хэвээр, k: угтвартай нь солигдоно).
 *   groups хоосон бол — оролцогч бүр нэг хэсэг (ангилал = оролцогчийн нэр).
 *   group_by=product — бараа салбараа сонгоно; group_by=region — оролцогчийн аймаг/дүүрэг нь бүлэг.
 *   Бүлэг бүрт 01-001, 01-002… код дараалан; quota байвал бүлэгт дээд тал нь quota бараа.
 */
export function mergeContributors(products: any[], approved: Array<{ id: string; name: string; data: any }>, opts: MergeOpts | Group[] = {}) {
  const o: MergeOpts = Array.isArray(opts) ? { groups: opts } : opts
  const groups = o.groups || []
  const byRegion = o.group_by === 'region' && groups.length > 0
  const quota = o.quota || 0
  const own = (Array.isArray(products) ? products : []).filter((p) => !String(p?.id || '').startsWith('k:'))
  const fromContrib = approved.flatMap((c) => {
    const prof = cleanProfile(c.data?.profile)
    const title = prof.name || c.name
    const list = Array.isArray(c.data?.products) ? c.data.products : []
    if (byRegion) {
      const code = contribGroup(c, groups)
      const gname = groups.find((g) => g.code === code)?.name || prof.region
      return picked(list, c.data?.picks, quota).map((p: any) => ({
        ...p, id: `k:${c.id.slice(0, 8)}:${p.id}`, group: code, category: title,
        attrs: { ...(p.attrs || {}), maker: p.attrs?.maker || title, region: [gname, p.attrs?.region].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(', '), phone: p.attrs?.phone || prof.phone },
      }))
    }
    return list.map((p: any) => ({
      ...p, id: `k:${c.id.slice(0, 8)}:${p.id}`, category: title,
      ...(groups.length ? { attrs: { ...(p.attrs || {}), maker: title, region: prof.region || p.attrs?.region || '', phone: p.attrs?.phone || prof.phone } } : {}),
    }))
  })
  if (!groups.length) {
    const sections = approved.map((c) => ({ ...cleanProfile(c.data?.profile), title: str(c.data?.profile?.name, 160) || c.name }))
    return { products: [...own, ...fromContrib], sections }
  }
  const all = [...own, ...fromContrib]
  const out: any[] = []
  const sections: any[] = []
  for (const g of groups) {
    let list = all.filter((p) => (p.group || '') === g.code)
    // Урьдчилан олгосон код (03-001) хэвээр, бусад нь дараагийн чөлөөт дугаар
    const own = (p: any) => typeof p.sku === 'string' && p.sku.startsWith(`${g.code}-`) && CODE_RE.test(p.sku)
    list = [...list.filter(own).sort((a, b) => a.sku.localeCompare(b.sku)), ...list.filter((p) => !own(p))]
    if (quota) list = list.slice(0, quota)
    if (!list.length) continue
    const used = new Set(list.filter(own).map((p) => p.sku))
    let next = 1
    const nextCode = () => { let c2; do { c2 = `${g.code}-${String(next++).padStart(3, '0')}` } while (used.has(c2)); used.add(c2); return c2 }
    list.forEach((p) => out.push({ ...p, category: g.name, sku: own(p) ? p.sku : nextCode() }))
    const makers = new Map<string, { name: string; region: string; phone: string }>()
    for (const p of list) { const n = p.attrs?.maker; if (n && !makers.has(n)) makers.set(n, { name: n, region: p.attrs?.region || '', phone: p.attrs?.phone || '' }) }
    // аймаг/дүүргийн горимд ХХҮГ-ын мэдээлэл (оролцогчийн профайл) хэсгийн танилцуулга болно
    const office = byRegion ? approved.find((c) => contribGroup(c, groups) === g.code) : undefined
    const op = office ? cleanProfile(office.data?.profile) : null
    sections.push({
      title: g.name, code: g.code, zone: g.zone || '', name: op?.name || '', about: op?.about || g.about || '', phone: op?.phone || '', address: op?.address || '', logo: op?.logo || '',
      region: '', email: op?.email || '', social: op?.social || '', confirmed_by: '', confirmed_at: '', makers: [...makers.values()],
    })
  }
  const codes = new Set(groups.map((g) => g.code))
  const rest = all.filter((p) => !codes.has(p.group || ''))
  rest.forEach((p) => out.push({ ...p, sku: p.sku || '', category: p.attrs?.maker ? 'Бусад' : p.category || 'Бусад' }))
  return { products: out, sections }
}

/** Бүтээгдэхүүний код: аймаг/дүүргийн код + дугаар (03-001) */
export const CODE_RE = /^\d{2}-\d{3}$/
/** «03-001..03-012», «03-001, 03-005», «03-001 - 03-004» → кодын жагсаалт */
export function parseCodes(v: unknown): string[] {
  const s = String(v ?? '').replace(/(\d{2}-\d{3})\s*(?:\.\.|–|—|-)\s*((?:\d{2}-)?\d{3})(?!\d)/g, '$1..$2')
  const out: string[] = []
  for (const part of s.split(/[,;\s]+/).filter(Boolean)) {
    const r = /^(\d{2})-(\d{3})\.\.(?:\d{2}-)?(\d{3})$/.exec(part)
    if (r) { const a = Number(r[2]), b = Number(r[3]); for (let i = a; i <= Math.min(b, a + 299); i++) out.push(`${r[1]}-${String(i).padStart(3, '0')}`); continue }
    if (CODE_RE.test(part)) out.push(part)
  }
  return [...new Set(out)]
}

type StdSettings = { book?: string; words_min?: number; words_max?: number; caption_required?: boolean; min_px?: number; detailed?: boolean; group_by?: string; groups?: { code: string }[]; min_images?: number; desc_min?: number; desc_max?: number; require_images?: boolean }
/** Стандарт мэдээллийн шалгалт: бараа бүрт дутуу зүйлсийн жагсаалт (хоосон бол бүрэн) */
export function productIssues(p: any, set: StdSettings, profile: { phone?: string } = {}): string[] {
  const out: string[] = []
  const a = p?.attrs || {}
  if (p?.kind === 'article' || p?.kind === 'person' || p?.kind === 'album') return entryIssues(p, set)
  if (!str(p?.name, 160) || str(p?.name, 160).length < 2) out.push('нэр')
  const imgs = (p?.image ? 1 : 0) + (Array.isArray(p?.images) ? p.images.length : 0)
  if (set.require_images !== false && imgs < (set.detailed ? set.min_images || 1 : 1)) out.push(set.detailed && (set.min_images || 1) > 1 ? `зураг (${imgs}/${set.min_images})` : 'зураг')
  if (!set.detailed) return out
  const d = str(p?.description, 800).length
  if (d < (set.desc_min || 0)) out.push(`тайлбар (${d}/${set.desc_min} тэмдэгт)`)
  else if (set.desc_max && d > set.desc_max) out.push(`тайлбар хэт урт (${d}/${set.desc_max})`)
  if (p?.kind === 'service') {
    // Үйлчилгээ: үнэ эсвэл «тохиролцоно», багтах зүйл, хугацаа, үйлчлэх бүс
    if (p?.price == null && !/тохиролц/i.test(a.price_model || '')) out.push('үнэ (эсвэл «тохиролцоно»)')
    if (!a.includes) out.push('багтах зүйл')
    if (!a.duration) out.push('гүйцэтгэх хугацаа')
    if (!a.service_area) out.push('үйлчлэх бүс')
  } else {
    if (p?.price == null) out.push('үнэ')
    if (!a.material) out.push('материал')
    if (!a.size) out.push('хэмжээ')
  }
  if (set.group_by === 'region') { if (!a.maker) out.push('үйлдвэрлэгч'); if (!a.sector) out.push('салбар') }
  if (!a.phone && !profile.phone) out.push('утас')
  return out
}

export const wordCount = (s: string) => (String(s || '').match(/[\p{L}\p{N}]+/gu) || []).length
/** Номын нэг хэсгийн (нийтлэл, хүний намтар) стандарт шалгалт */
export function entryIssues(p: any, set: StdSettings): string[] {
  const out: string[] = []
  const a = p?.attrs || {}
  if (str(p?.name, 160).length < 2) out.push(p.kind === 'person' ? 'овог нэр' : 'гарчиг')
  const w = wordCount(p?.body)
  const min = set.words_min ?? 80, max = set.words_max ?? 1500
  if (p.kind === 'person') {
    if (!a.born) out.push('төрсөн он')
    if (set.book === 'genealogy' && !a.father && !a.mother && !a.spouse && !a.gen) out.push('гэр бүлийн холбоо (эцэг, эх эсвэл үе)')
    if (w < Math.min(min, 40)) out.push(`намтар (${w}/${Math.min(min, 40)} үг)`)
  } else if (p.kind === 'album') {
    // Фото цомог: бичвэр заавал биш, дор хаяж 2 зураг
  } else {
    if (!a.author) out.push('зохиогч')
    if (w < min) out.push(`бичвэр (${w}/${min} үг)`)
  }
  if (w > max) out.push(`бичвэр хэт урт (${w}/${max} үг)`)
  const imgs = [p?.image, ...(Array.isArray(p?.images) ? p.images : [])].filter(Boolean)
  const need = set.require_images === false ? 0 : p.kind === 'album' ? 2 : Math.max(1, Math.min(set.min_images ?? 1, 4))
  if (imgs.length < need) out.push(`зураг (${imgs.length}/${need})`)
  if (set.caption_required !== false) {
    const caps = Array.isArray(p?.captions) ? p.captions : []
    const miss = imgs.filter((_, i) => !str(caps[i], 240)).length
    if (miss) out.push(`зургийн тайлбар (${miss} зураг)`)
  }
  return out
}

/** Загвар өөрчлөлтийн үнэ (₮, НӨАТ-гүй) — жилийн дугаар бүрт сонголтоор */
export const DESIGN_CHANGES: Record<string, { label: string; price: number }> = {
  cover: { label: 'Нүүр, ар нүүр шинэчлэх', price: 1_000_000 },
  refresh: { label: 'Өнгө, фонт, мастер дэвсгэр, хавчуурга шинэчлэх', price: 1_800_000 },
  full: { label: 'Үндсэн загварыг бүрэн шинэчлэх', price: 3_500_000 },
}

/** Гарчиг дахь он(ууд)-ыг шинэ оноор солино, байхгүй бол ард нь нэмнэ */
export function nextTitle(title: string, year: number) {
  const t = String(title || '').trim()
  // сүүлийн онг шинэ оноор: «2024–2026» → «2024–2027», «Каталог 2026» → «Каталог 2027»
  const m = [...t.matchAll(/(?<!\d)(19|20)\d{2}(?!\d)/g)].pop()
  if (m && m.index != null) return t.slice(0, m.index) + year + t.slice(m.index + 4)
  return `${t} ${year}`.trim()
}

export const CONTRIB_MAX_PRODUCTS = 1000

/** Зөвхөн Google Sheets-ийн холбоос → CSV татах хаяг (бусад хост руу сервер хүсэлт явуулахгүй) */
export function sheetUrl(v: unknown): string | null {
  const s = str(v, 600)
  const m = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/(e\/)?([\w-]{20,})/.exec(s)
  if (!m) return null
  const gid = /[#&?]gid=(\d+)/.exec(s)?.[1]
  if (m[1]) return `https://docs.google.com/spreadsheets/d/e/${m[2]}/pub?output=csv${gid ? `&gid=${gid}` : ''}`
  return `https://docs.google.com/spreadsheets/d/${m[2]}/export?format=csv${gid ? `&gid=${gid}` : ''}`
}

const INQ_STATUS = ['new', 'contacted', 'done', 'cancelled']
export const EVENT_KINDS = ['view', 'product', 'add', 'share', 'pdf', 'call']

/** Латин slug — кирилл үсгийг галиглана */
const TR: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'u', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' }
export function slugify(s: string) {
  return String(s || '').toLowerCase().split('').map((c) => TR[c] ?? c).join('')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'katalog'
}

@Injectable()
export class CatalogsService {
  constructor(private readonly ds: DataSource, private readonly notify: NotificationService) {}

  /** TypeORM (postgres) UPDATE/DELETE … RETURNING-д [rows, count] буцаадаг — үргэлж мөрүүдийг буцаана */
  private async q(sql: string, params?: unknown[]): Promise<any[]> {
    const r = await this.ds.query(sql, params)
    return Array.isArray(r) && r.length === 2 && Array.isArray(r[0]) && typeof r[1] === 'number' ? r[0] : r
  }

  private row(r: any) {
    if (!r) return null
    return { ...r, products_count: Array.isArray(r.products) ? r.products.length : 0 }
  }

  private async own(userId: string, id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new NotFoundException('Каталог олдсонгүй')
    const r = (await this.q(`SELECT * FROM catalogs WHERE id = $1`, [id]))[0]
    if (!r) throw new NotFoundException('Каталог олдсонгүй')
    if (r.user_id !== String(userId)) throw new ForbiddenException()
    return r
  }

  private async freeSlug(base: string, exceptId?: string) {
    const b = slugify(base)
    for (let i = 0; i < 50; i++) {
      const s = i === 0 ? b : `${b}-${i + 1}`
      const hit = await this.q(`SELECT id FROM catalogs WHERE slug = $1 AND ($2::uuid IS NULL OR id <> $2::uuid)`, [s, exceptId ?? null])
      if (!hit.length) return s
    }
    return `${b}-${Date.now().toString(36)}`
  }

  async mine(userId: string) {
    const rows = await this.q(
      `SELECT id, slug, title, brand, settings, status, views, jsonb_array_length(products) AS products_count, updated_at,
              series_id, edition_year, finalized_at, final_pdf
         FROM catalogs WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 100`, [String(userId)])
    return rows
  }

  async create(userId: string, dto: any) {
    const n = (await this.q(`SELECT count(*)::int AS n FROM catalogs WHERE user_id = $1`, [String(userId)]))[0].n
    if (n >= 50) throw new BadRequestException('Нэг хэрэглэгч 50 хүртэл каталог үүсгэнэ')
    const brand = cleanBrand(dto?.brand)
    const title = str(dto?.title, 200) || (brand.name ? `${brand.name} — каталог` : 'Каталог')
    const slug = await this.freeSlug(brand.name || title)
    const r = await this.q(
      `INSERT INTO catalogs (user_id, slug, title, brand, products, settings) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [String(userId), slug, title, brand, JSON.stringify(cleanProducts(dto?.products)), cleanSettings(dto?.settings)])
    return this.row(r[0])
  }

  async get(userId: string, id: string) {
    return this.row(await this.own(userId, id))
  }

  async update(userId: string, id: string, dto: any) {
    const cur = await this.own(userId, id)
    if (cur.finalized_at) throw new BadRequestException('Энэ жилийн дугаар эцэслэгдсэн тул засахгүй. Засах бол «Түгжээ тайлах», эсвэл дараагийн жилийн дугаар үүсгэнэ үү')
    const brand = dto?.brand !== undefined ? cleanBrand(dto.brand) : cur.brand
    const products = dto?.products !== undefined ? cleanProducts(dto.products) : cur.products
    const settings = dto?.settings !== undefined ? cleanSettings(dto.settings) : cur.settings
    const title = dto?.title !== undefined ? (str(dto.title, 200) || cur.title) : cur.title
    let slug = cur.slug
    if (dto?.slug !== undefined && slugify(dto.slug) !== cur.slug) slug = await this.freeSlug(dto.slug, id)
    const year = dto?.edition_year !== undefined ? (Number.isInteger(Number(dto.edition_year)) && Number(dto.edition_year) >= 2000 && Number(dto.edition_year) <= 2100 ? Number(dto.edition_year) : null) : cur.edition_year
    const r = await this.q(
      `UPDATE catalogs SET title=$2, slug=$3, brand=$4, products=$5, settings=$6, edition_year=$7, updated_at=now() WHERE id=$1 RETURNING *`,
      [id, title, slug, brand, JSON.stringify(products), settings, year])
    return this.row(r[0])
  }

  /* ───── Жилийн дугаар ───── */
  /** Эцэслэх: дугаарыг түгжиж, хэвлэлийн PDF-ийг архивлана (оролцогч засах боломжгүй болно) */
  async finalize(userId: string, id: string, dto: any) {
    const cur = await this.own(userId, id)
    const pdf = url(dto?.pdf)
    const year = cur.edition_year || Number(dto?.year) || new Date().getFullYear()
    const r = await this.q(`UPDATE catalogs SET finalized_at = now(), final_pdf = $2, edition_year = $3, series_id = COALESCE(series_id, id), updated_at = now() WHERE id = $1 RETURNING *`, [id, pdf || cur.final_pdf || '', year])
    return this.row(r[0])
  }
  async unfinalize(userId: string, id: string) {
    await this.own(userId, id)
    const r = await this.q(`UPDATE catalogs SET finalized_at = NULL, updated_at = now() WHERE id = $1 RETURNING *`, [id])
    return this.row(r[0])
  }

  /**
   * Дараагийн жилийн дугаар: брэнд, тохиргоо, бараа, оролцогчид (код, батлагдсан мэдээлэлтэй, ШИНЭ холбоостой)
   * хуулагдана. Загвар өөрчлөх сонголт хийвэл төлбөртэй өөрчлөлт бүртгэгдэж, загварын түгжээ тайлагдана.
   */
  async newEdition(userId: string, id: string, dto: any) {
    const src = await this.own(userId, id)
    const year = Number(dto?.year) || (src.edition_year ? src.edition_year + 1 : new Date().getFullYear() + 1)
    if (year < 2000 || year > 2100) throw new BadRequestException('Он буруу')
    const series = src.series_id || src.id
    const dup = await this.q(`SELECT id FROM catalogs WHERE series_id = $1 AND edition_year = $2`, [series, year])
    if (dup.length) throw new BadRequestException(`${year} оны дугаар аль хэдийн үүссэн байна`)
    const n = (await this.q(`SELECT count(*)::int AS n FROM catalogs WHERE user_id = $1`, [String(userId)]))[0].n
    if (n >= 50) throw new BadRequestException('Нэг хэрэглэгч 50 хүртэл каталог үүсгэнэ')
    const design = DESIGN_CHANGES[dto?.design] ? String(dto.design) : ''
    const settings = cleanSettings(src.settings)
    if (design) settings.design_approved = false
    const brand = cleanBrand(src.brand)
    const title = nextTitle(src.title, year)
    const slug = await this.freeSlug(`${brand.name || src.title} ${year}`)
    await this.q(`UPDATE catalogs SET series_id = $2 WHERE id = $1 AND series_id IS NULL`, [src.id, series])
    const r = (await this.q(
      `INSERT INTO catalogs (user_id, slug, title, brand, products, settings, series_id, edition_year) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [String(userId), slug, title, brand, JSON.stringify(cleanProducts(src.products)), settings, series, year]))[0]
    // Оролцогчид: код, мэдээлэл, батлагдсан хувилбар хэвээр — шинэ холбоос (хуучин жилийн холбоос хуучин дугаартаа үлдэнэ)
    const ks = await this.q(`SELECT name, contact, status, sort, data FROM catalog_contributors WHERE catalog_id = $1 ORDER BY sort, created_at`, [src.id])
    for (const k of ks) {
      const data = { ...(k.data || {}), requests: [] }
      await this.q(
        `INSERT INTO catalog_contributors (catalog_id, token, name, contact, status, sort, data) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [r.id, randomBytes(18).toString('base64url'), k.name, k.contact, data.approved ? 'approved' : k.status === 'submitted' ? 'submitted' : 'invited', k.sort, JSON.stringify(data)])
    }
    if (design) {
      await this.q(`INSERT INTO catalog_design_changes (catalog_id, kind, note, price) VALUES ($1,$2,$3,$4)`,
        [r.id, design, str(dto?.note, 500) || `${year} оны дугаар: ${DESIGN_CHANGES[design].label}`, DESIGN_CHANGES[design].price])
    }
    return this.row(r)
  }

  /** Цувралын дугаарууд ба загвар өөрчлөлтийн бүртгэл */
  async editions(userId: string, id: string) {
    const c = await this.own(userId, id)
    const series = c.series_id || c.id
    const list = await this.q(
      `SELECT id, slug, title, status, edition_year, finalized_at, final_pdf, updated_at FROM catalogs
        WHERE (series_id = $1 OR id = $1) AND user_id = $2 ORDER BY edition_year NULLS FIRST, created_at`, [series, String(userId)])
    const changes = await this.q(
      `SELECT d.id, d.catalog_id, d.kind, d.note, d.price, d.status, d.created_at, c.edition_year FROM catalog_design_changes d
         JOIN catalogs c ON c.id = d.catalog_id WHERE c.series_id = $1 OR c.id = $1 ORDER BY d.created_at DESC`, [series])
    return { editions: list, changes, prices: DESIGN_CHANGES }
  }

  /** Нэг загвар өөрчлөлт бүртгэх (жилийн дунд нүүр солих гэх мэт) */
  async addDesignChange(userId: string, id: string, dto: any) {
    await this.own(userId, id)
    const kind = DESIGN_CHANGES[dto?.kind] ? String(dto.kind) : ''
    if (!kind) throw new BadRequestException('Өөрчлөлтийн төрөл буруу')
    await this.q(`INSERT INTO catalog_design_changes (catalog_id, kind, note, price) VALUES ($1,$2,$3,$4)`, [id, kind, str(dto?.note, 500), DESIGN_CHANGES[kind].price])
    return this.editions(userId, id)
  }

  async setStatus(userId: string, id: string, published: boolean) {
    await this.own(userId, id)
    const r = await this.q(`UPDATE catalogs SET status=$2, updated_at=now() WHERE id=$1 RETURNING *`, [id, published ? 'published' : 'draft'])
    return this.row(r[0])
  }

  async remove(userId: string, id: string) {
    await this.own(userId, id)
    await this.q(`DELETE FROM catalogs WHERE id = $1`, [id])
    return { success: true }
  }

  /** Нийтэлсэн каталог — хэн ч slug-аар үзнэ (эзний мэдээлэлгүй) */
  async public(slug: string) {
    const s = slugify(slug)
    const r = (await this.q(
      `UPDATE catalogs SET views = views + 1 WHERE slug = $1 AND status = 'published'
       RETURNING slug, title, brand, products, settings, updated_at, series_id, edition_year, final_pdf`, [s]))[0]
    if (!r) throw new NotFoundException('Каталог олдсонгүй эсвэл нийтлэгдээгүй')
    // Нэг цувралын нийтлэгдсэн бусад дугаар (архив)
    const editions = r.series_id ? await this.q(
      `SELECT slug, title, edition_year FROM catalogs WHERE series_id = $1 AND status = 'published' AND edition_year IS NOT NULL ORDER BY edition_year DESC`, [r.series_id]) : []
    const { series_id: _s, ...out } = r
    return { ...out, editions }
  }

  /* ───── Худалдан авагчийн захиалга / үнийн санал ───── */
  async publicInquiry(slug: string, dto: any) {
    const c = (await this.q(`SELECT id, user_id, title, products, settings FROM catalogs WHERE slug = $1 AND status = 'published'`, [slugify(slug)]))[0]
    if (!c) throw new NotFoundException('Каталог олдсонгүй')
    if (c.settings?.ordering === false) throw new BadRequestException('Энэ каталогоос захиалга авахгүй байна')
    const name = str(dto?.name, 120)
    const phone = str(dto?.phone, 40)
    if (!name) throw new BadRequestException('Нэрээ бичнэ үү')
    if ((phone.match(/\d/g) || []).length < 6) throw new BadRequestException('Утасны дугаараа зөв бичнэ үү')
    const kind = dto?.kind === 'quote' ? 'quote' : 'order'
    const byId = new Map<string, any>((Array.isArray(c.products) ? c.products : []).map((p: any) => [String(p.id), p]))
    const raw = Array.isArray(dto?.items) ? dto.items.slice(0, 200) : []
    const items = raw
      .map((it: any) => {
        const p = byId.get(String(it?.id))
        const qty = Math.min(1_000_000, Math.max(1, Math.round(Number(it?.qty) || 1)))
        // Үнийг каталогоос нь авна — хөтчөөс ирсэн үнэд итгэхгүй
        return p ? { id: p.id, sku: p.sku || '', name: p.name, qty, price: p.price ?? null, unit: p.unit || '' } : null
      })
      .filter(Boolean)
    if (!items.length) throw new BadRequestException('Бараа сонгоогүй байна')
    const priced = items.every((i: any) => i.price != null)
    const total = priced ? items.reduce((s: number, i: any) => s + i.price * i.qty, 0) : null
    const r = (await this.q(
      `INSERT INTO catalog_inquiries (catalog_id, kind, name, phone, email, note, items, total)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, created_at`,
      [c.id, kind, name, phone, str(dto?.email, 120), str(dto?.note, 2000), JSON.stringify(items), total]))[0]
    try {
      await this.notify.create({
        user_id: c.user_id, type: 'order',
        title: kind === 'quote' ? 'Каталогоос үнийн санал ирлээ' : 'Каталогоос захиалга ирлээ',
        message: `${name} (${phone}) — «${c.title}», ${items.length} бараа`,
        data: { catalog_id: c.id, inquiry_id: r.id, link: '/dashboard/customer/catalogs/inquiries' },
      })
    } catch { /* мэдэгдэл бүтэлгүйтсэн ч хүсэлт хадгалагдсан */ }
    return { id: r.id, created_at: r.created_at, total }
  }

  async inquiries(userId: string, catalogId?: string) {
    const params: any[] = [String(userId)]
    let where = 'c.user_id = $1'
    if (catalogId && /^[0-9a-f-]{36}$/i.test(catalogId)) { params.push(catalogId); where += ' AND c.id = $2' }
    return this.q(
      `SELECT q.*, c.title AS catalog_title, c.slug AS catalog_slug
         FROM catalog_inquiries q JOIN catalogs c ON c.id = q.catalog_id
        WHERE ${where} ORDER BY q.created_at DESC LIMIT 500`, params)
  }

  async setInquiryStatus(userId: string, id: string, status: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id) || !INQ_STATUS.includes(status)) throw new BadRequestException()
    const r = await this.q(
      `UPDATE catalog_inquiries q SET status = $3, updated_at = now() FROM catalogs c
        WHERE q.id = $2 AND c.id = q.catalog_id AND c.user_id = $1 RETURNING q.id, q.status`, [String(userId), id, status])
    if (!r.length) throw new NotFoundException()
    return r[0]
  }

  /* ───── Google Sheet ───── */
  async sheetCsv(userId: string, id: string, url?: string) {
    const c = await this.own(userId, id)
    const src = sheetUrl(url ?? c.settings?.sheet_url)
    if (!src) throw new BadRequestException('Google Sheets-ийн холбоос оруулна уу (docs.google.com/spreadsheets/...)')
    let res: Response
    try {
      res = await fetch(src, { redirect: 'follow', signal: AbortSignal.timeout(15000) })
    } catch { throw new BadRequestException('Google Sheet-ийг татаж чадсангүй') }
    const text = await res.text()
    if (!res.ok || /^\s*<(!doctype|html)/i.test(text)) {
      throw new BadRequestException('Sheet нээгдсэнгүй. Sheet-ийн «Share» → «Anyone with the link: Viewer» болгоно уу.')
    }
    if (text.length > 3_000_000) throw new BadRequestException('Sheet хэт том байна')
    return { csv: text }
  }

  /* ───── Олон газраас бүрдэх каталог ───── */
  async contributors(userId: string, id: string) {
    await this.own(userId, id)
    return this.q(
      `SELECT id, token, name, contact, status, review_note, sort, submitted_at, updated_at, data,
              jsonb_array_length(COALESCE(data->'products','[]'::jsonb)) AS products_count
         FROM catalog_contributors WHERE catalog_id = $1 ORDER BY sort, created_at`, [id])
  }

  async addContributors(userId: string, id: string, dto: any) {
    const c = await this.own(userId, id)
    if (!c.settings?.design_approved) throw new BadRequestException('Эхлээд загвараа батална уу — оролцогчид батлагдсан загварын дагуу оруулна')
    const list = (Array.isArray(dto?.items) ? dto.items : [dto]).slice(0, 200)
      .map((x: any) => ({ name: str(x?.name, 160), contact: str(x?.contact, 160), codes: str(x?.codes, 400) })).filter((x: any) => x.name)
    if (!list.length) throw new BadRequestException('Оролцогчийн нэр бичнэ үү')
    const n = (await this.q(`SELECT count(*)::int AS n FROM catalog_contributors WHERE catalog_id = $1`, [id]))[0].n
    if (n + list.length > 300) throw new BadRequestException('Нэг каталогт 300 хүртэл оролцогч')
    const set = cleanSettings(c.settings)
    const out = []
    for (let i = 0; i < list.length; i++) {
      // Код: «03-001..03-012» шууд, эсвэл тоо («12») — аймаг/дүүргийн кодоор дараагийн чөлөөт кодууд
      let codes = parseCodes(list[i].codes)
      const cnt = /^\d{1,3}$/.test(list[i].codes) ? Number(list[i].codes) : !list[i].codes && set.group_by === 'region' ? set.quota : 0
      if (!codes.length && cnt > 0 && set.group_by === 'region') {
        const pre = contribGroup({ name: list[i].name, data: {} }, set.groups)
        if (pre) codes = await this.freeCodes(id, pre, cnt)
      }
      out.push((await this.q(
        `INSERT INTO catalog_contributors (catalog_id, token, name, contact, sort, data) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, token, name, contact, status, sort, data`,
        [id, randomBytes(18).toString('base64url'), list[i].name, list[i].contact, n + i, JSON.stringify({ profile: { name: list[i].name }, products: [], codes })]))[0])
    }
    return out
  }

  /** Аймаг/дүүргийн кодоор (03) хэрэглэгдээгүй дараагийн n код */
  private async freeCodes(catalogId: string, prefix: string, n: number) {
    const rows = await this.q(`SELECT data->'codes' AS codes FROM catalog_contributors WHERE catalog_id = $1`, [catalogId])
    const used = new Set<string>(rows.flatMap((r: any) => (Array.isArray(r.codes) ? r.codes : [])))
    const out: string[] = []
    for (let i = 1; out.length < Math.min(n, 300) && i <= 999; i++) { const c = `${prefix}-${String(i).padStart(3, '0')}`; if (!used.has(c)) out.push(c) }
    return out
  }

  /** Код нэмүүлэх / хасуулах хүсэлтийг шийдвэрлэх — зөвшөөрвөл кодын жагсаалт, бараа автоматаар шинэчлэгдэнэ */
  private async decideRequest(catalogId: string, cid: string, rid: string, approve: boolean, note: string) {
    const k = (await this.q(`SELECT data FROM catalog_contributors WHERE id = $1 AND catalog_id = $2`, [cid, catalogId]))[0]
    if (!k) throw new NotFoundException()
    const data = k.data || {}
    const reqs: any[] = Array.isArray(data.requests) ? data.requests : []
    const r = reqs.find((x) => x.id === rid)
    if (!r || r.status !== 'pending') throw new BadRequestException('Хүсэлт олдсонгүй эсвэл шийдвэрлэгдсэн')
    let codes: string[] = Array.isArray(data.codes) ? data.codes : []
    let products: any[] = Array.isArray(data.products) ? data.products : []
    if (approve && r.type === 'add') {
      const set = cleanSettings((await this.q(`SELECT settings FROM catalogs WHERE id = $1`, [catalogId]))[0]?.settings)
      const pre = codes[0]?.slice(0, 2) || contribGroup({ name: '', data }, set.groups)
      if (!pre) throw new BadRequestException('Аймаг/дүүргийн код тодорхойгүй — эхлээд код олгоно уу')
      codes = [...codes, ...(await this.freeCodes(catalogId, pre, r.count))].sort()
    }
    if (approve && r.type === 'remove') {
      codes = codes.filter((c) => c !== r.code)
      products = products.filter((p) => p.sku !== r.code)
    }
    r.status = approve ? 'done' : 'rejected'
    r.note = note
    r.decided_at = new Date().toISOString()
    await this.q(`UPDATE catalog_contributors SET data = $2, updated_at = now() WHERE id = $1`, [cid, JSON.stringify({ ...data, codes, products, requests: reqs })])
  }

  async reviewContributor(userId: string, id: string, cid: string, dto: any) {
    const own = await this.own(userId, id)
    if (own.finalized_at) throw new BadRequestException('Дугаар эцэслэгдсэн — эхлээд түгжээг тайлна уу')
    if (!/^[0-9a-f-]{36}$/i.test(cid)) throw new NotFoundException()
    const action = String(dto?.action || '')
    if (action === 'remove') {
      await this.q(`DELETE FROM catalog_contributors WHERE id = $1 AND catalog_id = $2`, [cid, id])
    } else if (action === 'approve' || action === 'return' || action === 'reopen') {
      const status = action === 'approve' ? 'approved' : 'returned'
      // Батлахад тухайн үеийн мэдээллийг «батлагдсан хувилбар» болгон хадгална
      const r = await this.q(`UPDATE catalog_contributors SET status = $3::varchar, review_note = $4, updated_at = now(),
          data = CASE WHEN $3::varchar = 'approved' THEN jsonb_set(data, '{approved}', jsonb_build_object('profile', COALESCE(data->'profile', '{}'::jsonb), 'products', COALESCE(data->'products', '[]'::jsonb))) ELSE data END
        WHERE id = $1 AND catalog_id = $2 RETURNING id`,
        [cid, id, status, str(dto?.note, 2000)])
      if (!r.length) throw new NotFoundException()
    } else if (action === 'pick') {
      // Каталогт орох барааг сонгох (квот) — оролцогч засахад ч хадгалагдана
      const ids = (Array.isArray(dto?.ids) ? dto.ids : []).map((x: unknown) => str(x, 40)).filter(Boolean).slice(0, 300)
      const r = await this.q(`UPDATE catalog_contributors SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{picks}', $3::jsonb), updated_at = now() WHERE id = $1 AND catalog_id = $2 RETURNING id`, [cid, id, JSON.stringify(ids)])
      if (!r.length) throw new NotFoundException()
    } else if (action === 'request') {
      await this.decideRequest(id, cid, str(dto?.rid, 20), dto?.approve === true, str(dto?.note, 500))
    } else if (action === 'codes') {
      const codes = parseCodes(dto?.codes)
      await this.q(`UPDATE catalog_contributors SET data = jsonb_set(data, '{codes}', $3::jsonb), updated_at = now() WHERE id = $1 AND catalog_id = $2`, [cid, id, JSON.stringify(codes)])
    } else if (action === 'rename') {
      await this.q(`UPDATE catalog_contributors SET name = $3, contact = $4, updated_at = now() WHERE id = $1 AND catalog_id = $2`, [cid, id, str(dto?.name, 160), str(dto?.contact, 160)])
    } else throw new BadRequestException()
    return this.syncContributors(id)
  }

  /** Батлагдсан оролцогчдыг каталогийн бараа, хэсэгт нэгтгэнэ */
  private async syncContributors(id: string) {
    const c = (await this.q(`SELECT products, settings FROM catalogs WHERE id = $1`, [id]))[0]
    // Батлагдсан хувилбар (data.approved) каталогт орно — оролцогч засвар хийж байхад ч хуучин батлагдсан нь хэвээр
    const rows = await this.q(`SELECT id, name, status, data FROM catalog_contributors WHERE catalog_id = $1 AND (status = 'approved' OR data ? 'approved') ORDER BY sort, created_at`, [id])
    const approved = rows.map((r: any) => ({ id: r.id, name: r.name, data: r.data?.approved ? { ...r.data.approved, picks: r.data.picks, codes: r.data.codes } : r.data }))
    const m = mergeContributors(c.products, approved, cleanSettings(c.settings))
    if (m.products.length > MAX_PRODUCTS) throw new BadRequestException(`Нийт бараа ${MAX_PRODUCTS}-аас хэтэрч байна`)
    const settings = { ...cleanSettings(c.settings), sections: m.sections }
    const r = await this.q(`UPDATE catalogs SET products = $2, settings = $3, updated_at = now() WHERE id = $1 RETURNING *`, [id, JSON.stringify(m.products), settings])
    return this.row(r[0])
  }

  /* ───── Оролцогчийн нууц холбоос (нэвтрэхгүй) ───── */
  private async byToken(token: string) {
    if (!/^[\w-]{20,48}$/.test(token || '')) throw new NotFoundException('Холбоос буруу байна')
    const r = (await this.q(
      `SELECT k.*, c.title AS catalog_title, c.brand AS catalog_brand, c.settings AS catalog_settings, c.user_id AS owner_id, c.finalized_at AS catalog_finalized, c.edition_year AS catalog_year
         FROM catalog_contributors k JOIN catalogs c ON c.id = k.catalog_id WHERE k.token = $1`, [token]))[0]
    if (!r) throw new NotFoundException('Холбоос хүчингүй болсон байна')
    return r
  }

  async contribGet(token: string) {
    const k = await this.byToken(token)
    const settings = cleanSettings(k.catalog_settings)
    return {
      catalog: { title: k.catalog_title, brand: cleanBrand(k.catalog_brand), settings: { ...settings, sections: [], sheet_url: '' } },
      contributor: {
        name: k.name, status: k.status, review_note: k.review_note, submitted_at: k.submitted_at,
        data: { profile: cleanProfile(k.data?.profile), products: cleanProducts(k.data?.products) },
        codes: Array.isArray(k.data?.codes) ? k.data.codes : [],
        requests: (Array.isArray(k.data?.requests) ? k.data.requests : []).slice(-30),
        has_approved: !!k.data?.approved,
      },
      finalized: !!k.catalog_finalized, edition_year: k.catalog_year || null,
    }
  }

  async contribSave(token: string, dto: any, submit = false) {
    const k = await this.byToken(token)
    if (k.catalog_finalized) throw new BadRequestException(`${k.catalog_year || ''} оны каталог эцэслэгдсэн тул засвар хүлээж авахгүй. Дараагийн дугаарын шинэ холбоосоо зохион байгуулагчаас авна уу`)
    // Засвар хэзээ ч хийж болно: батлагдсан хувилбар каталогт хэвээр, дахин илгээхэд эзэн хянана
    const codes: string[] = Array.isArray(k.data?.codes) ? k.data.codes : []
    let products = cleanProducts(dto?.products)
    if (codes.length) {
      // Зөвхөн олгосон кодоор — код бүрт нэг бараа
      const seen = new Set<string>()
      products = products.filter((p) => codes.includes(p.sku) && !seen.has(p.sku) && seen.add(p.sku))
    }
    if (products.length > CONTRIB_MAX_PRODUCTS) throw new BadRequestException(`Нэг оролцогч ${CONTRIB_MAX_PRODUCTS} хүртэл бараа оруулна`)
    const profile = cleanProfile(dto?.profile)
    if (!profile.name) profile.name = k.name
    if (submit) {
      const set = cleanSettings(k.catalog_settings)
      const N = set.book !== 'catalog' ? 'хэсэг' : 'бараа'
      if (!products.length) throw new BadRequestException(`Дор хаяж нэг ${N} оруулна уу`)
      if (codes.length) {
        const empty = codes.filter((c) => !products.some((p) => p.sku === c))
        if (empty.length) throw new BadRequestException(`${empty.length} кодод бараа оруулаагүй байна (${empty.slice(0, 4).join(', ')}${empty.length > 4 ? '…' : ''}). Бараа байхгүй бол «Код хасуулах» хүсэлт илгээнэ үү`)
      }
      const bad = products.map((p) => ({ p, is: productIssues(p, set, profile) })).filter((x) => x.is.length)
      if (bad.length) throw new BadRequestException(`${bad.length} ${N} дутуу: ` + bad.slice(0, 3).map((x) => `${x.p.sku || x.p.name} — ${x.is.join(', ')}`).join('; ') + (bad.length > 3 ? '…' : ''))
      if (set.group_by === 'region' && set.groups.length) {
        if (!contribGroup({ name: k.name, data: { profile } }, set.groups)) throw new BadRequestException('Аймаг / дүүргээ сонгоно уу')
        const noMaker = products.filter((p) => !p.attrs?.maker).length
        if (noMaker) throw new BadRequestException(`${noMaker} бараанд үйлдвэрлэгчийн нэр бичээгүй байна`)
      } else if (set.groups.length) {
        const noGroup = products.filter((p) => !set.groups.some((g) => g.code === p.group)).length
        if (noGroup) throw new BadRequestException(`${noGroup} ${N}т ${set.book !== 'catalog' ? 'бүлэг' : 'салбар'} сонгоогүй байна`)
      }
      if (set.detailed) {
        if (!profile.region && set.group_by !== 'region') throw new BadRequestException('Аймаг-сум / дүүргээ сонгоно уу')
        if (!profile.confirmed_by) throw new BadRequestException('Мэдээлэл үнэн зөв болохыг баталгаажуулна уу')
        profile.confirmed_at = new Date().toISOString()
      }
    }
    await this.q(
      `UPDATE catalog_contributors SET data = $2, status = $3, submitted_at = CASE WHEN $4 THEN now() ELSE submitted_at END, updated_at = now() WHERE id = $1`,
      [k.id, JSON.stringify({ ...(k.data || {}), profile, products }), submit ? 'submitted' : k.status, submit])
    if (submit) {
      try {
        await this.notify.create({ user_id: k.owner_id, type: 'system', title: 'Каталогт оролцогч мэдээллээ илгээлээ', message: `${profile.name} — «${k.catalog_title}», ${products.length} бараа`, data: { catalog_id: k.catalog_id, link: `/dashboard/customer/catalogs/${k.catalog_id}` } })
      } catch { /* */ }
    }
    return this.contribGet(token)
  }

  /** Зураг хуулахын өмнө: холбоос хүчинтэй эсэх, зургийн стандарт */
  /** Зураг таних (AI) — өдөрт каталог бүрт хязгаартай */
  private vision = new Map<string, { day: string; n: number }>()
  private visionQuota(catalogId: string) {
    const day = new Date().toISOString().slice(0, 10), cap = Number(process.env.CATALOG_VISION_DAILY || 1500)
    const v = this.vision.get(catalogId)
    const n = v && v.day === day ? v.n : 0
    if (n >= cap) throw new BadRequestException(`Өнөөдрийн зураг таних хязгаар (${cap}) дууслаа — маргааш дахин оролдоно уу`)
    this.vision.set(catalogId, { day, n: n + 1 })
  }
  async visionOwner(userId: string, id: string, dto: any) {
    const c = await this.own(userId, id)
    if (!cleanSettings(c.settings).ai_photos) throw new BadRequestException('Зураг таних AI асаагүй байна («Загвар» алхмаас асаана)')
    this.visionQuota(c.id)
    return analyzePhoto(dto)
  }
  async visionContrib(token: string, dto: any) {
    const k = await this.byToken(token)
    if (!cleanSettings(k.catalog_settings).ai_photos) throw new BadRequestException('Зураг таних AI асаагүй байна')
    this.visionQuota(k.catalog_id)
    return analyzePhoto(dto)
  }

  async contribTokenOk(token: string) { const k = await this.byToken(token); return cleanSettings(k.catalog_settings) }

  /** Оролцогч: код нэмүүлэх (дутах) / хасуулах (илүүдэх) хүсэлт */
  async contribRequest(token: string, dto: any) {
    const k = await this.byToken(token)
    if (k.catalog_finalized) throw new BadRequestException('Каталог эцэслэгдсэн байна')
    const data = k.data || {}
    const reqs: any[] = Array.isArray(data.requests) ? data.requests : []
    if (reqs.filter((r) => r.status === 'pending').length >= 20) throw new BadRequestException('Шийдвэрлэгдээгүй хүсэлт олон байна')
    const type = dto?.type === 'remove' ? 'remove' : 'add'
    const codes: string[] = Array.isArray(data.codes) ? data.codes : []
    const reason = str(dto?.reason, 500)
    if (!reason) throw new BadRequestException('Шалтгаанаа бичнэ үү')
    const r: any = { id: randomBytes(5).toString('hex'), type, reason, status: 'pending', at: new Date().toISOString() }
    if (type === 'add') r.count = Math.max(1, Math.min(50, Math.floor(Number(dto?.count) || 1)))
    else { r.code = str(dto?.code, 10); if (!codes.includes(r.code)) throw new BadRequestException('Ийм код танд олгогдоогүй') }
    await this.q(`UPDATE catalog_contributors SET data = jsonb_set(data, '{requests}', $2::jsonb), updated_at = now() WHERE id = $1`, [k.id, JSON.stringify([...reqs, r].slice(-50))])
    try {
      await this.notify.create({ user_id: k.owner_id, type: 'system', title: type === 'add' ? 'Код нэмүүлэх хүсэлт' : 'Код хасуулах хүсэлт', message: `${k.name} — ${type === 'add' ? `${r.count} код нэмүүлэх` : r.code + ' хасуулах'}: ${reason}`, data: { catalog_id: k.catalog_id, link: `/dashboard/customer/catalogs/${k.catalog_id}` } })
    } catch { /* */ }
    return this.contribGet(token)
  }

  /* ───── Статистик ───── */
  async track(slug: string, dto: any) {
    const c = (await this.q(`SELECT id FROM catalogs WHERE slug = $1 AND status = 'published'`, [slugify(slug)]))[0]
    if (!c) return { ok: false }
    const visitor = /^[\w-]{8,40}$/.test(String(dto?.visitor || '')) ? String(dto.visitor) : ''
    const evs = (Array.isArray(dto?.events) ? dto.events : []).slice(0, 30)
      .map((e: any) => ({ kind: String(e?.kind || ''), product: str(e?.product_id, 40) }))
      .filter((e: any) => EVENT_KINDS.includes(e.kind))
    if (!evs.length) return { ok: true, n: 0 }
    const vals: any[] = []
    const rows = evs.map((e: any, i: number) => { vals.push(c.id, e.kind, e.product, visitor); return `($${i * 4 + 1},$${i * 4 + 2},$${i * 4 + 3},$${i * 4 + 4})` })
    await this.q(`INSERT INTO catalog_events (catalog_id, kind, product_id, visitor) VALUES ${rows.join(',')}`, vals)
    return { ok: true, n: evs.length }
  }

  async stats(userId: string, id: string, daysRaw?: string) {
    const c = await this.own(userId, id)
    const days = [7, 30, 90, 365].includes(Number(daysRaw)) ? Number(daysRaw) : 30
    const since = `now() - interval '${days} days'`
    const [totals, daily, top, inq] = await Promise.all([
      this.q(
        `SELECT kind, count(*)::int AS n, count(DISTINCT NULLIF(visitor,''))::int AS v
           FROM catalog_events WHERE catalog_id = $1 AND created_at > ${since} GROUP BY kind`, [id]),
      this.q(
        `SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'Asia/Ulaanbaatar'), 'YYYY-MM-DD') AS day,
                count(*) FILTER (WHERE kind = 'view')::int AS views,
                count(*) FILTER (WHERE kind = 'product')::int AS products,
                count(*) FILTER (WHERE kind = 'add')::int AS adds
           FROM catalog_events WHERE catalog_id = $1 AND created_at > ${since} GROUP BY 1 ORDER BY 1`, [id]),
      this.q(
        `SELECT product_id, count(*) FILTER (WHERE kind = 'product')::int AS opens, count(*) FILTER (WHERE kind = 'add')::int AS adds
           FROM catalog_events WHERE catalog_id = $1 AND created_at > ${since} AND product_id <> '' AND kind IN ('product','add')
          GROUP BY product_id ORDER BY opens DESC, adds DESC LIMIT 20`, [id]),
      this.q(
        `SELECT count(*)::int AS n, COALESCE(sum(total),0)::float AS sum,
                count(*) FILTER (WHERE kind = 'order')::int AS orders, count(*) FILTER (WHERE kind = 'quote')::int AS quotes
           FROM catalog_inquiries WHERE catalog_id = $1 AND created_at > ${since}`, [id]),
    ])
    const t: Record<string, { n: number; v: number }> = {}
    totals.forEach((r: any) => { t[r.kind] = { n: r.n, v: r.v } })
    const visitors = (await this.q(
      `SELECT count(DISTINCT NULLIF(visitor,''))::int AS v FROM catalog_events WHERE catalog_id = $1 AND created_at > ${since}`, [id]))[0].v
    // Бараа нэрийг каталогоос авна; нэмэлт зургийн хамт
    const byId = new Map<string, any>((Array.isArray(c.products) ? c.products : []).map((p: any) => [String(p.id), p]))
    return {
      days,
      totals: { views: t.view?.n || 0, visitors, products: t.product?.n || 0, adds: t.add?.n || 0, shares: t.share?.n || 0, pdfs: t.pdf?.n || 0, calls: t.call?.n || 0 },
      inquiries: inq[0],
      daily,
      top: top.map((r: any) => { const p = byId.get(r.product_id); return { id: r.product_id, name: p?.name || '(устгагдсан бараа)', image: p?.image || '', price: p?.price ?? null, opens: r.opens, adds: r.adds } }),
      all_time_views: c.views || 0,
    }
  }

  async adminList() {
    return this.q(
      `SELECT c.id, c.slug, c.title, c.status, c.views, jsonb_array_length(c.products) AS products_count, c.updated_at,
              c.brand->>'name' AS brand_name, c.brand->>'primary' AS primary_color, c.user_id,
              u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone, c.edition_year, c.finalized_at,
              (SELECT COALESCE(sum(price), 0) FROM catalog_design_changes d WHERE d.catalog_id = c.id AND d.status = 'open') AS design_open_total
         FROM catalogs c LEFT JOIN users u ON u.id::text = c.user_id
        ORDER BY c.updated_at DESC LIMIT 300`)
  }
}
