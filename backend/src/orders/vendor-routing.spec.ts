import { VendorRoutingService, parseRouting, planRouting } from './vendor-routing.service'

const line = (id: string, type: string, cat = '', total = 100) => ({ id, order_id: 'o1', quantity: 2, total_price: total, specs: { product_name: id, catalog: { type, cat } } })

function setup(opts: { lines: any[]; routing: any; vendors: any[]; groups?: number }) {
  const saved: any[] = []
  const settingRepo = { findOne: jest.fn().mockResolvedValue({ id: 1, value: JSON.stringify(opts.routing) }) }
  const vendorRepo = { find: jest.fn().mockResolvedValue(opts.vendors) }
  const manager = { getRepository: (e: any) => (e.name === 'Setting' ? settingRepo : vendorRepo) }
  const orders = { findOne: jest.fn().mockResolvedValue({ id: 'o1', status: 'confirmed' }), update: jest.fn(), manager }
  const items = { find: jest.fn().mockResolvedValue(opts.lines), update: jest.fn() }
  const groups = {
    count: jest.fn().mockResolvedValue(opts.groups || 0),
    create: (x: any) => x,
    save: jest.fn(async (x: any) => { const g = { ...x, id: `g${saved.length + 1}` }; saved.push(g); return g }),
    manager,
  }
  const mail = { sendVendorOrderAssigned: jest.fn().mockResolvedValue(undefined) }
  const bus = { on: jest.fn() }
  const svc = new VendorRoutingService(orders as any, items as any, groups as any, mail as any, bus as any)
  return { svc, saved, orders, items, mail }
}

describe('vendor routing', () => {
  it('parses settings and drops junk', () => {
    expect(parseRouting('{"types":{"bizcard":"v1","x":5},"categories":{"flag":"v2"}}')).toEqual({ types: { bizcard: 'v1' }, categories: { flag: 'v2' } })
    expect(parseRouting('nope')).toEqual({ types: {}, categories: {} })
  })

  it('type rule beats category rule; unmapped lines stay manual', () => {
    const plan = planRouting([line('a', 'banner', 'banner'), line('b', 'xstand', 'banner'), line('c', 'mug', 'promo')] as any, {
      types: { xstand: 'star' },
      categories: { banner: 'omagun' },
    })
    expect(plan.byVendor.get('omagun')!.map((l) => l.id)).toEqual(['a'])
    expect(plan.byVendor.get('star')!.map((l) => l.id)).toEqual(['b'])
    expect(plan.unrouted.map((l) => l.id)).toEqual(['c'])
  })

  it('splits an order across factories and emails each', async () => {
    const { svc, saved, orders, items, mail } = setup({
      lines: [line('a', 'bizcard', 'business-card', 50), line('b', 'flagoutdoor', 'flag', 200)],
      routing: { types: { bizcard: 'mloys', flagoutdoor: 'star' }, categories: {} },
      vendors: [{ id: 'mloys', company_name: 'Монлойс', contact_email: 'm@x.mn' }, { id: 'star', company_name: 'Стар принт', contact_email: 's@x.mn' }],
    })
    const r = await svc.routeOrder('o1')
    expect(r).toEqual({ routed: 2, unrouted: 0, vendors: ['Монлойс', 'Стар принт'] })
    expect(saved.map((g) => [g.vendor_id, g.subtotal])).toEqual([['mloys', 50], ['star', 200]])
    expect(items.update).toHaveBeenCalledTimes(2)
    expect(orders.update).not.toHaveBeenCalled() // хоёр үйлдвэр → factory_id тавихгүй
    expect(mail.sendVendorOrderAssigned).toHaveBeenCalledTimes(2)
    expect(mail.sendVendorOrderAssigned.mock.calls[0][0].customerName).toBe('BizPrint')
  })

  it('single factory sets factory_id; second call is a no-op', async () => {
    const { svc, orders } = setup({
      lines: [line('a', 'banner', 'banner')],
      routing: { types: {}, categories: { banner: 'omagun' } },
      vendors: [{ id: 'omagun', company_name: 'Омагүн', contact_email: 'o@x.mn' }],
    })
    await svc.routeOrder('o1')
    expect(orders.update).toHaveBeenCalledWith('o1', { factory_id: 'omagun' })
    const again = setup({ lines: [], routing: {}, vendors: [], groups: 1 })
    expect((await again.svc.routeOrder('o1')).skipped).toBe('already_routed')
  })

  it('concurrent calls share one run', async () => {
    const { svc, saved } = setup({
      lines: [line('a', 'banner', 'banner')],
      routing: { types: { banner: 'omagun' }, categories: {} },
      vendors: [{ id: 'omagun', company_name: 'Омагүн' }],
    })
    await Promise.all([svc.routeOrder('o1'), svc.routeOrder('o1')])
    expect(saved).toHaveLength(1)
  })
})
