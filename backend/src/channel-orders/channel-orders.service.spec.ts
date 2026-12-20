import { ChannelOrdersService } from './channel-orders.service';

describe('ChannelOrdersService', () => {
  const qb = (one: unknown) => ({
    where: () => qb(one),
    select: () => qb(one),
    getOne: async () => one,
    getMany: async () => [{ id: 'p1', slug: 'bizcard' }],
  });
  const make = (
    existing: unknown = null,
    markOrderPaid: any = async () => ({ ok: true }),
  ) => {
    const created: any[] = [];
    const paidCalls: any[] = [];
    const svc = new ChannelOrdersService(
      { createQueryBuilder: () => qb(existing) } as any,
      { createQueryBuilder: () => qb(null) } as any,
      { createOrder: async (d: any) => (created.push(d), { id: 'o1' }) } as any,
      {
        get: () => ({
          markOrderPaid: async (id: string, o: any) => (
            paidCalls.push([id, o]),
            markOrderPaid(id, o)
          ),
        }),
      } as any,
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
        {
          productSlug: 'bizcard',
          name: 'Нэрийн хуудас',
          quantity: 200,
          unitPrice: 550,
          totalPrice: 110000,
          options: ['Бүрэлттэй'],
        },
        { name: 'Брошур', quantity: 1, unitPrice: 50000, totalPrice: 50000 },
      ],
    } as any);
    expect(r).toEqual({
      id: 'o1',
      duplicate: false,
      paid: false,
      released: false,
    });
    const o = created[0];
    expect(o.total_price).toBe(160000);
    expect(o.quantity).toBe(201);
    expect(o.options).toMatchObject({
      channel: 'menugo',
      external_id: 'abc',
      order_type: 'delivery',
    });
    expect(o.items[0]).toMatchObject({ product_id: 'p1', total_price: 110000 });
    expect(o.notes).toContain('Хаяг: БЗД');
  });

  it('давхар ирвэл шинээр үүсгэхгүй', async () => {
    const { svc, created } = make({ id: 'old' });
    expect(
      await svc.create({
        source: 'menugo',
        externalId: 'abc',
        customer: {},
      } as any),
    ).toEqual({ id: 'old', duplicate: true, paid: false, released: false });
    expect(created).toHaveLength(0);
  });

  it('сувагт төлөгдсөн бол markOrderPaid дуудна (шинэ болон давхар)', async () => {
    const a = make();
    const r = await a.svc.create({
      source: 'yria',
      externalId: '62',
      customer: {},
      total: 55000,
      paymentStatus: 'paid',
      paymentMethod: 'bonum',
      items: [
        {
          name: 'Нэрийн хуудас',
          quantity: 1,
          unitPrice: 55000,
          totalPrice: 55000,
        },
      ],
    } as any);
    expect(r).toEqual({
      id: 'o1',
      duplicate: false,
      paid: true,
      released: false,
    });
    expect(a.paidCalls[0][0]).toBe('o1');
    expect(a.paidCalls[0][1]).toMatchObject({ method: 'bonum', amount: 55000 });
    const b = make({ id: 'old' });
    expect(
      await b.svc.create({
        source: 'yria',
        externalId: '62',
        customer: {},
        paymentStatus: 'paid',
      } as any),
    ).toEqual({ id: 'old', duplicate: true, paid: true, released: false });
    expect(b.created).toHaveLength(0);
  });

  describe('хэвлэлийн хаалт (Yria print pipeline)', () => {
    const gated = (existing: unknown = null) => {
      const log: any[] = [];
      const svc = new ChannelOrdersService(
        {
          createQueryBuilder: () => qb(existing),
          manager: { query: async () => [{ n: 0 }] },
        } as any,
        { createQueryBuilder: () => qb(null) } as any,
        { createOrder: async () => ({ id: 'o1' }) } as any,
        {
          get: () => ({
            markOrderPaid: async (id: string, o: any) => (
              log.push(['paid', id, o.holdProduction]),
              { ok: true }
            ),
            releaseProduction: async (id: string, files: any[], o: any) => (
              log.push(['release', id, files.length, o]),
              { ok: true }
            ),
            attachArtworkFiles: async (id: string, files: any[]) => (
              log.push(['attach', id, files.length]),
              { updated: 1 }
            ),
          }),
        } as any,
      );
      return { svc, log };
    };
    const base = {
      source: 'yria',
      externalId: '62',
      customer: {},
      total: 55000,
      paymentStatus: 'paid',
      items: [
        {
          name: 'Нэрийн хуудас',
          quantity: 1,
          unitPrice: 55000,
          totalPrice: 55000,
        },
      ],
    };

    it('төлөгдсөн ч эх файл батлагдаагүй бол үйлдвэрт хуваарилахгүй (holdProduction)', async () => {
      const { svc, log } = gated();
      const r = await svc.create({ ...base, productionHold: true } as any);
      expect(r).toEqual({
        id: 'o1',
        duplicate: false,
        paid: true,
        released: false,
      });
      expect(log).toEqual([['paid', 'o1', true]]);
    });

    it('нээгдмэгц файлыг төлбөрөөс ӨМНӨ хавсаргаад үйлдвэрт явуулна', async () => {
      const { svc, log } = gated({ id: 'old' });
      const files = [
        {
          url: 'https://www.yria.mn/api/public/print-files/t',
          name: 'card.pdf',
        },
      ];
      const r = await svc.create({
        ...base,
        productionReady: true,
        artworkFiles: files,
      } as any);
      expect(r).toEqual({
        id: 'old',
        duplicate: true,
        paid: true,
        released: true,
      });
      expect(log.map((x) => x[0])).toEqual(['attach', 'paid', 'release']);
      expect(log[1][2]).toBe(false);
      expect(log[2][3]).toEqual({ notifyIfRouted: false, allowUnpaid: false });
    });

    it('гэрээт байгууллага: төлбөргүй ч явуулахыг зөвшөөрнө', async () => {
      const { svc, log } = gated({ id: 'old' });
      await svc.create({
        ...base,
        paymentStatus: 'pending',
        productionReady: true,
        paymentTerms: 'contract',
        artworkFiles: [],
      } as any);
      expect(log).toEqual([
        ['release', 'old', 0, { notifyIfRouted: false, allowUnpaid: true }],
      ]);
    });
  });
});
