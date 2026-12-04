import { DeliveryService } from './delivery.service'
import { DeliveryStatus } from './delivery.entity'

function make(d: any) {
  const repo = {
    findOne: jest.fn(async () => d),
    save: jest.fn(async (x: any) => x),
    find: jest.fn(async () => []),
  }
  const orderRepo = { update: jest.fn(async () => ({})) }
  const bus = { emit: jest.fn(), on: jest.fn() }
  const wallet = { credit: jest.fn(async () => ({})) }
  const svc = new DeliveryService(
    repo as any, orderRepo as any, {} as any, { sendDeliveryCompleted: jest.fn(async () => {}) } as any, wallet as any,
    { get: jest.fn(async () => null) } as any, { trigger: jest.fn() } as any, { notifyStatusChange: jest.fn() } as any,
    { create: jest.fn(async () => ({})) } as any, bus as any,
  )
  return { svc, orderRepo, bus, wallet }
}

describe('courier delivery steps', () => {
  it('only the assigned courier, only the next step', async () => {
    const { svc } = make({ id: 1, courier_id: 'c1', status: DeliveryStatus.ASSIGNED, order: { id: 'o1', status: 'dispatched' } })
    await expect(svc.updateStatusAs(1, DeliveryStatus.PICKED_UP, { id: 'c2', role: 'courier' })).rejects.toThrow('оноогдоогүй')
    await expect(svc.updateStatusAs(1, DeliveryStatus.DELIVERED, { id: 'c1', role: 'courier' })).rejects.toThrow('Дарааллаар')
    await expect(svc.updateStatusAs(1, DeliveryStatus.PICKED_UP, { id: 'c1', role: 'courier' })).resolves.toBeTruthy()
  })

  it('delivered → pays courier and marks the order delivered', async () => {
    const { svc, orderRepo, bus, wallet } = make({ id: 1, courier_id: 'c1', status: DeliveryStatus.ON_THE_WAY, order: { id: 'o1', status: 'dispatched', customer_id: 'u' } })
    await svc.updateStatusAs(1, DeliveryStatus.DELIVERED, { id: 'c1', role: 'courier' })
    expect(wallet.credit).toHaveBeenCalledWith('c1', 4500, 'delivery_fee', '1', expect.any(String))
    expect(orderRepo.update).toHaveBeenCalledWith('o1', expect.objectContaining({ status: 'delivered' }))
    expect(bus.emit).toHaveBeenCalledWith('order.status.updated', expect.objectContaining({ orderId: 'o1', status: 'delivered' }))
  })
})
