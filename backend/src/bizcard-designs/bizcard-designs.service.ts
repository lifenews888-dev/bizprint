import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { InjectDataSource } from '@nestjs/typeorm'
import { DataSource } from 'typeorm'

/**
 * Нэрийн хуудасны засагддаг загвар. design = { front: Side, back: Side | null }
 *   Side = { bg: string | null, bgColor: string, els: Element[] } — бүх хэмжээ мм-ээр (тайралтын шугамаас).
 * Дүрслэл, PDF үүсгэлт frontend/lib/bizcard-д (хэрэглэгчийн хөтөч дээр).
 */
export type DesignInput = {
  code?: string
  name?: string
  category?: string
  industry?: string | null
  style?: string | null
  colors?: string[]
  tags?: string[]
  design?: any
  thumb_url?: string | null
  legacy_code?: string | null
  is_active?: boolean
  sort_order?: number
}

const KINDS = new Set(['text', 'logo', 'qr', 'rect', 'line', 'image'])
const URL_OK = (u: unknown) => u == null || u === '' || (typeof u === 'string' && /^(https?:\/\/|\/)[^\s"'<>]{1,600}$/.test(u))

function cleanSide(s: any, where: string) {
  if (s == null) return null
  if (typeof s !== 'object' || !Array.isArray(s.els)) throw new BadRequestException(`${where}: талбарын жагсаалт алга`)
  if (!URL_OK(s.bg)) throw new BadRequestException(`${where}: дэвсгэрийн холбоос буруу`)
  if (s.els.length > 60) throw new BadRequestException(`${where}: хэт олон элемент`)
  for (const e of s.els) {
    if (!e || !KINDS.has(e.kind)) throw new BadRequestException(`${where}: үл мэдэх элемент`)
    for (const k of ['x', 'y', 'w']) if (typeof e[k] !== 'number' || !Number.isFinite(e[k])) throw new BadRequestException(`${where}: ${e.kind} байрлал буруу`)
    if (e.src != null && !URL_OK(e.src)) throw new BadRequestException(`${where}: зургийн холбоос буруу`)
  }
  const deco = Array.isArray(s.deco)
    ? s.deco.slice(0, 6).filter((d: any) => d && typeof d.shape === 'string').map((d: any) => ({
        id: String(d.id || '').slice(0, 40), shape: d.shape.slice(0, 40), c1: String(d.c1 || '#000000').slice(0, 20), c2: String(d.c2 || '#ffffff').slice(0, 20),
        op: Math.max(0.05, Math.min(1, Number(d.op) || 1)), flip: [0, 1, 2, 3].includes(d.flip) ? d.flip : 0,
      }))
    : []
  return { bg: s.bg || null, bgColor: typeof s.bgColor === 'string' ? s.bgColor.slice(0, 20) : '#ffffff', els: s.els, ...(deco.length ? { deco } : {}) }
}

export function cleanDesign(d: any) {
  if (!d || typeof d !== 'object') throw new BadRequestException('Загварын өгөгдөл хоосон')
  if (JSON.stringify(d).length > 200_000) throw new BadRequestException('Загварын өгөгдөл хэт том')
  const front = cleanSide(d.front, 'Нүүр тал')
  if (!front) throw new BadRequestException('Нүүр тал заавал байна')
  return { front, back: cleanSide(d.back, 'Ар тал') }
}

const COLS = 'id, code, name, category, industry, style, colors, tags, design, thumb_url, legacy_code, is_active, sort_order, created_at, updated_at'

@Injectable()
export class BizcardDesignsService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async list(all = false) {
    return this.ds.query(
      `SELECT ${COLS} FROM bizcard_designs ${all ? '' : 'WHERE is_active'} ORDER BY sort_order, created_at DESC LIMIT 1000`,
    )
  }

  async one(codeOrId: string, all = false) {
    const isUuid = /^[0-9a-f-]{36}$/i.test(codeOrId)
    const rows = await this.ds.query(
      `SELECT ${COLS} FROM bizcard_designs WHERE ${isUuid ? 'id = $1' : 'code = $1'} ${all ? '' : 'AND is_active'}`,
      [codeOrId],
    )
    if (!rows[0]) throw new NotFoundException('Загвар олдсонгүй')
    return rows[0]
  }

  private fields(b: DesignInput) {
    const out: Record<string, unknown> = {}
    if (b.name !== undefined) {
      const n = String(b.name || '').trim().slice(0, 120)
      if (!n) throw new BadRequestException('Нэр хоосон')
      out.name = n
    }
    if (b.category !== undefined) out.category = String(b.category || 'Энгийн').trim().slice(0, 60) || 'Энгийн'
    const slug = (v: unknown) => (v ? String(v).trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40) || null : null)
    if (b.industry !== undefined) out.industry = slug(b.industry)
    if (b.style !== undefined) out.style = slug(b.style)
    if (b.colors !== undefined) out.colors = (Array.isArray(b.colors) ? b.colors : []).map((c) => slug(c)).filter(Boolean).slice(0, 6)
    if (b.tags !== undefined) out.tags = (Array.isArray(b.tags) ? b.tags : []).map((t) => String(t).trim().slice(0, 40)).filter(Boolean).slice(0, 20)
    if (b.design !== undefined) out.design = JSON.stringify(cleanDesign(b.design))
    if (b.thumb_url !== undefined) {
      if (!URL_OK(b.thumb_url)) throw new BadRequestException('Зургийн холбоос буруу')
      out.thumb_url = b.thumb_url || null
    }
    if (b.legacy_code !== undefined) out.legacy_code = b.legacy_code ? String(b.legacy_code).trim().slice(0, 20) : null
    if (b.is_active !== undefined) out.is_active = !!b.is_active
    if (b.sort_order !== undefined) out.sort_order = Math.round(Number(b.sort_order) || 0)
    return out
  }

  async create(b: DesignInput, by: string | null) {
    if (!b.design) throw new BadRequestException('Загварын өгөгдөл хоосон')
    const f = this.fields({ name: b.name || 'Шинэ загвар', ...b })
    let code = String(b.code || '').trim().toUpperCase()
    if (code && !/^[A-Z0-9-]{3,40}$/.test(code)) throw new BadRequestException('Код зөвхөн латин үсэг, тоо, зураас')
    if (!code) {
      const [{ n }] = await this.ds.query(`SELECT count(*)::int + 1 AS n FROM bizcard_designs`)
      code = `BC-${String(n).padStart(4, '0')}`
      while ((await this.ds.query('SELECT 1 FROM bizcard_designs WHERE code = $1', [code])).length) code = `BC-${String(Number(code.slice(3)) + 1).padStart(4, '0')}`
    }
    const cols = ['code', 'created_by', ...Object.keys(f)]
    const vals = [code, by, ...Object.values(f)]
    const ph = cols.map((c, i) => (c === 'design' ? `$${i + 1}::jsonb` : `$${i + 1}`))
    try {
      const [row] = await this.ds.query(`INSERT INTO bizcard_designs (${cols.join(',')}) VALUES (${ph.join(',')}) RETURNING ${COLS}`, vals)
      return row
    } catch (e: any) {
      if (String(e?.message).includes('duplicate')) throw new BadRequestException(`${code} код давхардсан`)
      throw e
    }
  }

  async update(id: string, b: DesignInput) {
    const f = this.fields(b)
    if (!Object.keys(f).length) return this.one(id, true)
    const sets = Object.keys(f).map((c, i) => `${c} = $${i + 2}${c === 'design' ? '::jsonb' : ''}`)
    const rows = await this.ds.query(
      `UPDATE bizcard_designs SET ${sets.join(', ')}, updated_at = now() WHERE id = $1 RETURNING ${COLS}`,
      [id, ...Object.values(f)],
    )
    if (!rows[0]) throw new NotFoundException('Загвар олдсонгүй')
    return rows[0]
  }

  async remove(id: string) {
    await this.ds.query('DELETE FROM bizcard_designs WHERE id = $1', [id])
    return { ok: true }
  }
}
