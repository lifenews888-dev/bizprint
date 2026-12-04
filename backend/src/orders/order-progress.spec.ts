import { OrderProgressService } from './order-progress.service'

function make(data: { items?: any[]; groups?: any[]; designs?: any[]; deliveries?: any[]; vendors?: any[] }) {
  const qb: any = { leftJoinAndSelect: () => qb, where: () => qb, getMany: async () => data.deliveries || [] }
  const svc = new OrderProgressService(
    {} as any,
    { find: jest.fn(async () => data.items || []) } as any,
    { find: jest.fn(async () => data.groups || []), manager: { getRepository: () => ({ find: async () => data.vendors || [] }) } } as any,
    { find: jest.fn(async () => data.designs || []) } as any,
    { createQueryBuilder: () => qb } as any,
  )
  return svc
}
const order = (o: any = {}) => ({ id: 'abcdef1234', status: 'confirmed', payment_status: 'unpaid', payment_method: 'qpay', total_price: 50000, created_at: new Date(), ...o })
const state = (p: any, key: string) => p.steps.find((s: any) => s.key === key)?.state

describe('order progress', () => {
  it('unpaid online order asks to pay', async () => {
    const p = await make({}).forOrder(order() as any, false)
    expect(state(p, 'payment')).toBe('active')
    expect(p.action?.kind).toBe('pay')
    expect(p.staff).toBeUndefined()
  })

  it('design waiting for approval → approve action, production waits', async () => {
    const p = await make({ designs: [{ id: 'd1', order_id: 'abcdef1234', status: 'under_review' }] })
      .forOrder(order({ payment_status: 'paid' }) as any, false)
    expect(state(p, 'payment')).toBe('done')
    expect(state(p, 'design')).toBe('active')
    expect(state(p, 'production')).toBe('waiting')
    expect(p.action).toMatchObject({ kind: 'approve_design', href: '/dashboard/customer/design/d1' })
  })

  it('split production shows ready parts; staff sees factory names', async () => {
    const p = await make({
      items: [{ id: 'i1', order_id: 'abcdef1234', vendor_group_id: 'g1' }, { id: 'i2', order_id: 'abcdef1234', vendor_group_id: 'g2' }, { id: 'i3', order_id: 'abcdef1234' }],
      groups: [{ id: 'g1', order_id: 'abcdef1234', vendor_id: 'v1', status: 'ready' }, { id: 'g2', order_id: 'abcdef1234', vendor_id: 'v2', status: 'in_production' }],
      vendors: [{ id: 'v1', company_name: 'Монлойс' }, { id: 'v2', company_name: 'Стар принт' }],
    }).forOrder(order({ payment_status: 'paid', status: 'in_production' }) as any, true)
    expect(state(p, 'production')).toBe('active')
    expect(p.steps.find((s) => s.key === 'production')?.detail).toBe('1/2 хэсэг бэлэн')
    expect(p.staff?.vendors.map((v) => v.name)).toEqual(['Монлойс', 'Стар принт'])
    expect(p.staff?.unrouted).toBe(1)
    // 1 үйлдвэрийн үнэ тогтоогүй → шимтгэл 15%-иар; санхүү «таамаг»
    expect(p.staff?.finance).toMatchObject({ revenue: 50000, vat: 4545, estimated: true })
  })

  it('cash order in production is not blocked on payment, delivered at the end', async () => {
    const p = await make({ deliveries: [{ id: 3, status: 'delivered', order: { id: 'abcdef1234' }, created_at: new Date() }] })
      .forOrder(order({ payment_method: 'cash', status: 'delivered' }) as any, false)
    expect(state(p, 'delivery')).toBe('done')
    expect(p.headline).toBe('Хүргэгдсэн')
    expect(p.action).toBeNull()
  })
})
