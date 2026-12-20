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
  const bus = { on: jest.fn(), emit: jest.fn() }
  const svc = new VendorRoutingService(orders as any, items as any, groups as any, mail as any, bus as any, {} as any, { create: jest.fn().mockResolvedValue(undefined) } as any)
  return { svc, saved, orders, items, mail }
}

describe('vendor routing', () => {
  it('parses settings and drops junk', () => {
    expect(parseRouting('{"types":{"bizcard":"v1","x":5},"categories":{"flag":"v2"}}')).toEqual({ types: { bizcard: 'v1' }, categories: { flag: 'v2' }, cost_rates: {} })
    expect(parseRouting('nope')).toEqual({ types: {}, categories: {}, cost_rates: {} })
  })

  it('type rule beats category rule; unmapped lines stay manual', () => {
    const plan = planRouting([line('a', 'banner', 'banner'), line('b', 'xstand', 'banner'), line('c', 'mug', 'promo')] as any, {
      types: { xstand: 'star' },
      categories: { banner: 'omagun' },
      cost_rates: {},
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

describe('vendor group status', () => {
  function make(groupsList: any[], orderStatus = 'confirmed') {
    const state = { status: orderStatus }
    const groupRepo = {
      findOne: jest.fn(async ({ where }: any) => groupsList.find((g) => g.id === where.id) || null),
      find: jest.fn(async () => groupsList),
      update: jest.fn(async (id: string, patch: any) => Object.assign(groupsList.find((g) => g.id === id), patch)),
      manager: { getRepository: () => ({ findOne: jest.fn(async ({ where }: any) => ({ id: where.user_id === 'u-star' ? 'star' : 'other' })) }) },
    }
    const orders = { findOne: jest.fn(async () => ({ id: 'o1aaaaaaaa', status: state.status })) }
    const ordersService = { updateStatus: jest.fn(async (_id: string, s: string) => { state.status = s }) }
    const notify = { create: jest.fn().mockResolvedValue(undefined) }
    const svc = new VendorRoutingService(orders as any, {} as any, groupRepo as any, {} as any, { on: jest.fn() } as any, ordersService as any, notify as any)
    return { svc, state, ordersService, notify }
  }

  it('only the assigned factory, only step by step', async () => {
    const { svc } = make([{ id: 'g1', order_id: 'o1', vendor_id: 'star', status: 'pending' }])
    await expect(svc.setGroupStatus('u-other', 'g1', 'accepted')).rejects.toThrow('оноогдоогүй')
    await expect(svc.setGroupStatus('u-star', 'g1', 'ready')).rejects.toThrow('Дарааллаар')
    await expect(svc.setGroupStatus('u-star', 'g1', 'accepted')).resolves.toEqual({ id: 'g1', status: 'accepted' })
  })

  it('moves the order to production, then finishing when every factory is ready', async () => {
    const list = [
      { id: 'g1', order_id: 'o1', vendor_id: 'star', status: 'accepted' },
      { id: 'g2', order_id: 'o1', vendor_id: 'mloys', status: 'ready' },
    ]
    const { svc, state, notify } = make(list)
    await svc.setGroupStatus('u-star', 'g1', 'in_production')
    expect(state.status).toBe('in_production')
    await svc.setGroupStatus('u-star', 'g1', 'ready')
    expect(state.status).toBe('finishing')
    expect(notify.create).toHaveBeenCalledTimes(1)
  })
})

import { lineCost } from './vendor-routing.service'

describe('vendor cost', () => {
  it('per-type rate beats the factory commission; bad rates are dropped', () => {
    const r = parseRouting({ types: {}, categories: {}, cost_rates: { flagoutdoor: 70, bad: 140, zero: 0 } })
    expect(r.cost_rates).toEqual({ flagoutdoor: 70 })
    expect(lineCost({ total_price: 100000, specs: { catalog: { type: 'flagoutdoor' } } }, r, 15)).toBe(70000)
    expect(lineCost({ total_price: 100000, specs: { catalog: { type: 'banner' } } }, r, 20)).toBe(80000)
    expect(lineCost({ total_price: 100000, specs: {} }, r, null)).toBe(85000)
  })

  it('manual cost updates the pending factory commission, refuses once paid', async () => {
    const commission: any = { id: 'c1', status: 'pending' }
    const upd = jest.fn()
    const manager = {
      getRepository: (e: any) => e?.name === 'Vendor'
        ? { findOne: async () => ({ id: 'v1', user_id: 'u1' }) }
        : { findOne: async () => commission, update: upd },
    }
    const groups: any = { findOne: async () => ({ id: 'g1', order_id: 'o1', vendor_id: 'v1', subtotal: 200000 }), update: jest.fn(), manager }
    const svc = new VendorRoutingService({} as any, {} as any, groups, {} as any, { on: jest.fn() } as any, {} as any, {} as any)
    await expect(svc.setGroupCost('g1', 150000)).resolves.toEqual({ id: 'g1', cost_amount: 150000, margin: 50000 })
    expect(upd).toHaveBeenCalledWith('c1', { net_amount: 150000, commission_amount: 50000, commission_rate: 25 })
    commission.status = 'paid'
    await expect(svc.setGroupCost('g1', 140000)).rejects.toThrow('олгогдсон')
  })

  it('хэвлэлийн хаалттай (production_hold) захиалгыг хуваарилахгүй', async () => {
    const { svc, orders, mail, saved } = setup({ lines: [line('a', 'bizcard')], routing: { types: { bizcard: 'v1' } }, vendors: [{ id: 'v1', company_name: 'Монлойс', contact_email: 'm@x.mn' }] })
    orders.findOne.mockResolvedValue({ id: 'o1', status: 'confirmed', options: { production_hold: true } })
    expect(await svc.routeOrder('o1')).toMatchObject({ routed: 0, skipped: 'production_hold' })
    expect(saved).toHaveLength(0)
    expect(mail.sendVendorOrderAssigned).not.toHaveBeenCalled()
  })

  it('батлагдсан эх файлыг бүх мөрөнд «файл бэлэн» болгон хавсаргана, давхар url нэмэхгүй', async () => {
    const l = { ...line('a', 'bizcard'), specs: { ...line('a', 'bizcard').specs, artwork: { mode: 'chat', files: [{ url: 'https://x/1.pdf' }] } } }
    const { svc, items } = setup({ lines: [l], routing: {}, vendors: [] })
    await svc.attachArtworkFiles('o1', [{ url: 'https://x/1.pdf' }, { url: 'https://x/2.pdf', name: 'card.pdf' }, { url: 'http://insecure' } as any])
    const upd = items.update.mock.calls[0][1].specs.artwork
    expect(upd.mode).toBe('ready')
    expect(upd.files.map((f: any) => f.url)).toEqual(['https://x/1.pdf', 'https://x/2.pdf'])
  })
})
