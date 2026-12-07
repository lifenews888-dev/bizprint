import { ChannelOrdersService } from './channel-orders.service';

describe('ChannelOrdersService', () => {
  const qb = (one: unknown) => ({
    where: () => qb(one),
    select: () => qb(one),
    getOne: async () => one,
    getMany: async () => [{ id: 'p1', slug: 'bizcard' }],
  });
  const make = (existing: unknown = null) => {
    const created: any[] = [];
    const svc = new ChannelOrdersService(
      { createQueryBuilder: () => qb(existing) } as any,
      { createQueryBuilder: () => qb(null) } as any,
      { createOrder: async (d: any) => (created.push(d), { id: 'o1' }) } as any,
    );
    return { svc, created };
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
    expect(r).toEqual({ id: 'o1', duplicate: false });
    const o = created[0];
    expect(o.total_price).toBe(160000);
    expect(o.quantity).toBe(201);
    expect(o.options).toMatchObject({ channel: 'menugo', external_id: 'abc', order_type: 'delivery' });
    expect(o.items[0]).toMatchObject({ product_id: 'p1', total_price: 110000 });
    expect(o.notes).toContain('Хаяг: БЗД');
  });

  it('давхар ирвэл шинээр үүсгэхгүй', async () => {
    const { svc, created } = make({ id: 'old' });
    expect(await svc.create({ source: 'menugo', externalId: 'abc', customer: {} } as any)).toEqual({ id: 'old', duplicate: true });
    expect(created).toHaveLength(0);
  });
});
