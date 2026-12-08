import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { DataSource } from 'typeorm'

/**
 * Импортын бараа материал (Таобао / 1688 нийлүүлэгч):
 *   Админ: бараа хайх, нийлүүлэгч, ¥ үнэ, эх холбоос харах → «Захиалах» (худалдан авалтын бичлэг + Таобао нээх),
 *          сайтад гаргах/нуух, нэр, заавар засах, ханш/карго/ашгийн хувь тохируулах.
 *   Сайт: «Захиалгаар нийлүүлнэ» — монгол нэр, заавар, зураг, ₮ үнэ л харагдана (нийлүүлэгч, ¥ үнэ, холбоос нууц).
 */
export const ORDER_STATUSES = ['new', 'ordered', 'shipped', 'arrived', 'delivered', 'cancelled'] as const

const s = (v: any, n = 300) => (v == null ? null : String(v).trim().slice(0, n) || null)
const pic = (u?: string | null) => (u && u.startsWith('/sourcing/') && !u.startsWith('/sourcing/pic/') ? u.replace('/sourcing/', '/sourcing/pic/') : u || null)
const num = (v: any) => (v == null || v === '' ? null : Number(v))

export type ImportSettings = { cny_rate: number | null; cargo_pct: number; margin_pct: number; lead_days: string }

/** ₮ үнэ = ¥ × ханш × (1 + карго%) × (1 + ашиг%), 100₮-өөр дээш бүхэлчилнэ. Ханш тохируулаагүй бол null */
export function mntPrice(cny: number | null | undefined, st: ImportSettings): number | null {
  const c = Number(cny), rate = Number(st.cny_rate)
  if (!Number.isFinite(c) || c <= 0 || !Number.isFinite(rate) || rate <= 0) return null
  const raw = c * rate * (1 + Number(st.cargo_pct || 0) / 100) * (1 + Number(st.margin_pct || 0) / 100)
  return Math.ceil(raw / 100) * 100
}

@Injectable()
export class SourcingService {
  constructor(private readonly ds: DataSource) {}

  async settings(): Promise<ImportSettings> {
    const r = (await this.ds.query(`SELECT cny_rate, cargo_pct, margin_pct, lead_days FROM import_settings WHERE id = 1`))[0]
    return {
      cny_rate: r?.cny_rate == null ? null : Number(r.cny_rate),
      cargo_pct: Number(r?.cargo_pct ?? 15),
      margin_pct: Number(r?.margin_pct ?? 20),
      lead_days: r?.lead_days || '14–25 хоног',
    }
  }

  async saveSettings(dto: any) {
    const rate = num(dto?.cny_rate), cargo = num(dto?.cargo_pct), margin = num(dto?.margin_pct)
    if (rate != null && (!Number.isFinite(rate) || rate <= 0)) throw new BadRequestException('Ханш буруу')
    if (cargo != null && (!Number.isFinite(cargo) || cargo < 0 || cargo > 300)) throw new BadRequestException('Каргоны хувь буруу')
    if (margin != null && (!Number.isFinite(margin) || margin < 20 || margin > 500)) throw new BadRequestException('Ашгийн хувь хамгийн багадаа 20%')
    await this.ds.query(
      `INSERT INTO import_settings (id, cny_rate, cargo_pct, margin_pct, lead_days, updated_at) VALUES (1,$1,COALESCE($2,15),COALESCE($3,20),COALESCE($4,'14–25 хоног'),now())
       ON CONFLICT (id) DO UPDATE SET cny_rate=$1, cargo_pct=COALESCE($2,import_settings.cargo_pct), margin_pct=COALESCE($3,import_settings.margin_pct),
         lead_days=COALESCE($4,import_settings.lead_days), updated_at=now()`,
      [rate, cargo, margin, s(dto?.lead_days, 40)])
    return this.settings()
  }

  private where(q?: string, section?: string, extra = '') {
    const p: any[] = []
    const w: string[] = ['active']
    if (extra) w.push(extra)
    if (section) { p.push(section); w.push(`section = $${p.length}`) }
    if (q?.trim()) {
      p.push(`%${q.trim().toLowerCase()}%`)
      w.push(`(lower(name_mn) LIKE $${p.length} OR lower(grp) LIKE $${p.length} OR lower(coalesce(keyword_zh,'')) LIKE $${p.length} OR lower(coalesce(shop_name,'')) LIKE $${p.length})`)
    }
    return { sql: w.join(' AND '), p }
  }

  /** Админ: бүх мэдээлэл */
  async adminItems(q?: string, section?: string) {
    const st = await this.settings()
    const { sql, p } = this.where(q, section)
    const rows: any[] = await this.ds.query(`SELECT * FROM import_items WHERE ${sql} ORDER BY section_sort, grp_sort, sort`, p)
    const sections = await this.ds.query(`SELECT section, MIN(section_sort) AS o, COUNT(*)::int AS n FROM import_items WHERE active GROUP BY section ORDER BY o`)
    return {
      settings: st,
      sections: sections.map((x: any) => ({ name: x.section, count: x.n })),
      items: rows.map((x) => ({ ...x, price_cny: x.price_cny == null ? null : Number(x.price_cny), price_mnt: mntPrice(x.price_cny, st) })),
    }
  }

  async updateItem(id: string, dto: any) {
    const sets: string[] = []
    const p: any[] = [id]
    const put = (col: string, v: any) => { p.push(v); sets.push(`${col} = $${p.length}`) }
    if ('name_mn' in dto) { const v = s(dto.name_mn); if (!v) throw new BadRequestException('Нэр хоосон байна'); put('name_mn', v) }
    if ('usage' in dto) put('usage', s(dto.usage, 3000))
    if ('specs' in dto) put('specs', s(dto.specs, 3000))
    if ('unit' in dto) put('unit', s(dto.unit, 20) || 'ш')
    if ('price_cny' in dto) { const v = num(dto.price_cny); if (v != null && (!Number.isFinite(v) || v < 0)) throw new BadRequestException('Үнэ буруу'); put('price_cny', v) }
    if ('source_url' in dto) { const v = s(dto.source_url, 1000); if (v && !/^https:\/\//.test(v)) throw new BadRequestException('Холбоос https:// -ээр эхэлнэ'); put('source_url', v) }
    if ('image' in dto) put('image', s(dto.image, 1000))
    if ('published' in dto) put('published', !!dto.published)
    if ('active' in dto) put('active', !!dto.active)
    if ('price_note' in dto) put('price_note', s(dto.price_note, 500))
    if (!sets.length) return { ok: true }
    const r = await this.ds.query(`UPDATE import_items SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING id`, p)
    if (!r.length) throw new NotFoundException('Бараа олдсонгүй')
    return { ok: true }
  }

  /** Сайт: зөвхөн нийтэд харагдах талбар (нийлүүлэгч, ¥ үнэ, эх холбоос буцаахгүй) */
  async publicItems(q?: string, section?: string) {
    const st = await this.settings()
    const { sql, p } = this.where(q, section, 'published')
    const rows: any[] = await this.ds.query(
      `SELECT id, code, section, grp, grp_note, name_mn, specs, usage, unit, image, image2, price_cny FROM import_items WHERE ${sql} ORDER BY section_sort, grp_sort, sort`, p)
    const sections = await this.ds.query(`SELECT section, MIN(section_sort) AS o, COUNT(*)::int AS n FROM import_items WHERE active AND published GROUP BY section ORDER BY o`)
    return {
      lead_days: st.lead_days,
      priced: st.cny_rate != null,
      sections: sections.map((x: any) => ({ name: x.section, count: x.n })),
      // Сайтад зөвхөн барааны зургийн хэсэг (/sourcing/pic/) — дэлгүүрийн нэр, ¥ үнэ бүхий доод бичгийг тайрсан
      items: rows.map(({ price_cny, ...x }) => ({ ...x, image: pic(x.image), image2: pic(x.image2), price_mnt: mntPrice(price_cny, st) })),
    }
  }

  /** Админ «Захиалах» эсвэл харилцагчийн «Захиалгаар авах» хүсэлт */
  async createOrder(dto: any, by: { source: 'admin' | 'customer'; userId?: string }) {
    const it = (await this.ds.query(`SELECT * FROM import_items WHERE id = $1 AND active`, [dto?.item_id]))[0]
    if (!it) throw new NotFoundException('Бараа олдсонгүй')
    if (by.source === 'customer' && !it.published) throw new NotFoundException('Бараа олдсонгүй')
    const qty = Number(dto?.qty ?? 1)
    if (!Number.isFinite(qty) || qty <= 0 || qty > 100000) throw new BadRequestException('Тоо хэмжээ буруу')
    const name = s(dto?.customer_name, 160), phone = s(dto?.customer_phone, 40)
    if (by.source === 'customer' && (!name || !phone || !/^[0-9+\-\s]{8,20}$/.test(phone))) throw new BadRequestException('Нэр, утсаа зөв оруулна уу')
    const st = await this.settings()
    const unit = mntPrice(it.price_cny, st)
    const r = await this.ds.query(
      `INSERT INTO import_orders (item_id, item_name, source, qty, price_cny, est_total_mnt, customer_name, customer_phone, note, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [it.id, `${it.grp} — ${it.name_mn}`, by.source, qty, it.price_cny, unit == null ? null : unit * qty, name, phone, s(dto?.note, 1000), by.userId || null])
    return { ok: true, id: r[0].id, source_url: by.source === 'admin' ? it.source_url : undefined }
  }

  async orders(status?: string) {
    const p: any[] = []
    let w = ''
    if (status === 'open') w = `WHERE o.status IN ('new','ordered','shipped','arrived')`
    else if (status && (ORDER_STATUSES as readonly string[]).includes(status)) { p.push(status); w = `WHERE o.status = $1` }
    return this.ds.query(
      `SELECT o.*, i.shop_name, i.source_url, i.unit, i.image FROM import_orders o LEFT JOIN import_items i ON i.id = o.item_id ${w} ORDER BY o.created_at DESC LIMIT 300`, p)
      .then((rows: any[]) => rows.map((x) => ({ ...x, qty: Number(x.qty), price_cny: x.price_cny == null ? null : Number(x.price_cny), est_total_mnt: x.est_total_mnt == null ? null : Number(x.est_total_mnt) })))
  }

  async moveOrder(id: string, status: string) {
    if (!(ORDER_STATUSES as readonly string[]).includes(status)) throw new BadRequestException('Төлөв буруу')
    const r = await this.ds.query(`UPDATE import_orders SET status = $2, updated_at = now() WHERE id = $1 RETURNING id`, [id, status])
    if (!r.length) throw new NotFoundException('Захиалга олдсонгүй')
    return { ok: true }
  }
}
