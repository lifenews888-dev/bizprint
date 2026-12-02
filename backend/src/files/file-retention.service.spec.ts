import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { DELETED_MARK, FileRetentionService, RETENTION_DAYS, diskPath } from './file-retention.service'

/** Бүх тест зөвхөн түр хавтсанд ажиллана — жинхэнэ uploads хавтсанд хүрэхгүй. */
describe('FileRetentionService', () => {
  let root: string
  beforeEach(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), 'retention-')) })
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

  const put = (rel: string, ageDays: number) => {
    const abs = path.join(root, rel)
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, 'x')
    const t = new Date(Date.parse('2027-03-01T00:00:00Z') - ageDays * 86_400_000)
    fs.utimesSync(abs, t, t)
    return abs
  }

  it('60 хоног анхдагч', () => expect(RETENTION_DAYS).toBe(60))

  it('diskPath: зөвхөн uploads доторх зам', () => {
    expect(diskPath('/uploads/a.pdf', root)).toBe(path.join(root, 'a.pdf'))
    expect(diskPath('https://api.x.mn/uploads/print-files/b.pdf?x=1', root)).toBe(path.join(root, 'print-files', 'b.pdf'))
    expect(diskPath('/uploads/../.env', root)).toBeNull()
    expect(diskPath('/etc/passwd', root)).toBeNull()
  })

  it('дууссан захиалгын хуучин файлыг устгаж, бичлэгийг түүхэнд үлдээнэ; шинэ, бусад файлд хүрэхгүй', async () => {
    const orderFile = put('123-logo.pdf', 70)
    const oldCard = put('999-business-card-bc-1.pdf', 61)
    const newCard = put('998-business-card-bc-2.pdf', 10)
    const template = put('500-template.png', 400) // захиалгын бус файл — үлдэнэ
    const oldInq = put('inquiries/a.jpg', 90)
    const updates: any[] = []
    const qb: any = { innerJoin: () => qb, where: () => qb, andWhere: () => qb, take: () => qb, getMany: async () => [{ id: 'f1', path: '/uploads/123-logo.pdf', notes: null }] }
    const repo: any = { createQueryBuilder: () => qb, update: async (id: string, p: any) => updates.push([id, p]) }

    const r = await new FileRetentionService(repo).run(new Date('2027-03-01T00:00:00Z'), root)

    expect(r.orderFiles).toBe(1)
    expect(r.loose).toBe(2)
    expect(fs.existsSync(orderFile)).toBe(false)
    expect(fs.existsSync(oldCard)).toBe(false)
    expect(fs.existsSync(oldInq)).toBe(false)
    expect(fs.existsSync(newCard)).toBe(true)
    expect(fs.existsSync(template)).toBe(true)
    expect(updates[0][1].notes).toContain(DELETED_MARK)
  })
})
