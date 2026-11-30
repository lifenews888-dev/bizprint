import { BadRequestException } from '@nestjs/common'
import { DesignBriefsService } from './design-briefs.service'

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
    svc = new DesignBriefsService(repo as any, notifications as any, mail as any, cloudinary as any)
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
})
