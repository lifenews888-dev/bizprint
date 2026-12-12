import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import { BRIEF_STATUSES, BriefFile, BriefScope, BriefStatus, DesignBrief } from './design-brief.entity'
import { NotificationService } from '../notifications/notification.service'
import { MailService } from '../mail/mail.service'
import { CloudinaryService } from '../cloudinary/cloudinary.service'
import { DesignJobsService } from '../design-requests/design-jobs.service'

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string))
const clip = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n)
const idList = (v: unknown, max = 20) =>
  (Array.isArray(v) ? v : []).map((x) => clip(x, 40)).filter((x) => /^[a-z0-9#_-]+$/i.test(x)).slice(0, max)
const parseJson = (v: unknown) => {
  if (typeof v !== 'string') return v
  try { return JSON.parse(v) } catch { return undefined }
}

export const SLIDER_KEYS = ['classic_modern', 'simple_rich', 'calm_bold'] as const

/** Эх бэлтгэлийн хариултыг цэвэрлэнэ: зөвхөн энгийн түлхүүр, богино текст, хязгаартай гүн/хэмжээ. */
export function sanitizeDetails(v: unknown, depth = 0): any {
  if (v == null) return undefined
  if (typeof v === 'string') return clip(v, 1500) || undefined
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined
  if (typeof v === 'boolean') return v
  if (depth >= 4) return undefined
  if (Array.isArray(v)) {
    const out = v.slice(0, 30).map((x) => sanitizeDetails(x, depth + 1)).filter((x) => x !== undefined)
    return out.length ? out : undefined
  }
  if (typeof v === 'object') {
    const out: Record<string, any> = {}
    for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, 40)) {
      if (!/^[a-z0-9_]{1,40}$/i.test(k)) continue
      const c = sanitizeDetails(x, depth + 1)
      if (c !== undefined) out[k] = c
    }
    return Object.keys(out).length ? out : undefined
  }
  return undefined
}

/**
 * Энгийн эх бэлтгэл үнэгүй. Лого шинээр бүтээх, 8-аас олон хуудастай каталог/ном,
 * зураглал (illustration) зэрэг олон цагийн ажилд үнэ тохиролцоно.
 */
export function briefScope(details: any): BriefScope {
  const a = details?.answers || {}
  if (details?.product_id === 'logo') return 'quote'
  if (['9-16', '17-40', '40+'].includes(String(a.pages || ''))) return 'quote'
  if (Array.isArray(a.extra) && a.extra.includes('illustration')) return 'quote'
  return 'free'
}

const LABELS: Record<string, string> = {
  business: 'Байгууллага', company: 'Нэр', field: 'Чиглэл', about: 'Юу хийдэг', phones: 'Утас', address: 'Хаяг',
  web: 'Вэб, сошиал', email: 'Имэйл', slogan: 'Уриа', answers: 'Хариулт', look: 'Харагдах байдал', when: 'Хугацаа',
  have_logo: 'Лого', people: 'Хүмүүс', name: 'Нэр', title: 'Албан тушаал', phone: 'Утас',
}
/** details-ийг имэйл/админд уншигдахаар мөр мөрөөр. */
export function detailsText(v: any, pad = ''): string {
  if (v == null) return ''
  if (typeof v !== 'object') return String(v)
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' ? `\n${pad}• ${detailsText(x, pad + '  ').trim()}` : String(x))).join(typeof v[0] === 'object' ? '' : ', ')
  return Object.entries(v).filter(([k]) => k !== 'product_id').map(([k, x]) => `\n${pad}${LABELS[k] || k}: ${detailsText(x, pad + '  ')}`).join('')
}

@Injectable()
export class DesignBriefsService {
  private readonly logger = new Logger(DesignBriefsService.name)

  constructor(
    @InjectRepository(DesignBrief) private repo: Repository<DesignBrief>,
    private readonly notifications: NotificationService,
    private readonly mail: MailService,
    private readonly cloudinary: CloudinaryService,
    private readonly jobs: DesignJobsService,
  ) {}

  private async nextCode(): Promise<string> {
    const prefix = `BR-${new Date().getFullYear()}-`
    const last = await this.repo.createQueryBuilder('b')
      .where('b.code LIKE :p', { p: `${prefix}%` })
      .orderBy('b.code', 'DESC').limit(1).getOne()
    const n = last ? Number(last.code.split('-').pop()) + 1 : 1
    return `${prefix}${String(n).padStart(4, '0')}`
  }

  /**
   * Нээлттэй бриф. body нь multipart-аар ирэх тул массив/объект талбарууд JSON string байж болно.
   * logo → files[kind=logo], refs → files[kind=reference]
   */
  async create(
    userId: string | null,
    body: any,
    uploads: { logo?: Express.Multer.File[]; refs?: Express.Multer.File[]; photos?: Express.Multer.File[] },
  ) {
    const name = clip(body?.name, 120)
    const phone = clip(body?.phone, 40)
    const email = clip(body?.email, 160).toLowerCase()
    const product = clip(body?.product, 80)
    if (!name) throw new BadRequestException('Нэрээ оруулна уу')
    if (phone.replace(/\D/g, '').length < 8) throw new BadRequestException('Утасны дугаараа зөв оруулна уу')
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('Имэйл хаяг буруу байна')
    if (!product) throw new BadRequestException('Юу хийлгэхээ сонгоно уу')

    const rawSliders = parseJson(body?.sliders)
    const sliders: Record<string, number> = {}
    for (const k of SLIDER_KEYS) {
      const v = Number(rawSliders?.[k])
      if (Number.isFinite(v)) sliders[k] = Math.min(100, Math.max(0, Math.round(v)))
    }
    const qty = Math.round(Number(body?.quantity))
    const deadline = String(body?.deadline || '')

    // Файлуудыг Cloudinary руу. Нэг файл бүтэлгүйтвэл бусдыг нь үргэлжлүүлнэ.
    const files: BriefFile[] = []
    let failed = 0
    const put = async (list: Express.Multer.File[] | undefined, kind: BriefFile['kind']) => {
      for (const f of list || []) {
        try {
          const r = await this.cloudinary.uploadImage(f.buffer, 'bizprint-briefs')
          files.push({ url: r.url, name: clip(f.originalname, 120), kind })
        } catch (e: any) {
          failed++
          this.logger.warn(`brief upload failed (${f.originalname}): ${e?.message}`)
        }
      }
    }
    await put(uploads.logo, 'logo')
    await put(uploads.refs, 'reference')
    await put(uploads.photos, 'photo')

    let details = sanitizeDetails(parseJson(body?.details)) || {}
    if (JSON.stringify(details).length > 40_000) details = {}

    const brief = await this.repo.save(this.repo.create({
      code: await this.nextCode(),
      customer_id: userId,
      name, phone,
      email: email || null,
      company: clip(body?.company, 160) || null,
      product,
      size: clip(body?.size, 120) || null,
      quantity: Number.isFinite(qty) && qty > 0 ? Math.min(qty, 10_000_000) : null,
      deadline: /^\d{4}-\d{2}-\d{2}$/.test(deadline) ? deadline : null,
      audience: clip(body?.audience, 1000) || null,
      liked_styles: idList(parseJson(body?.liked_styles)),
      disliked_styles: idList(parseJson(body?.disliked_styles)),
      sliders,
      colors: idList(parseJson(body?.colors), 12),
      text_content: clip(body?.text_content, 5000) || null,
      reference_links: clip(body?.reference_links, 2000) || null,
      notes: clip(body?.notes, 2000) || null,
      files,
      details,
      scope: briefScope(details),
      status: 'new',
    }))

    this.notify(brief).catch((e) => this.logger.warn(`brief notify: ${e?.message}`))
    // Энгийн эх бэлтгэл → шууд дизайнерын самбарт (дизайнер «Авах» дарна). Үнэ тохиролцох ажлыг админ илгээнэ.
    if (brief.scope === 'free') this.sendToDesign(brief.id).catch((e) => this.logger.warn(`brief → design job: ${e?.message}`))
    return { id: brief.id, code: brief.code, scope: brief.scope, files: files.length, files_failed: failed }
  }

  private async notify(b: DesignBrief) {
    await this.notifications.create({
      user_id: 'admin',
      type: 'order',
      title: b.scope === 'quote' ? '🎨 Эх бэлтгэл (үнэ тохиролцох)' : '🎨 Шинэ эх бэлтгэл',
      message: `${b.code} — ${b.product} · ${b.name} ${b.phone}`,
      data: { brief_id: b.id, code: b.code },
    }).catch(() => {})

    const ops = process.env.ORDERS_EMAIL || process.env.ADMIN_EMAIL
    if (ops) {
      const row = (k: string, v: unknown) => (v ? `<p><b>${k}:</b> ${esc(v)}</p>` : '')
      await this.mail.sendGenericNotification({
        to: ops, name: 'BizPrint баг', title: `Эх бэлтгэл ${b.code} — ${b.product}${b.scope === 'quote' ? ' · ҮНЭ ТОХИРОЛЦОХ' : ''}`,
        message: [
          `<p><b>${esc(b.name)}</b>${b.company ? ` · ${esc(b.company)}` : ''}<br><a href="tel:${esc(b.phone)}">${esc(b.phone)}</a>${b.email ? ` · ${esc(b.email)}` : ''}</p>`,
          row('Бүтээгдэхүүн', b.product), row('Хэмжээ', b.size), row('Тоо', b.quantity), row('Хугацаа', b.deadline),
          row('Таалагдсан стиль', b.liked_styles.join(', ')), row('Таалагдаагүй', b.disliked_styles.join(', ')),
          row('Өнгө', b.colors.join(', ')), row('Зориулалт', b.audience), row('Текст', b.text_content),
          row('Холбоос', b.reference_links), row('Тэмдэглэл', b.notes),
          b.details && Object.keys(b.details).length ? `<pre style="white-space:pre-wrap;font-family:inherit">${esc(detailsText(b.details).trim())}</pre>` : '',
          b.files.length ? `<p><b>Файл:</b> ${b.files.map((f) => `<a href="${esc(f.url)}">${esc(f.name || f.kind)}</a>`).join(', ')}</p>` : '',
          '<p>Админ → Дизайны бриф хэсгээс бүрэн харна уу.</p>',
        ].join(''),
      })
    }
    if (b.email) {
      await this.mail.sendGenericNotification({
        to: b.email, name: b.name, title: `Таны санааг хүлээн авлаа (${b.code})`,
        message: `<p>Баярлалаа! Таны «${esc(b.product)}»-ийн эх бэлтгэлийн захиалгыг хүлээн авлаа (${b.code}). Манай дизайнер ажлын 24 цагийн дотор холбогдож, эхний хувилбарыг танд харуулна.${b.scope === 'quote' ? ' Энэ ажил олон цаг шаардах тул үнийг тантай урьдчилан тохиролцоно.' : ' Энгийн эх бэлтгэл үнэгүй.'}</p><p>Яаралтай бол: 7200-0444 · info@bizprint.mn</p>`,
      })
    }
  }

  async list(status?: string, q?: string) {
    const qb = this.repo.createQueryBuilder('b').orderBy('b.created_at', 'DESC').limit(300)
    if (status && (BRIEF_STATUSES as readonly string[]).includes(status)) qb.andWhere('b.status = :status', { status })
    const term = clip(q, 80)
    if (term) qb.andWhere('(b.code ILIKE :t OR b.name ILIKE :t OR b.phone ILIKE :t OR b.company ILIKE :t OR b.product ILIKE :t)', { t: `%${term}%` })
    const [items, counts] = await Promise.all([
      qb.getMany(),
      this.repo.createQueryBuilder('b').select('b.status', 'status').addSelect('COUNT(*)::int', 'n').groupBy('b.status').getRawMany(),
    ])
    return { items, counts: Object.fromEntries(counts.map((c: any) => [c.status, c.n])) }
  }

  async findOne(id: string) {
    const b = await this.repo.findOne({ where: { id } })
    if (!b) throw new NotFoundException('Бриф олдсонгүй')
    return b
  }

  /** Дизайнерт текст болгох (админ талаас стилийн нэртэй текст ирж болно) */
  private briefText(b: DesignBrief) {
    return [
      `Бриф ${b.code} — ${b.product}`,
      [b.company, b.size, b.quantity && `${b.quantity}ш`, b.deadline && `хугацаа ${b.deadline}`].filter(Boolean).join(' · '),
      b.audience && `Зориулалт: ${b.audience}`,
      b.liked_styles.length ? `Таалагдсан стиль: ${b.liked_styles.join(', ')}` : '',
      b.disliked_styles.length ? `Таалагдаагүй: ${b.disliked_styles.join(', ')}` : '',
      b.colors.length ? `Өнгө: ${b.colors.join(', ')}` : '',
      b.text_content && `Текст:\n${b.text_content}`,
      b.reference_links && `Холбоос: ${b.reference_links}`,
      b.notes && `Тэмдэглэл: ${b.notes}`,
      b.details && Object.keys(b.details).length ? `Дэлгэрэнгүй:${detailsText(b.details)}` : '',
      b.files.length ? `Файл:\n${b.files.map((f) => `${f.kind}: ${f.url}`).join('\n')}` : '',
    ].filter(Boolean).join('\n')
  }

  /** Бриф → дизайнерын ажил (нэг л удаа). Давтан дуудахад өмнөхийг буцаана. */
  async sendToDesign(id: string, text?: string) {
    const b = await this.findOne(id)
    if (b.design_request_id) return b
    const dr = await this.jobs.createFromBrief({
      code: b.code, customer_id: b.customer_id, name: b.name, phone: b.phone, email: b.email,
      product: b.product, deadline: b.deadline, requirements: clip(text, 5000) || this.briefText(b),
    })
    await this.repo.update(b.id, { design_request_id: dr.id, ...(b.status === 'new' ? { status: 'contacted' as BriefStatus } : {}) })
    return this.findOne(id)
  }

  async update(id: string, body: any) {
    const b = await this.findOne(id)
    if (body?.status !== undefined) {
      if (!(BRIEF_STATUSES as readonly string[]).includes(body.status)) throw new BadRequestException('Төлөв буруу')
      b.status = body.status as BriefStatus
    }
    if (body?.admin_note !== undefined) b.admin_note = clip(body.admin_note, 2000) || null
    return this.repo.save(b)
  }
}
