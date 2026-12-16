import { ChannelOrdersService } from './channel-orders.service';

describe('ChannelOrdersService', () => {
  const qb = (one: unknown) => ({
    where: () => qb(one),
    select: () => qb(one),
    getOne: async () => one,
    getMany: async () => [{ id: 'p1', slug: 'bizcard' }],
  });
  const make = (existing: unknown = null, markOrderPaid: any = async () => ({ ok: true })) => {
    const created: any[] = [];
    const paidCalls: any[] = [];
    const svc = new ChannelOrdersService(
      { createQueryBuilder: () => qb(existing) } as any,
      { createQueryBuilder: () => qb(null) } as any,
      { createOrder: async (d: any) => (created.push(d), { id: 'o1' }) } as any,
      { get: () => ({ markOrderPaid: async (id: string, o: any) => (paidCalls.push([id, o]), markOrderPaid(id, o)) }) } as any,
    );
    return { svc, created, paidCalls };
  };

  it('сувгийн захиалгыг нэгдсэн захиалга болгоно', async () => {
    const { svc, created } = make();
    const r = await svc.create({
      source: 'menugo',
      externalId: 'abc',
      externalNumber: '12',
      venue: 'demo',
      orderType: 'delivery',
      customer: { name: 'Бат', phone: '99112233' },
      deliveryAddress: 'БЗД',
      items: [
        { productSlug: 'bizcard', name: 'Нэрийн хуудас', quantity: 200, unitPrice: 550, totalPrice: 110000, options: ['Бүрэлттэй'] },
        { name: 'Брошур', quantity: 1, unitPrice: 50000, totalPrice: 50000 },
      ],
    } as any);
    expect(r).toEqual({ id: 'o1', duplicate: false, paid: false });
    const o = created[0];
    expect(o.total_price).toBe(160000);
    expect(o.quantity).toBe(201);
    expect(o.options).toMatchObject({ channel: 'menugo', external_id: 'abc', order_type: 'delivery' });
    expect(o.items[0]).toMatchObject({ product_id: 'p1', total_price: 110000 });
    expect(o.notes).toContain('Хаяг: БЗД');
  });

  it('давхар ирвэл шинээр үүсгэхгүй', async () => {
    const { svc, created } = make({ id: 'old' });
    expect(await svc.create({ source: 'menugo', externalId: 'abc', customer: {} } as any)).toEqual({ id: 'old', duplicate: true, paid: false });
    expect(created).toHaveLength(0);
  });

  it('сувагт төлөгдсөн бол markOrderPaid дуудна (шинэ болон давхар)', async () => {
    const a = make();
    const r = await a.svc.create({ source: 'yria', externalId: '62', customer: {}, total: 55000, paymentStatus: 'paid', paymentMethod: 'bonum',
      items: [{ name: 'Нэрийн хуудас', quantity: 1, unitPrice: 55000, totalPrice: 55000 }] } as any);
    expect(r).toEqual({ id: 'o1', duplicate: false, paid: true });
    expect(a.paidCalls[0][0]).toBe('o1');
    expect(a.paidCalls[0][1]).toMatchObject({ method: 'bonum', amount: 55000 });
    const b = make({ id: 'old' });
    expect(await b.svc.create({ source: 'yria', externalId: '62', customer: {}, paymentStatus: 'paid' } as any)).toEqual({ id: 'old', duplicate: true, paid: true });
    expect(b.created).toHaveLength(0);
  });
});
