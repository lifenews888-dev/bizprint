import { BadRequestException } from '@nestjs/common'
import { DesignBriefsService, briefScope, detailsText, sanitizeDetails } from './design-briefs.service'

const makeRepo = () => {
  const saved: any[] = []
  const qb: any = {
    where: () => qb, andWhere: () => qb, orderBy: () => qb, limit: () => qb,
    getOne: async () => saved[saved.length - 1] || null,
  }
  return {
    saved,
    createQueryBuilder: () => qb,
    create: (x: any) => x,
    save: async (x: any) => { const r = { id: `id-${saved.length + 1}`, ...x }; saved.push(r); return r },
    findOne: async ({ where: { id } }: any) => saved.find((s) => s.id === id) || null,
  }
}

const file = (name: string) => ({ buffer: Buffer.from('x'), originalname: name } as Express.Multer.File)

describe('DesignBriefsService', () => {
  let repo: ReturnType<typeof makeRepo>
  let cloudinary: { uploadImage: jest.Mock }
  let mail: { sendGenericNotification: jest.Mock }
  let notifications: { create: jest.Mock }
  let svc: DesignBriefsService

  beforeEach(() => {
    repo = makeRepo()
    cloudinary = { uploadImage: jest.fn(async () => ({ url: 'https://cdn/x.png', publicId: 'p', width: 1, height: 1 })) }
    mail = { sendGenericNotification: jest.fn(async () => undefined) }
    notifications = { create: jest.fn(async () => ({})) }
    const jobs = { createFromBrief: jest.fn(async () => ({ id: 'dr-1' })) }
    svc = new DesignBriefsService(repo as any, notifications as any, mail as any, cloudinary as any, jobs as any)
  })

  const base = { name: 'Бат', phone: '9911-2233', product: 'Нэрийн хуудас' }

  it('шаардлагатай талбаргүй бол 400', async () => {
    await expect(svc.create(null, { ...base, name: '' }, {})).rejects.toBeInstanceOf(BadRequestException)
    await expect(svc.create(null, { ...base, phone: '123' }, {})).rejects.toBeInstanceOf(BadRequestException)
    await expect(svc.create(null, { ...base, product: '' }, {})).rejects.toBeInstanceOf(BadRequestException)
    await expect(svc.create(null, { ...base, email: 'bad' }, {})).rejects.toBeInstanceOf(BadRequestException)
  })

  it('multipart-аар ирсэн JSON талбаруудыг задлаж, цэвэрлэж хадгална', async () => {
    const res = await svc.create('user-1', {
      ...base,
      email: 'BAT@Example.MN',
      quantity: '500',
      deadline: '2026-12-10',
      liked_styles: JSON.stringify(['luxury', 'minimal', '<script>']),
      disliked_styles: JSON.stringify(['playful']),
      sliders: JSON.stringify({ classic_modern: 140, simple_rich: '30', unknown: 5 }),
      colors: JSON.stringify(['cool', '#FF6B00']),
    }, { logo: [file('logo.png')], refs: [file('a.jpg'), file('b.jpg')] })

    expect(res.code).toMatch(/^BR-\d{4}-0001$/)
    expect(res.files).toBe(3)
    const b = repo.saved[0]
    expect(b.customer_id).toBe('user-1')
    expect(b.email).toBe('bat@example.mn')
    expect(b.quantity).toBe(500)
    expect(b.deadline).toBe('2026-12-10')
    expect(b.liked_styles).toEqual(['luxury', 'minimal'])
    expect(b.disliked_styles).toEqual(['playful'])
    expect(b.sliders).toEqual({ classic_modern: 100, simple_rich: 30 })
    expect(b.colors).toEqual(['cool', '#FF6B00'])
    expect(b.files.map((f: any) => f.kind)).toEqual(['logo', 'reference', 'reference'])
    expect(b.status).toBe('new')
  })

  it('зураг хуулагдахгүй бол бриф хадгалагдаж, тоог нь буцаана', async () => {
    cloudinary.uploadImage.mockRejectedValueOnce(new Error('cloudinary down'))
    const res = await svc.create(null, base, { refs: [file('a.jpg'), file('b.jpg')] })
    expect(res.files).toBe(1)
    expect(res.files_failed).toBe(1)
    expect(repo.saved).toHaveLength(1)
  })

  it('дараалсан код үүсгэнэ', async () => {
    await svc.create(null, base, {})
    const second = await svc.create(null, base, {})
    expect(second.code).toMatch(/-0002$/)
  })

  it('буруу төлөв хүлээж авахгүй', async () => {
    const { id } = await svc.create(null, base, {})
    await expect(svc.update(id, { status: 'hacked' })).rejects.toBeInstanceOf(BadRequestException)
    const u = await svc.update(id, { status: 'contacted', admin_note: 'Утсаар ярьсан' })
    expect(u.status).toBe('contacted')
    expect(u.admin_note).toBe('Утсаар ярьсан')
  })

  it('эх бэлтгэлийн details хадгалж, scope-ийг тооцно', async () => {
    const details = { product_id: 'card', business: { company: 'Наран ХХК', phones: '9911-2233' }, answers: { sides: '2', people: [{ name: 'Бат', title: 'Захирал' }] }, 'bad key': 'x' }
    const r = await svc.create(null, { ...base, details: JSON.stringify(details) }, { photos: [file('old-card.jpg')] })
    expect(r.scope).toBe('free')
    const saved = repo.saved[0]
    expect(saved.details.business.company).toBe('Наран ХХК')
    expect(saved.details['bad key']).toBeUndefined()
    expect(saved.files).toEqual([{ url: 'https://cdn/x.png', name: 'old-card.jpg', kind: 'photo' }])
    const logo = await svc.create(null, { ...base, details: JSON.stringify({ product_id: 'logo' }) }, {})
    expect(logo.scope).toBe('quote')
  })

  it('briefScope: олон хуудас, зураглал → үнэ тохиролцоно', () => {
    expect(briefScope({ product_id: 'catalog', answers: { pages: '1-8' } })).toBe('free')
    expect(briefScope({ product_id: 'catalog', answers: { pages: '17-40' } })).toBe('quote')
    expect(briefScope({ product_id: 'flyer', answers: { extra: ['illustration'] } })).toBe('quote')
    expect(sanitizeDetails({ a: '', b: [] })).toBeUndefined()
    expect(detailsText({ business: { company: 'Наран' } })).toContain('Нэр: Наран')
  })
})
