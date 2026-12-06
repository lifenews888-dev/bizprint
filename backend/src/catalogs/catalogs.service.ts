import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { DataSource } from 'typeorm'

/**
 * КАТАЛОГ ҮҮСГЭГЧ.
 *   Үйлчлүүлэгч брэнд (лого, өнгө, танилцуулга) ба бүтээгдэхүүнийхээ жагсаалтыг оруулна →
 *   frontend нь каталогийг автоматаар байрлуулж хэвлэлд бэлэн PDF, вэб линк гаргана.
 *   Энд зөвхөн өгөгдлийг цэвэрлэж хадгална, нийтэлсэн каталогийг slug-аар нээлттэй өгнө.
 */
export const MAX_PRODUCTS = 1000
export const TEMPLATES = ['classic', 'modern', 'list'] as const
export const SIZES = ['A4', 'A5'] as const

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
    }))
    .filter((p) => p.name)
}

export function cleanSettings(s: any) {
  s = s && typeof s === 'object' ? s : {}
  return {
    template: (TEMPLATES as readonly string[]).includes(s.template) ? s.template : 'classic',
    size: (SIZES as readonly string[]).includes(s.size) ? s.size : 'A4',
    show_prices: s.show_prices !== false,
    currency: str(s.currency, 6) || '₮',
    footer: str(s.footer, 160),
  }
}

/** Латин slug — кирилл үсгийг галиглана */
const TR: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', ө: 'u', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' }
export function slugify(s: string) {
  return String(s || '').toLowerCase().split('').map((c) => TR[c] ?? c).join('')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'katalog'
}

@Injectable()
export class CatalogsService {
  constructor(private readonly ds: DataSource) {}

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

  async adminList() {
    return this.ds.query(
      `SELECT c.id, c.slug, c.title, c.status, c.views, jsonb_array_length(c.products) AS products_count, c.updated_at,
              c.brand->>'name' AS brand_name, c.brand->>'primary' AS primary_color, c.user_id,
              u.full_name AS user_name, u.email AS user_email, u.phone AS user_phone
         FROM catalogs c LEFT JOIN users u ON u.id::text = c.user_id
        ORDER BY c.updated_at DESC LIMIT 300`)
  }
}
