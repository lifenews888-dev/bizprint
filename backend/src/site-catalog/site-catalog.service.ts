import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import { DataSource } from 'typeorm'
import { mergeConstants, printRound, quoteBoth, printMinQty, sanitizePrintInput } from '../products/print-engine'

/**
 * Сайтын каталог (албан үнийн жагсаалт) — админ дээр засаж, нэг эх сурвалж болгоно.
 * Хувилбар бүрийг site_catalog_versions-д хадгална (түүх, сэргээх). Хадгалах бүрт
 * products / categories хүснэгтийг шинэчилнэ — сагс, checkout-ийн үнийн шалгалт (catalog-pricing.ts)
 * мөн адил шинэ үнээр бодогдоно. Сайт (Next.js) энэ өгөгдлийг /api/site-catalog-оос 60 сек кэштэй уншина.
 */

export type CatalogDoc = {
  version: string
  vatRate: number
  categories: string[]
  categorySlugs: Record<string, string>
  types: Array<Record<string, any>>
  items: Array<Record<string, any>>
  books: Array<Record<string, any>>
  delivery: Record<string, any>
  /** Ном, сэтгүүлийн томьёоны тохиргоо (print-engine.ts) */
  printEngine?: Record<string, any> | null
  /** Сайтын цэс (admin/mega-menu) */
  menu?: Record<string, any> | null
}

const UNITS = new Set(['m2', 'pcs', 'pack', 'tier', 'lm'])
const FEATURED = new Set(['bizcard', 'banner', 'flagoutdoor', 'brochure', 'sticker', 'pen', 'lflag', 'letters'])
const roundp = (x: number) => (x >= 10000 ? Math.round(x / 100) * 100 : Math.round(x / 10) * 10)
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0

/** Хадгалахаас өмнө шалгаж, жигдэлнэ. Алдаа бол BadRequest (монголоор). */
export function normalizeCatalog(input: any): CatalogDoc {
  const doc = input && typeof input === 'object' ? input : null
  const err = (m: string) => { throw new BadRequestException(m) }
  if (!doc) err('Каталогийн өгөгдөл хоосон байна')
  for (const k of ['categories', 'types', 'items', 'books']) if (!Array.isArray(doc[k])) err(`«${k}» жагсаалт байх ёстой`)
  if (!doc.categorySlugs || typeof doc.categorySlugs !== 'object') err('categorySlugs алга')
  if (!doc.delivery || typeof doc.delivery !== 'object') err('delivery алга')
  if (!doc.items.length || !doc.types.length) err('Бараа, бүтээгдэхүүн хоосон байж болохгүй')
  const vat = num(doc.vatRate) && doc.vatRate < 1 ? doc.vatRate : 0.1

  const codes = new Set<string>()
  for (const it of doc.items) {
    if (!it || typeof it.code !== 'string' || !it.code.trim()) err('Код хоосон бараа байна')
    if (codes.has(it.code)) err(`${it.code}: код давхардсан`)
    codes.add(it.code)
    if (!UNITS.has(it.unit)) err(`${it.code}: нэгж буруу («${it.unit}»)`)
    if (!num(it.inc)) err(`${it.code}: үнэ буруу`)
    it.inc = Math.round(it.inc)
    if (it.unit === 'tier') {
      if (!Array.isArray(it.tiers) || !it.tiers.length) err(`${it.code}: шатлалын үнэ алга`)
      it.tiers = it.tiers
        .filter((t: any) => t && num(t.min) && num(t.inc))
        .map((t: any) => ({ min: Math.round(t.min), inc: Math.round(t.inc) }))
        .sort((a: any, b: any) => a.min - b.min)
      if (!it.tiers.length) err(`${it.code}: шатлалын үнэ буруу`)
      it.inc = it.tiers[0].inc
    }
    // м² үнэ: НӨАТ-гүй ex-ийг НӨАТ-тэй inc-тэй уялдуулна (тооцоо ex-ээр явдаг)
    if (it.unit === 'm2' && (!num(it.ex) || roundp(it.ex * (1 + vat)) !== it.inc)) it.ex = Math.round((it.inc / (1 + vat)) * 100) / 100
    if (Array.isArray(it.presets)) it.presets = it.presets.filter((p: any) => p && num(p.w) && num(p.h) && p.w > 0 && p.h > 0)
    if (it.rope != null && !num(it.rope)) err(`${it.code}: олс, бөгжийн үнэ буруу`)
    if (it.pack != null && it.pack !== '' && !num(Number(it.pack))) err(`${it.code}: багцын тоо буруу`)
  }

  const cats = new Set<string>(doc.categories)
  const slugs = new Set<string>()
  for (const t of doc.types) {
    if (!t || typeof t.name !== 'string' || !t.name.trim()) err('Нэргүй бүтээгдэхүүн байна')
    if (typeof t.slug !== 'string' || !/^[a-z0-9-]{2,60}$/.test(t.slug)) err(`${t.name}: slug буруу (латин жижиг үсэг, тоо, зураас)`)
    if (slugs.has(t.slug)) err(`${t.slug}: slug давхардсан`)
    slugs.add(t.slug)
    if (!cats.has(t.cat)) err(`${t.name}: ангилал «${t.cat}» жагсаалтад алга`)
    t.catSlug = doc.categorySlugs[t.cat]
    if (!t.catSlug) err(`${t.cat}: ангиллын slug алга`)
    if (!Array.isArray(t.codes) || !t.codes.length) err(`${t.name}: сонголт (код) алга`)
    for (const c of [...t.codes, ...(t.addons || [])]) if (!codes.has(c)) err(`${t.name}: ${c} код бараанд алга`)
    if (!Array.isArray(t.img)) t.img = []
    t.img = t.img.filter((x: any) => typeof x === 'string' && x.trim())
    t.sort = num(t.sort) ? t.sort : 999
    t.hidden = t.hidden === true || undefined
    // Дэлгүүрийн шошго (frontend lib/pricing/tags.ts): new | sale | hot
    if (t.tags != null) t.tags = Array.isArray(t.tags) ? [...new Set(t.tags.filter((x: any) => x === 'new' || x === 'sale' || x === 'hot'))] : undefined
    // картын анхдагч сонголт — тухайн барааны код биш бол хасна
    if (t.defaultCode != null && !(typeof t.defaultCode === 'string' && t.codes.includes(t.defaultCode))) delete t.defaultCode
  }
  if (doc.printEngine != null && (typeof doc.printEngine !== 'object' || Array.isArray(doc.printEngine))) err('printEngine тохиргоо буруу')
  // Сайтын цэс (frontend lib/pricing/menu.ts normalizeMenu-тэй ижил дүрэм)
  if (doc.menu != null) {
    if (typeof doc.menu !== 'object' || Array.isArray(doc.menu)) err('Цэсний тохиргоо буруу')
    const s = (v: any, n = 80) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
    const ok = (h: string) => /^\/[^\s]*$/.test(h) || /^https?:\/\/\S+$/.test(h)
    const list = (v: any, mega = false) => (Array.isArray(v) ? v : [])
      .filter((x: any) => x && typeof x === 'object')
      .map((x: any) => ({ label: s(x.label), href: s(x.href, 300), ...(x.hidden === true ? { hidden: true } : {}), ...(mega && x.mega === true ? { mega: true } : {}), ...(mega && x.tools === true ? { tools: true } : {}) }))
      .filter((x: any) => x.label && ok(x.href))
    const m = doc.menu
    const nav = list(m.nav, true)
    if (!nav.length) err('Толгойн цэс хоосон байж болохгүй')
    if (nav.filter((x: any) => x.mega).length > 1) err('Том цэс (mega) нэг л цэсэнд байна')
    if (nav.filter((x: any) => x.tools).length > 1) err('«Загвар бүтээх» цэс нэг л цэсэнд байна')
    if (nav.some((x: any) => x.mega && x.tools)) err('Нэг цэс том цэс, загварын цэс хоёул байж болохгүй')
    const n = Number(m.maxSubs)
    doc.menu = { nav, extra: list(m.extra), links: list(m.links), useCases: m.useCases !== false, maxSubs: Number.isFinite(n) && n >= 3 && n <= 40 ? Math.round(n) : 10 }
  }
  for (const t of doc.types) {
    if (t.print == null) continue
    if (typeof t.print !== 'object') err(`${t.name}: print тохиргоо буруу`)
    const p = t.print
    for (const k of ['pages', 'paperGsm', 'coverGsm', 'qty']) if (!num(p[k]) || p[k] <= 0) err(`${t.name}: print.${k} буруу`)
    if (typeof p.size !== 'string') err(`${t.name}: print.size буруу`)
  }
  doc.types.sort((a: any, b: any) => a.sort - b.sort)
  doc.vatRate = vat
  doc.version = String(doc.version || '').trim().slice(0, 80) || `Админ ${new Date().toISOString().slice(0, 10)}`
  return doc as CatalogDoc
}

const variant = (i: Record<string, any>) => {
  const keep = ['code', 'family', 'option', 'unit', 'pack', 'inc', 'ex', 'tiers', 'min', 'presets', 'rope', 'delivery', 'addon', 'minPiece']
  const out: Record<string, any> = {}
  for (const k of keep) {
    const v = i[k]
    const empty = v == null || v === '' || v === 0 || (Array.isArray(v) && !v.length)
    if (!empty || k === 'code' || k === 'unit' || k === 'inc') out[k] = v
  }
  return out
}

/** Ном, сэтгүүлийн «-аас» үнэ: анхдагч сонголтоор 1,000 ширхэгт хямд аргын ширхгийн үнэ (frontend printFromPrice-тэй ижил) */
function printFrom(d: Record<string, any>, engine: Record<string, any> | null | undefined) {
  const C = mergeConstants(engine as any)
  const input = sanitizePrintInput({
    quantity: 1000, totalPages: d.pages, paperSize: d.size, paperGsm: d.paperGsm, colorMode: d.colorMode,
    folding: !!d.folding, uvCoating: false, dieCutting: !!d.dieCutting, embossing: false,
    bindingType: d.bindingType, hasCover: d.hasCover, coverGsm: d.coverGsm, coverColorMode: 'color',
  } as any, C)
  const q = quoteBoth(input, C)
  return printRound(q[q.recommended].total / 1000)
}

/** scripts/build-shop-catalog.py-ийн products/categories үүсгэлттэй ижил дүрэм */
export function catalogRows(doc: CatalogDoc) {
  const byc = new Map(doc.items.map((i) => [i.code, i]))
  const products = doc.types.map((t) => {
    const main = (t.codes as string[]).map((c) => byc.get(c)!).filter(Boolean)
    const tierStart = Math.min(...main.map((x) => (x.unit === 'tier' ? x.tiers[0].inc : x.inc)))
    const start = t.print ? printFrom(t.print, doc.printEngine) : tierStart
    const formula: Record<string, any> = {
      type: 'catalog', version: doc.version,
      variants: [...t.codes, ...(t.addons || [])].map((c: string) => variant(byc.get(c)!)),
    }
    if (t.books) formula.books = doc.books
    if (t.print) formula.print = { engine: doc.printEngine || null }
    if (t.external) formula.external = t.external
    if (t.note) formula.note = t.note
    return {
      product_type: 'print',
      name: t.name, name_mn: t.name, slug: t.slug,
      category: t.catSlug, subcategory: t.cat,
      description: t.about || '',
      base_price: Number.isFinite(start) ? start : 0,
      min_quantity: t.print ? printMinQty({ bindingType: t.print.bindingType, totalPages: t.print.pages }) : Math.max(1, ...main.map((x: any) => (x.unit === 'tier' ? x.min || 1 : 1))),
      thumbnail_url: t.img[0] || null, images: t.img,
      sku: 'BPS-' + t.slug,
      is_active: !t.hidden, sort_order: t.sort,
      is_featured: FEATURED.has(t.slug),
      pricing_mode: 'catalog', price_formula: formula,
      order_flow: t.external ? 'standard' : t.catSlug === 'signage' ? 'site_survey' : 'file_upload',
      requires_file_upload: !t.external,
      requires_dimensions: main.some((x) => x.unit === 'm2'),
      requires_quote_approval: false,
      compare_specs: { Ангилал: t.cat, Сонголт: `${main.length} төрөл`, Үнэ: 'НӨАТ орсон' },
    }
  })
  const categories = doc.categories.map((c, i) => ({
    // Ангиллын нэрийг монголоор (англи slug-аас үүсгэхгүй)
    name: c,
    name_mn: c, slug: doc.categorySlugs[c], sort_order: i + 1, is_active: true, show_in_menu: true,
  }))
  return { products, categories }
}

const UPSERT_FN = `
CREATE OR REPLACE FUNCTION pg_temp.bp_upsert(tbl text, data jsonb, key_cols text[]) RETURNS void AS $f$
DECLARE cols text; upd text; matched int; cond text;
BEGIN
  SELECT string_agg(quote_ident(c.column_name), ',' ORDER BY c.ordinal_position),
         string_agg(format('%1$I = s.%1$I', c.column_name), ',' ORDER BY c.ordinal_position)
    INTO cols, upd
    FROM information_schema.columns c
   WHERE c.table_schema = current_schema() AND c.table_name = tbl AND data ? c.column_name;
  FOR i IN 1 .. array_length(key_cols, 1) LOOP
    IF NOT (data ? key_cols[i]) THEN CONTINUE; END IF;
    cond := format('t.%1$I = s.%1$I', key_cols[i]);
    EXECUTE format('UPDATE %1$I t SET %2$s FROM (SELECT * FROM jsonb_populate_record(NULL::%1$I, $1)) s WHERE %3$s',
                   tbl, upd, cond) USING data;
    GET DIAGNOSTICS matched = ROW_COUNT;
    IF matched > 0 THEN RETURN; END IF;
  END LOOP;
  EXECUTE format('INSERT INTO %1$I (%2$s) SELECT %2$s FROM jsonb_populate_record(NULL::%1$I, $1)', tbl, cols) USING data;
END $f$ LANGUAGE plpgsql;`

type Row = { id: number; version: string; data: CatalogDoc; note: string | null; created_by: string | null; created_at: Date }

@Injectable()
export class SiteCatalogService {
  private readonly log = new Logger('SiteCatalog')
  private cache: { at: number; row: Row | null } | null = null

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async latest(): Promise<Row | null> {
    if (this.cache && Date.now() - this.cache.at < 30_000) return this.cache.row
    const rows: Row[] = await this.ds.query('SELECT * FROM site_catalog_versions ORDER BY id DESC LIMIT 1').catch(() => [])
    this.cache = { at: Date.now(), row: rows[0] || null }
    return this.cache.row
  }

  async history() {
    return this.ds.query(
      `SELECT id, version, note, created_by, created_at, jsonb_array_length(data->'items') AS items, jsonb_array_length(data->'types') AS types
         FROM site_catalog_versions ORDER BY id DESC LIMIT 50`,
    )
  }

  async get(id: number): Promise<Row> {
    const rows: Row[] = await this.ds.query('SELECT * FROM site_catalog_versions WHERE id = $1', [id])
    if (!rows[0]) throw new NotFoundException('Хувилбар олдсонгүй')
    return rows[0]
  }

  /** Шинэ хувилбар хадгалж, дэлгүүрийн бараа/ангиллыг шинэчилнэ — нэг гүйлгээнд */
  async save(input: unknown, note: string | null, by: string | null) {
    const doc = normalizeCatalog(JSON.parse(JSON.stringify(input ?? null)))
    const { products, categories } = catalogRows(doc)
    const qr = this.ds.createQueryRunner()
    await qr.connect()
    await qr.startTransaction()
    try {
      const [row] = await qr.query(
        'INSERT INTO site_catalog_versions (version, data, note, created_by) VALUES ($1, $2::jsonb, $3, $4) RETURNING id, version, created_at',
        [doc.version, JSON.stringify(doc), note?.slice(0, 300) || null, by],
      )
      await qr.query(UPSERT_FN)
      for (const c of categories) await qr.query(`SELECT pg_temp.bp_upsert('categories', $1::jsonb, ARRAY['slug','name_mn','name'])`, [JSON.stringify(c)])
      for (const p of products) await qr.query(`SELECT pg_temp.bp_upsert('products', $1::jsonb, ARRAY['slug'])`, [JSON.stringify(p)])
      // каталогоос хасагдсан бүтээгдэхүүн, ангиллыг нууна (захиалгын түүх хэвээр)
      await qr.query(`UPDATE products SET is_active = false WHERE sku LIKE 'BPS-%' AND NOT (sku = ANY($1))`, [products.map((p) => p.sku)])
      await qr.query(`UPDATE categories SET is_active = false, show_in_menu = false WHERE slug IS NULL OR NOT (slug = ANY($1))`, [categories.map((c) => c.slug)])
      await qr.commitTransaction()
      this.cache = null
      this.log.log(`Каталог #${row.id} (${doc.version}): ${doc.items.length} бараа, ${products.length} бүтээгдэхүүн — ${by || '?'}`)
      return { id: row.id, version: row.version, created_at: row.created_at, items: doc.items.length, types: doc.types.length }
    } catch (e: any) {
      await qr.rollbackTransaction()
      if (e instanceof BadRequestException) throw e
      this.log.error(`Каталог хадгалах алдаа: ${e?.message}`)
      throw new BadRequestException(`Хадгалж чадсангүй: ${e?.message || e}`)
    } finally {
      await qr.release()
    }
  }

  async restore(id: number, by: string | null) {
    const row = await this.get(id)
    return this.save(row.data, `#${id} хувилбарыг сэргээв`, by)
  }
}
