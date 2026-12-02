import { Injectable, Logger } from '@nestjs/common'
import { Cron } from '@nestjs/schedule'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository } from 'typeorm'
import * as fs from 'fs'
import * as path from 'path'
import { File } from './file.entity'

/** Хэвлэлийн файл хадгалах хугацаа (хоног). Дизайны мэдээлэл (текст) захиалгад байнга үлдэнэ. */
export const RETENTION_DAYS = Math.max(7, Number(process.env.FILE_RETENTION_DAYS) || 60)
/** Захиалга дууссан (эсвэл цуцлагдсан) төлөвүүд — үйлдвэрт явж буй захиалгын файлд хүрэхгүй */
const DONE = ['delivered', 'completed', 'cancelled', 'dispatched']
export const DELETED_MARK = '[файл хадгалах хугацаа дууссан тул устгасан]'

const UPLOADS = path.join(process.cwd(), 'uploads')

/** /uploads/... замыг дискний бодит зам болгоно; uploads хавтсаас гарах замыг хүлээж авахгүй. */
export function diskPath(p: string, root = UPLOADS): string | null {
  const rel = String(p || '').replace(/^https?:\/\/[^/]+/, '').split('?')[0]
  if (!rel.startsWith('/uploads/')) return null
  const abs = path.resolve(root, '.' + rel.slice('/uploads'.length))
  return abs.startsWith(root + path.sep) ? abs : null
}

/**
 * Хэвлэлийн файлын хадгалалт: захиалга дууссанаас хойш RETENTION_DAYS хоногийн дараа файлыг устгана.
 * Файлын бичлэг (нэр, хэмжээ, хэн хуулсан) түүхэнд үлдэнэ. Хэрэглэгчид урьдчилан «татаж аваарай» гэж анхааруулна.
 */
@Injectable()
export class FileRetentionService {
  private readonly logger = new Logger(FileRetentionService.name)

  constructor(@InjectRepository(File) private readonly files: Repository<File>) {}

  @Cron('0 30 3 * * *') // өдөр бүр 03:30
  async nightly() {
    const r = await this.run().catch((e) => { this.logger.warn(`retention: ${e?.message}`); return null })
    if (r && (r.orderFiles || r.loose)) this.logger.log(`retention: захиалгын ${r.orderFiles}, бусад ${r.loose} файл устгав`)
  }

  /** root — тестэд түр хавтас өгнө; production-д uploads хавтас */
  async run(now = new Date(), root = UPLOADS) {
    const cutoff = new Date(now.getTime() - RETENTION_DAYS * 86_400_000)
    let orderFiles = 0
    let loose = 0

    // 1. Захиалгын файл: захиалга дууссан, файл 60+ хоногийн өмнө хуулагдсан
    const rows = await this.files.createQueryBuilder('f')
      .innerJoin('orders', 'o', 'o.id = f.order_id')
      .where('f.created_at < :cutoff', { cutoff })
      .andWhere('o.status IN (:...done)', { done: DONE })
      .andWhere(`coalesce(f.notes, '') NOT LIKE :mark`, { mark: `%${DELETED_MARK}%` })
      .take(500)
      .getMany()
    for (const f of rows) {
      const abs = diskPath(f.path, root)
      if (abs) { try { fs.unlinkSync(abs) } catch { /* аль хэдийн байхгүй */ } }
      await this.files.update(f.id, { notes: [f.notes, `${DELETED_MARK} ${now.toISOString().slice(0, 10)}`].filter(Boolean).join(' ') } as any)
      orderFiles++
    }

    // 2. Захиалгын бүртгэлгүй хэвлэлийн файл: нэрийн хуудасны PDF, үнийн саналын хавсралт, хэвлэлийн файлууд
    const sweep = (dir: string, match: (name: string) => boolean) => {
      let list: string[] = []
      try { list = fs.readdirSync(dir) } catch { return }
      for (const name of list) {
        if (!match(name)) continue
        const abs = path.join(dir, name)
        try {
          const st = fs.statSync(abs)
          if (st.isFile() && st.mtime < cutoff) { fs.unlinkSync(abs); loose++ }
        } catch { /* алгасна */ }
      }
    }
    sweep(root, (n) => /business-card-.*\.pdf$/i.test(n))
    sweep(path.join(root, 'inquiries'), () => true)
    sweep(path.join(root, 'print-files'), () => true)

    return { orderFiles, loose, cutoff: cutoff.toISOString() }
  }
}
