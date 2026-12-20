import { PaymentService } from './payment.service'
import { BizEvent } from '../events/event-types'

/** markOrderPaid — бүх төлбөрийн замын нэгдсэн цэг (Bonum, бэлэн, данс, нэхэмжлэх) */
function make(order: any) {
  const state = { order: { ...order } }
  const orderRepo = {
    findOne: jest.fn(async () => ({ ...state.order })),
    update: jest.fn(async (_id: string, patch: any) => { Object.assign(state.order, patch) }),
  }
  const paymentRepo = {
    findOne: jest.fn(async () => null),
    create: jest.fn((x: any) => x),
    save: jest.fn(async (x: any) => ({ id: 'p1', ...x })),
  }
  const invoiceRepo = { findOne: jest.fn(async () => ({ id: 'inv1' })), create: jest.fn((x: any) => x), save: jest.fn(async (x: any) => x) }
  const mail = { sendOrderConfirmation: jest.fn(async () => undefined) }
  const notify = { create: jest.fn(async () => undefined) }
  const bus = { emit: jest.fn() }
  const prinity = { markPaid: jest.fn(async () => undefined) }
  const svc = new PaymentService(
    paymentRepo as any, invoiceRepo as any, orderRepo as any, mail as any, {} as any, notify as any, bus as any, {} as any, prinity as any, undefined,
  )
  return { svc, state, orderRepo, paymentRepo, mail, notify, bus, prinity }
}

const base = { id: '11111111-2222-3333-4444-555555555555', total_price: '55000.00', payment_status: 'pending', status: 'draft', customer_id: 'c1', customer_email: 'a@b.mn', customer_name: 'Бат', quantity: 1 }

describe('PaymentService.markOrderPaid', () => {
  it('бэлэн төлбөр: paid болгож, ORDER_PAID (комисс) event, имэйл, Prinity', async () => {
    const t = make(base)
    const r = await t.svc.markOrderPaid(base.id, { method: 'cash', actorId: 'admin1' })
    expect(r.ok).toBe(true)
    expect(t.state.order.payment_status).toBe('paid')
    expect(t.state.order.payment_method).toBe('cash')
    expect(t.bus.emit).toHaveBeenCalledWith(BizEvent.ORDER_PAID, expect.objectContaining({ orderId: base.id, amount: 55000 }))
    expect(t.mail.sendOrderConfirmation).toHaveBeenCalled()
    expect(t.prinity.markPaid).toHaveBeenCalledWith(base.id, expect.objectContaining({ method: 'cash', amount: 55000 }))
    expect(t.paymentRepo.save).toHaveBeenCalledWith(expect.objectContaining({ provider: 'cash', status: 'paid', amount: 55000 }))
  })

  it('Bonum: invoice_no-г хадгална', async () => {
    const t = make(base)
    await t.svc.markOrderPaid(base.id, { method: 'bonum', amount: 55000, ref: 'abc123' })
    expect(t.state.order.invoice_no).toBe('abc123')
  })

  it('дүн дутуу бол paid болгохгүй, event явуулахгүй', async () => {
    const t = make(base)
    const r = await t.svc.markOrderPaid(base.id, { method: 'bonum', amount: 10000, ref: 'x' })
    expect(r.ok).toBe(false)
    expect(t.state.order.payment_status).toBe('amount_mismatch')
    expect(t.bus.emit).not.toHaveBeenCalled()
  })

  it('аль хэдийн төлөгдсөн бол давтахгүй (комисс давхардахгүй)', async () => {
    const t = make({ ...base, payment_status: 'paid' })
    const r = await t.svc.markOrderPaid(base.id, { method: 'bonum', ref: 'x' })
    expect(r).toEqual(expect.objectContaining({ alreadyPaid: true }))
    expect(t.bus.emit).not.toHaveBeenCalled()
    expect(t.orderRepo.update).not.toHaveBeenCalled()
  })

  it('хэвлэлийн хаалт: төлбөрийг бүртгэнэ, гэхдээ Prinity/үйлдвэрт явуулахгүй; release дээр явуулна', async () => {
    const t = make(base)
    const r = await t.svc.markOrderPaid(base.id, { method: 'yria', holdProduction: true })
    expect(r.ok).toBe(true)
    expect(t.state.order.payment_status).toBe('paid')
    expect(t.state.order.options).toEqual({ production_hold: true })
    expect(t.prinity.markPaid).not.toHaveBeenCalled()
    const rel = await t.svc.releaseProduction(base.id, [])
    expect(rel).toMatchObject({ ok: true, wasHeld: true })
    expect(t.state.order.options.production_hold).toBeUndefined()
    expect(t.state.order.options.production_released_at).toBeTruthy()
    expect(t.prinity.markPaid).toHaveBeenCalledTimes(1)
  })

  it('release: төлөгдөөгүй бол (гэрээгүй) юу ч хийхгүй', async () => {
    const t = make(base)
    expect(await t.svc.releaseProduction(base.id, [])).toEqual({ ok: false, reason: 'not_paid' })
    expect((await t.svc.releaseProduction(base.id, [], { allowUnpaid: true })).ok).toBe(true)
    expect(t.prinity.markPaid).not.toHaveBeenCalled()
  })
})
