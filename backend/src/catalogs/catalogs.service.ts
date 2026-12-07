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
export const MAX_PRODUCTS = 1000
export const TEMPLATES = ['classic', 'modern', 'list', 'regions'] as const
export const SIZES = ['A4', 'A5'] as const
export const COVERS = ['split', 'full', 'frame', 'bold', 'side'] as const

const str = (v: unknown, n: number) => (v == null ? '' : String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n))
const color = (v: unknown, d: string) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d)
/** Зөвхөн http(s) эсвэл манай /uploads/ зам */
const url = (v: unknown) => {
  const s = str(v, 600)
  return /^https?:\/\/[^\s"'<>]+$/i.test(s) || /^\/uploads\/[\w\-./%]+$/.test(s) ? s : ''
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
      /** Салбар/бүлгийн код (settings.groups) — дэлгэрэнгүй маягтын горимд */
      group: str(p.group, 10),
      /** Стандарт маягтын нэмэлт мэдээлэл (материал, хэмжээ, бөөний үнэ …) */
      attrs: cleanAttrs(p.attrs),
    }))
    .filter((p) => p.name)
}

/** Стандарт маягтын нэмэлт талбарууд (frontend lib/catalog/types.ts ATTR_FIELDS-тэй ижил) */
export const ATTR_KEYS = ['material', 'size', 'color', 'packaging', 'ingredients', 'shelf_life', 'allergens', 'wholesale', 'moq', 'capacity', 'lead_time', 'certs', 'maker', 'region', 'phone', 'sector'] as const
export function cleanAttrs(a: any) {
  const out: Record<string, string> = {}
  if (!a || typeof a !== 'object') return out
  for (const k of ATTR_KEYS) { const v = str(a[k], 300); if (v) out[k] = v }
  return out
}
function cleanGroups(v: any) {
  if (!Array.isArray(v)) return []
  const seen = new Set<string>()
  return v.slice(0, 60).map((g) => ({ code: str(g?.code, 10).replace(/[^\w-]/g, ''), name: str(g?.name, 120), about: str(g?.about, 1200), zone: str(g?.zone, 80) }))
    .filter((g) => g.code && g.name && !seen.has(g.code) && seen.add(g.code))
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
  return (Array.isArray(v) ? v : []).slice(0, 300).map((m) => ({ name: str(m?.name, 160), region: str(m?.region, 120), phone: str(m?.phone, 60) })).filter((m) => m.name)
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
    if (quota) list = list.slice(0, quota)
    if (!list.length) continue
    list.forEach((p, i) => out.push({ ...p, category: g.name, sku: `${g.code}-${String(i + 1).padStart(3, '0')}` }))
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

export const CONTRIB_MAX_PRODUCTS = 300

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

  private row(r: any) {
    if (!r) return null
    return { ...r, products_count: Array.isArray(r.products) ? r.products.length : 0 }
  }

  private async own(userId: string, id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new NotFoundException('Каталог олдсонгүй')
    const r = (await this.ds.query(`SELECT * FROM catalogs WHERE id = $1`, [id]))[0]
    if (!r) throw new NotFoundException('Каталог олдсонгүй')
    if (r.user_id !== String(userId)) throw new ForbiddenException()
    return r
  }

  private async freeSlug(base: string, exceptId?: string) {
    const b = slugify(base)
    for (let i = 0; i < 50; i++) {
      const s = i === 0 ? b : `${b}-${i + 1}`
      const hit = await this.ds.query(`SELECT id FROM catalogs WHERE slug = $1 AND ($2::uuid IS NULL OR id <> $2::uuid)`, [s, exceptId ?? null])
      if (!hit.length) return s
    }
    return `${b}-${Date.now().toString(36)}`
  }

  async mine(userId: string) {
    const rows = await this.ds.query(
      `SELECT id, slug, title, brand, settings, status, views, jsonb_array_length(products) AS products_count, updated_at
         FROM catalogs WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 100`, [String(userId)])
    return rows
  }

  async create(userId: string, dto: any) {
    const n = (await this.ds.query(`SELECT count(*)::int AS n FROM catalogs WHERE user_id = $1`, [String(userId)]))[0].n
    if (n >= 50) throw new BadRequestException('Нэг хэрэглэгч 50 хүртэл каталог үүсгэнэ')
    const brand = cleanBrand(dto?.brand)
    const title = str(dto?.title, 200) || (brand.name ? `${brand.name} — каталог` : 'Каталог')
    const slug = await this.freeSlug(brand.name || title)
    const r = await this.ds.query(
      `INSERT INTO catalogs (user_id, slug, title, brand, products, settings) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [String(userId), slug, title, brand, JSON.stringify(cleanProducts(dto?.products)), cleanSettings(dto?.settings)])
    return this.row(r[0])
  }

  async get(userId: string, id: string) {
    return this.row(await this.own(userId, id))
  }

  async update(userId: string, id: string, dto: any) {
    const cur = await this.own(userId, id)
    const brand = dto?.brand !== undefined ? cleanBrand(dto.brand) : cur.brand
    const products = dto?.products !== undefined ? cleanProducts(dto.products) : cur.products
    const settings = dto?.settings !== undefined ? cleanSettings(dto.settings) : cur.settings
    const title = dto?.title !== undefined ? (str(dto.title, 200) || cur.title) : cur.title
    let slug = cur.slug
    if (dto?.slug !== undefined && slugify(dto.slug) !== cur.slug) slug = await this.freeSlug(dto.slug, id)
    const r = await this.ds.query(
      `UPDATE catalogs SET title=$2, slug=$3, brand=$4, products=$5, settings=$6, updated_at=now() WHERE id=$1 RETURNING *`,
      [id, title, slug, brand, JSON.stringify(products), settings])
    return this.row(r[0])
  }

  async setStatus(userId: string, id: string, published: boolean) {
    await this.own(userId, id)
    const r = await this.ds.query(`UPDATE catalogs SET status=$2, updated_at=now() WHERE id=$1 RETURNING *`, [id, published ? 'published' : 'draft'])
    return this.row(r[0])
  }

  async remove(userId: string, id: string) {
    await this.own(userId, id)
    await this.ds.query(`DELETE FROM catalogs WHERE id = $1`, [id])
    return { success: true }
  }

  /** Нийтэлсэн каталог — хэн ч slug-аар үзнэ (эзний мэдээлэлгүй) */
  async public(slug: string) {
    const s = slugify(slug)
    const r = (await this.ds.query(
      `UPDATE catalogs SET views = views + 1 WHERE slug = $1 AND status = 'published'
       RETURNING slug, title, brand, products, settings, updated_at`, [s]))[0]
    if (!r) throw new NotFoundException('Каталог олдсонгүй эсвэл нийтлэгдээгүй')
    return r
  }

  /* ───── Худалдан авагчийн захиалга / үнийн санал ───── */
  async publicInquiry(slug: string, dto: any) {
    const c = (await this.ds.query(`SELECT id, user_id, title, products, settings FROM catalogs WHERE slug = $1 AND status = 'published'`, [slugify(slug)]))[0]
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
    const r = (await this.ds.query(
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
    return this.ds.query(
      `SELECT q.*, c.title AS catalog_title, c.slug AS catalog_slug
         FROM catalog_inquiries q JOIN catalogs c ON c.id = q.catalog_id
        WHERE ${where} ORDER BY q.created_at DESC LIMIT 500`, params)
  }

  async setInquiryStatus(userId: string, id: string, status: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id) || !INQ_STATUS.includes(status)) throw new BadRequestException()
    const r = await this.ds.query(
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
    return this.ds.query(
      `SELECT id, token, name, contact, status, review_note, sort, submitted_at, updated_at, data,
              jsonb_array_length(COALESCE(data->'products','[]'::jsonb)) AS products_count
         FROM catalog_contributors WHERE catalog_id = $1 ORDER BY sort, created_at`, [id])
  }

  async addContributors(userId: string, id: string, dto: any) {
    const c = await this.own(userId, id)
    if (!c.settings?.design_approved) throw new BadRequestException('Эхлээд загвараа батална уу — оролцогчид батлагдсан загварын дагуу оруулна')
    const list = (Array.isArray(dto?.items) ? dto.items : [dto]).slice(0, 200)
      .map((x: any) => ({ name: str(x?.name, 160), contact: str(x?.contact, 160) })).filter((x: any) => x.name)
    if (!list.length) throw new BadRequestException('Оролцогчийн нэр бичнэ үү')
    const n = (await this.ds.query(`SELECT count(*)::int AS n FROM catalog_contributors WHERE catalog_id = $1`, [id]))[0].n
    if (n + list.length > 300) throw new BadRequestException('Нэг каталогт 300 хүртэл оролцогч')
    const out = []
    for (let i = 0; i < list.length; i++) {
      out.push((await this.ds.query(
        `INSERT INTO catalog_contributors (catalog_id, token, name, contact, sort, data) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, token, name, contact, status, sort`,
        [id, randomBytes(18).toString('base64url'), list[i].name, list[i].contact, n + i, JSON.stringify({ profile: { name: list[i].name }, products: [] })]))[0])
    }
    return out
  }

  async reviewContributor(userId: string, id: string, cid: string, dto: any) {
    await this.own(userId, id)
    if (!/^[0-9a-f-]{36}$/i.test(cid)) throw new NotFoundException()
    const action = String(dto?.action || '')
    if (action === 'remove') {
      await this.ds.query(`DELETE FROM catalog_contributors WHERE id = $1 AND catalog_id = $2`, [cid, id])
    } else if (action === 'approve' || action === 'return' || action === 'reopen') {
      const status = action === 'approve' ? 'approved' : 'returned'
      const r = await this.ds.query(`UPDATE catalog_contributors SET status = $3, review_note = $4, updated_at = now() WHERE id = $1 AND catalog_id = $2 RETURNING id`,
        [cid, id, status, str(dto?.note, 2000)])
      if (!r.length) throw new NotFoundException()
    } else if (action === 'pick') {
      // Каталогт орох барааг сонгох (квот) — оролцогч засахад ч хадгалагдана
      const ids = (Array.isArray(dto?.ids) ? dto.ids : []).map((x: unknown) => str(x, 40)).filter(Boolean).slice(0, 300)
      const r = await this.ds.query(`UPDATE catalog_contributors SET data = jsonb_set(COALESCE(data, '{}'::jsonb), '{picks}', $3::jsonb), updated_at = now() WHERE id = $1 AND catalog_id = $2 RETURNING id`, [cid, id, JSON.stringify(ids)])
      if (!r.length) throw new NotFoundException()
    } else if (action === 'rename') {
      await this.ds.query(`UPDATE catalog_contributors SET name = $3, contact = $4, updated_at = now() WHERE id = $1 AND catalog_id = $2`, [cid, id, str(dto?.name, 160), str(dto?.contact, 160)])
    } else throw new BadRequestException()
    return this.syncContributors(id)
  }

  /** Батлагдсан оролцогчдыг каталогийн бараа, хэсэгт нэгтгэнэ */
  private async syncContributors(id: string) {
    const c = (await this.ds.query(`SELECT products, settings FROM catalogs WHERE id = $1`, [id]))[0]
    const approved = await this.ds.query(`SELECT id, name, data FROM catalog_contributors WHERE catalog_id = $1 AND status = 'approved' ORDER BY sort, created_at`, [id])
    const m = mergeContributors(c.products, approved, cleanSettings(c.settings))
    if (m.products.length > MAX_PRODUCTS) throw new BadRequestException(`Нийт бараа ${MAX_PRODUCTS}-аас хэтэрч байна`)
    const settings = { ...cleanSettings(c.settings), sections: m.sections }
    const r = await this.ds.query(`UPDATE catalogs SET products = $2, settings = $3, updated_at = now() WHERE id = $1 RETURNING *`, [id, JSON.stringify(m.products), settings])
    return this.row(r[0])
  }

  /* ───── Оролцогчийн нууц холбоос (нэвтрэхгүй) ───── */
  private async byToken(token: string) {
    if (!/^[\w-]{20,48}$/.test(token || '')) throw new NotFoundException('Холбоос буруу байна')
    const r = (await this.ds.query(
      `SELECT k.*, c.title AS catalog_title, c.brand AS catalog_brand, c.settings AS catalog_settings, c.user_id AS owner_id
         FROM catalog_contributors k JOIN catalogs c ON c.id = k.catalog_id WHERE k.token = $1`, [token]))[0]
    if (!r) throw new NotFoundException('Холбоос хүчингүй болсон байна')
    return r
  }

  async contribGet(token: string) {
    const k = await this.byToken(token)
    const settings = cleanSettings(k.catalog_settings)
    return {
      catalog: { title: k.catalog_title, brand: cleanBrand(k.catalog_brand), settings: { ...settings, sections: [], sheet_url: '' } },
      contributor: { name: k.name, status: k.status, review_note: k.review_note, submitted_at: k.submitted_at, data: { profile: cleanProfile(k.data?.profile), products: cleanProducts(k.data?.products) } },
    }
  }

  async contribSave(token: string, dto: any, submit = false) {
    const k = await this.byToken(token)
    if (k.status === 'approved' || (k.status === 'submitted' && !submit)) throw new BadRequestException('Илгээсэн мэдээллийг эзэн хянаж байна — засах шаардлагатай бол эзэнд хандана уу')
    const products = cleanProducts(dto?.products)
    if (products.length > CONTRIB_MAX_PRODUCTS) throw new BadRequestException(`Нэг оролцогч ${CONTRIB_MAX_PRODUCTS} хүртэл бараа оруулна`)
    const profile = cleanProfile(dto?.profile)
    if (!profile.name) profile.name = k.name
    if (submit) {
      if (!products.length) throw new BadRequestException('Дор хаяж нэг бараа оруулна уу')
      const missing = products.filter((p) => !p.image).length
      if (k.catalog_settings?.require_images !== false && missing) throw new BadRequestException(`${missing} бараанд зураг дутуу байна`)
      const set = cleanSettings(k.catalog_settings)
      if (set.group_by === 'region' && set.groups.length) {
        if (!contribGroup({ name: k.name, data: { profile } }, set.groups)) throw new BadRequestException('Аймаг / дүүргээ сонгоно уу')
        const noMaker = products.filter((p) => !p.attrs?.maker).length
        if (noMaker) throw new BadRequestException(`${noMaker} бараанд үйлдвэрлэгчийн нэр бичээгүй байна`)
      } else if (set.groups.length) {
        const noGroup = products.filter((p) => !set.groups.some((g) => g.code === p.group)).length
        if (noGroup) throw new BadRequestException(`${noGroup} бараанд салбар сонгоогүй байна`)
      }
      if (set.detailed) {
        if (!profile.region && set.group_by !== 'region') throw new BadRequestException('Аймаг-сум / дүүргээ сонгоно уу')
        if (!profile.confirmed_by) throw new BadRequestException('Мэдээлэл үнэн зөв болохыг баталгаажуулна уу')
        profile.confirmed_at = new Date().toISOString()
      }
    }
    await this.ds.query(
      `UPDATE catalog_contributors SET data = $2, status = $3, submitted_at = CASE WHEN $4 THEN now() ELSE submitted_at END, updated_at = now() WHERE id = $1`,
      [k.id, JSON.stringify({ profile, products, picks: Array.isArray(k.data?.picks) ? k.data.picks : [] }), submit ? 'submitted' : k.status === 'submitted' ? 'submitted' : k.status, submit])
    if (submit) {
      try {
        await this.notify.create({ user_id: k.owner_id, type: 'system', title: 'Каталогт оролцогч мэдээллээ илгээлээ', message: `${profile.name} — «${k.catalog_title}», ${products.length} бараа`, data: { catalog_id: k.catalog_id, link: `/dashboard/customer/catalogs/${k.catalog_id}` } })
      } catch { /* */ }
    }
    return this.contribGet(token)
  }

  async contribTokenOk(token: string) { await this.byToken(token); return true }

  /* ───── Статистик ───── */
  async track(slug: string, dto: any) {
    const c = (await this.ds.query(`SELECT id FROM catalogs WHERE slug = $1 AND status = 'published'`, [slugify(slug)]))[0]
    if (!c) return { ok: false }
    const visitor = /^[\w-]{8,40}$/.test(String(dto?.visitor || '')) ? String(dto.visitor) : ''
    const evs = (Array.isArray(dto?.events) ? dto.events : []).slice(0, 30)
      .map((e: any) => ({ kind: String(e?.kind || ''), product: str(e?.product_id, 40) }))
      .filter((e: any) => EVENT_KINDS.includes(e.kind))
    if (!evs.length) return { ok: true, n: 0 }
    const vals: any[] = []
    const rows = evs.map((e: any, i: number) => { vals.push(c.id, e.kind, e.product, visitor); return `($${i * 4 + 1},$${i * 4 + 2},$${i * 4 + 3},$${i * 4 + 4})` })
    await this.ds.query(`INSERT INTO catalog_events (catalog_id, kind, product_id, visitor) VALUES ${rows.join(',')}`, vals)
    return { ok: true, n: evs.length }
  }

  async stats(userId: string, id: string, daysRaw?: string) {
    const c = await this.own(userId, id)
    const days = [7, 30, 90, 365].includes(Number(daysRaw)) ? Number(daysRaw) : 30
    const since = `now() - interval '${days} days'`
    const [totals, daily, top, inq] = await Promise.all([
      this.ds.query(
        `SELECT kind, count(*)::int AS n, count(DISTINCT NULLIF(visitor,''))::int AS v
           FROM catalog_events WHERE catalog_id = $1 AND created_at > ${since} GROUP BY kind`, [id]),
      this.ds.query(
        `SELECT to_char(date_trunc('day', created_at AT TIME ZONE 'Asia/Ulaanbaatar'), 'YYYY-MM-DD') AS day,
                count(*) FILTER (WHERE kind = 'view')::int AS views,
                count(*) FILTER (WHERE kind = 'product')::int AS products,
                count(*) FILTER (WHERE kind = 'add')::int AS adds
           FROM catalog_events WHERE catalog_id = $1 AND created_at > ${since} GROUP BY 1 ORDER BY 1`, [id]),
      this.ds.query(
        `SELECT product_id, count(*) FILTER (WHERE kind = 'product')::int AS opens, count(*) FILTER (WHERE kind = 'add')::int AS adds
           FROM catalog_events WHERE catalog_id = $1 AND created_at > ${since} AND product_id <> '' AND kind IN ('product','add')
          GROUP BY product_id ORDER BY opens DESC, adds DESC LIMIT 20`, [id]),
      this.ds.query(
        `SELECT count(*)::int AS n, COALESCE(sum(total),0)::float AS sum,
                count(*) FILTER (WHERE kind = 'order')::int AS orders, count(*) FILTER (WHERE kind = 'quote')::int AS quotes
           FROM catalog_inquiries WHERE catalog_id = $1 AND created_at > ${since}`, [id]),
    ])
    const t: Record<string, { n: number; v: number }> = {}
    totals.forEach((r: any) => { t[r.kind] = { n: r.n, v: r.v } })
    const visitors = (await this.ds.query(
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
    return this.ds.query(
      `SELECT c.id, c.slug, c.title, c.status, c.views, jsonb_array_length(c.products) AS products_count, c.updated_at,
              c.brand->>'name' AS brand_name, c.brand->>'primary' AS primary_color, c.user_id,
              u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone
         FROM catalogs c LEFT JOIN users u ON u.id::text = c.user_id
        ORDER BY c.updated_at DESC LIMIT 300`)
  }
}
