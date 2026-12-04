import { DesignJobsService } from './design-jobs.service'
import { DesignRequestsController } from './design-requests.controller'

function setup(opts: { order?: any; items?: any[]; existing?: any; affected?: number }) {
  const created: any[] = []
  const repo = {
    findOne: jest.fn(async () => opts.existing || null),
    update: jest.fn(async () => ({ affected: opts.affected ?? 1 })),
    find: jest.fn(async () => []),
  }
  const designs = {
    create: jest.fn(async (d: any) => { const x = { ...d, id: 'dr1' }; created.push(x); return x }),
    assign: jest.fn(async (id: string, uid: string, name: string) => ({ id, designer_id: uid, designer_name: name })),
  }
  const notify = { create: jest.fn().mockResolvedValue(undefined) }
  const svc = new DesignJobsService(
    repo as any,
    { findOne: jest.fn(async () => opts.order ?? { id: 'o1aaaaaaaa', status: 'confirmed', customer_id: 'c1', customer_email: 'c@x.mn' }) } as any,
    { find: jest.fn(async () => opts.items || []) } as any,
    { find: jest.fn(async () => [{ id: 'd1' }, { id: 'd2' }]), findOne: jest.fn(async () => ({ full_name: 'Болд' })) } as any,
    designs as any,
    { get: jest.fn(async () => '20000') } as any,
    notify as any,
    { on: jest.fn() } as any,
  )
  return { svc, created, designs, notify, repo }
}

const line = (mode: string, extra: any = {}) => ({ id: mode, quantity: 100, specs: { product_name: 'Нэрийн хуудас', description: '9×5 см', artwork: { mode, note: 'Лого төвд', ...extra } } })

describe('design jobs', () => {
  it('creates one job for «Загвар гаргуулах» lines and notifies designers', async () => {
    const { svc, created, notify } = setup({ items: [line('design'), line('ready')] })
    const dr = await svc.createForOrder('o1aaaaaaaa')
    expect(dr?.id).toBe('dr1')
    expect(created[0]).toMatchObject({ order_id: 'o1aaaaaaaa', customer_id: 'c1', design_fee: 20000, product_name: 'Нэрийн хуудас' })
    expect(created[0].requirements).toContain('Лого төвд')
    expect(notify.create).toHaveBeenCalledTimes(3) // 2 дизайнер + админ
  })

  it('skips orders without design lines, and never duplicates', async () => {
    expect(await setup({ items: [line('ready')] }).svc.createForOrder('o1')).toBeNull()
    const dup = setup({ items: [line('design')], existing: { id: 'old' } })
    expect((await dup.svc.createForOrder('o1'))?.id).toBe('old')
    expect(dup.designs.create).not.toHaveBeenCalled()
  })

  it('claim: only designers, only once', async () => {
    const ok = setup({})
    await expect(ok.svc.claim('dr1', { id: 'u1', role: 'customer' })).rejects.toThrow('дизайнер')
    await expect(ok.svc.claim('dr1', { id: 'u1', role: 'designer' })).resolves.toMatchObject({ designer_id: 'u1', designer_name: 'Болд' })
    const taken = setup({ affected: 0, existing: { id: 'dr1' } })
    await expect(taken.svc.claim('dr1', { id: 'u2', role: 'designer' })).rejects.toThrow('өөр дизайнер')
  })
})

describe('design request permissions', () => {
  const dr = { id: 'dr1', customer_id: 'cust', designer_id: 'des' }
  const svc: any = { findOne: jest.fn(async () => dr), approve: jest.fn(async () => 'approved'), submitVersion: jest.fn(async () => 'v'), update: jest.fn(), assign: jest.fn() }
  const ctrl = new DesignRequestsController(svc, {} as any)

  it('only the customer (or admin) approves', async () => {
    await expect(ctrl.approve('dr1', { user: { id: 'stranger', role: 'customer' } })).rejects.toThrow('эрхгүй')
    await expect(ctrl.approve('dr1', { user: { id: 'des', role: 'designer' } })).rejects.toThrow('эрхгүй')
    await expect(ctrl.approve('dr1', { user: { id: 'cust', role: 'customer' } })).resolves.toBe('approved')
    await expect(ctrl.approve('dr1', { user: { id: 'a', role: 'admin' } })).resolves.toBe('approved')
  })

  it('only the assigned designer uploads; only admin edits or assigns', async () => {
    await expect(ctrl.submitVersion('dr1', {}, { user: { id: 'other', role: 'designer' } })).rejects.toThrow('эрхгүй')
    await expect(ctrl.submitVersion('dr1', {}, { user: { id: 'des', role: 'designer' } })).resolves.toBe('v')
    expect(() => ctrl.update('dr1', { design_fee: 1 }, { user: { id: 'des', role: 'designer' } })).toThrow('админ')
    expect(() => ctrl.assign('dr1', {}, { user: { id: 'des', role: 'designer' } })).toThrow('админ')
  })
})
