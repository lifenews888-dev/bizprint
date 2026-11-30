import { PrinityOrderClient } from './prinity-order.client';

describe('PrinityOrderClient.mirrorFlow', () => {
  const env = { ...process.env };
  afterEach(() => { process.env = { ...env }; jest.restoreAllMocks(); });

  it('чатын каталог захиалгыг мөр, хэмжээ, нэмэлттэй нь илгээнэ', async () => {
    process.env.PRINITY_ORDER_URL = 'https://prinity.test';
    process.env.PRINITY_ORDER_SECRET = 's3cret';
    const fetchMock = jest.spyOn(global, 'fetch' as any).mockResolvedValue({ ok: true } as any);
    await new PrinityOrderClient().mirrorFlow({
      id: '00000000-0000-4000-8000-000000000001', order_no: 'BP-123', source: 'yria', conversation_id: 'conv1',
      customer_name: 'Бат', customer_phone: '99112233', product: 'catalog', product_slug: 'flagoutdoor',
      quantity: 1, unit_price: 27500, amount: 69300, paid_amount: null,
      spec: { productName: 'Гадна туг', variantLabel: 'Нимгэн силк', widthM: 1, heightM: 0.5, extras: [{ label: 'Барьдаг иш', quantity: 1, total: 41800 }] },
    });
    const [url, init] = fetchMock.mock.calls[0] as any[];
    expect(url).toBe('https://prinity.test/hooks/bizprint/orders');
    expect(init.headers['x-bizprint-signature']).toMatch(/^t=\d+,v1=[0-9a-f]{64}$/);
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({ ext_id: '00000000-0000-4000-8000-000000000001', quote_no: 'BP-123', total: 69300, payment_status: 'unpaid' });
    expect(body.items).toEqual([
      expect.objectContaining({ name: 'Гадна туг — Нимгэн силк', line_total: 27500, width_mm: 1000, height_mm: 500 }),
      expect.objectContaining({ name: 'Барьдаг иш', line_total: 41800 }),
    ]);
    expect(body.notes).toContain('Чат (Яриа)');
  });
});
