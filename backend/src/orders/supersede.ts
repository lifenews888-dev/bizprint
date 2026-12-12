import { Repository } from 'typeorm'
import { Order, OrderStatus } from './entities/order.entity'

/** Давхардал гэж үзэх хугацааны цонх (ижил хэрэглэгч, ижил дүн, ижил тоо) */
const WINDOW_MS = 2 * 3600 * 1000

type Keep = Pick<Order, 'id' | 'customer_id' | 'total_price' | 'quantity' | 'created_at'> & { order_number?: string | null }

/**
 * Хэрэглэгч нэг захиалгаа дахин илгээх (төлбөр болсон эсэхэд эргэлзэх, файл нэмэх гэх мэт) үед хуучин ноорог
 * жагсаалтад давхардаж үлддэг байв. `keep`-ээс өмнө үүссэн, ижил дүн/тоотой, төлөгдөөгүй нооргуудыг цуцална.
 * Хүчинтэй карт/QPay нэхэмжлэхтэй (bonum + pending) нооргийг хөндөхгүй — хэрэглэгч тэрийгээ төлж магадгүй;
 * түүнийг нэхэмжлэх хугацаа дуусахад `supersedeExpired` цуцална.
 */
export async function supersedeDuplicateDrafts(repo: Repository<Order>, keep: Keep): Promise<string[]> {
  if (!keep?.customer_id || !keep.id) return []
  const t = new Date(keep.created_at || Date.now()).getTime()
  const rows = await repo.createQueryBuilder('o')
    .select(['o.id', 'o.notes'])
    .where('o.customer_id = :c', { c: keep.customer_id })
    .andWhere('o.id <> :id', { id: keep.id })
    .andWhere('o.status = :d', { d: OrderStatus.DRAFT })
    .andWhere(`o.payment_status IN ('pending', 'expired', 'failed')`)
    .andWhere(`NOT (o.payment_method = 'bonum' AND o.payment_status = 'pending')`)
    .andWhere('o.total_price = :tp', { tp: keep.total_price })
    .andWhere('o.quantity = :q', { q: keep.quantity })
    .andWhere('o.created_at >= :f AND o.created_at < :k', { f: new Date(t - WINDOW_MS), k: new Date(t) })
    .getMany()
  const ref = `#${String(keep.order_number || keep.id).slice(0, 8)}`
  for (const r of rows) {
    await repo.update(r.id, {
      status: OrderStatus.CANCELLED,
      notes: [r.notes, `Давхардсан ноорог — хэрэглэгч дахин захиалсан (${ref}), автоматаар цуцлав`].filter(Boolean).join(' · ').slice(0, 1000),
    } as any)
  }
  return rows.map((r) => r.id)
}

/** Нэхэмжлэхийн хугацаа дууссан ноорогт ард нь ижил шинэ захиалга байвал түүгээр солигдсон гэж цуцална */
export async function supersedeExpired(repo: Repository<Order>, expired: Keep): Promise<string[]> {
  if (!expired?.customer_id) return []
  const t = new Date(expired.created_at || Date.now()).getTime()
  const newer = await repo.createQueryBuilder('o')
    .where('o.customer_id = :c', { c: expired.customer_id })
    .andWhere('o.id <> :id', { id: expired.id })
    .andWhere('o.status <> :x', { x: OrderStatus.CANCELLED })
    .andWhere('o.total_price = :tp', { tp: expired.total_price })
    .andWhere('o.quantity = :q', { q: expired.quantity })
    .andWhere('o.created_at > :f AND o.created_at <= :to', { f: new Date(t), to: new Date(t + WINDOW_MS) })
    .orderBy('o.created_at', 'DESC')
    .getOne()
  return newer ? supersedeDuplicateDrafts(repo, newer) : []
}
