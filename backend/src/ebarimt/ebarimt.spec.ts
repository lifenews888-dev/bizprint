import axios from 'axios'
import { buildReceiptPayload, reconcileLines, splitTax } from './ebarimt.payload'
import { loadEbarimtConfig, missingEbarimtConfig } from './ebarimt.config'
import { EbarimtService } from './ebarimt.service'

jest.mock('axios')
const ax = axios as jest.Mocked<typeof axios>

const LIVE = {
  EBARIMT_MODE: 'posapi', EBARIMT_POSAPI_URL: 'http://pos:7080/', EBARIMT_MERCHANT_TIN: '37900846788',
  EBARIMT_POS_NO: '10012345', EBARIMT_DISTRICT_CODE: '3502', EBARIMT_CLASSIFICATION_CODE: '8912110',
} as any

describe('ebarimt payload', () => {
  it('splits VAT out of VAT-inclusive prices', () => {
    expect(splitTax(110000, 0.1, 0)).toEqual({ vat: 10000, city: 0 })
  })

  it('reconciles lines to the paid total (delivery added, discount spread)', () => {
    expect(reconcileLines([{ name: 'A', qty: 1, total: 100000 }], 105000).map((l) => l.total)).toEqual([100000, 5000])
    const d = reconcileLines([{ name: 'A', qty: 1, total: 60000 }, { name: 'B', qty: 2, total: 40000 }], 90000)
    expect(d.reduce((s, l) => s + l.total, 0)).toBe(90000)
  })

  it('builds B2B receipt when company TIN present, card payment otherwise', () => {
    const cfg = loadEbarimtConfig(LIVE)
    const p = buildReceiptPayload({ lines: [{ name: 'Нэрийн хуудас', qty: 200, total: 55000 }], orderTotal: 55000, paymentMethod: 'bonum', buyer: { type: 'company', tin: '12345678901' }, cfg, billIdSuffix: '000001' })
    expect(p).toMatchObject({ type: 'B2B_RECEIPT', customerTin: '12345678901', totalAmount: 55000, totalVAT: 5000, posNo: '10012345', merchantTin: '37900846788' })
    expect(p.receipts[0].items[0]).toMatchObject({ qty: 200, unitPrice: 275, classificationCode: '8912110' })
    expect(p.payments[0]).toEqual({ code: 'PAYMENT_CARD', status: 'PAID', paidAmount: 55000 })
  })

  it('lists missing settings until fully configured', () => {
    expect(missingEbarimtConfig(loadEbarimtConfig({} as any))).toEqual(['EBARIMT_MODE=posapi'])
    expect(missingEbarimtConfig(loadEbarimtConfig({ EBARIMT_MODE: 'posapi' } as any))).toContain('EBARIMT_POS_NO')
    expect(missingEbarimtConfig(loadEbarimtConfig(LIVE))).toEqual([])
  })
})

describe('ebarimt service', () => {
  const env = process.env
  afterEach(() => { process.env = env; jest.resetAllMocks() })

  function make(order: any) {
    const rows: any[] = []
    const repo = {
      findOne: jest.fn(async () => null),
      create: (x: any) => ({ attempts: 0, ...x }),
      save: jest.fn(async (x: any) => { if (!x.id) x.id = 'r' + rows.length; if (!rows.includes(x)) rows.push(x); return x }),
    }
    const svc = new EbarimtService(repo as any, { findOne: jest.fn(async () => order) } as any,
      { find: jest.fn(async () => [{ quantity: 1, total_price: order.total_price, specs: { product_name: 'Туг' } }]) } as any, { on: jest.fn() } as any)
    return { svc, rows }
  }

  it('without the connection the receipt waits as pending (nothing sent)', async () => {
    process.env = { ...env, EBARIMT_MODE: 'off' }
    const { svc, rows } = make({ id: 'o1', total_price: 22000, options: {} })
    const r = await svc.issueForOrder('o1')
    expect(r?.status).toBe('pending')
    expect(ax.post).not.toHaveBeenCalled()
    expect(rows).toHaveLength(1)
  })

  it('with the connection it sends and stores ДДТД, lottery, QR', async () => {
    process.env = { ...env, ...LIVE }
    ax.post.mockResolvedValue({ data: { status: 'SUCCESS', id: '000123', lottery: 'AB 12345678', qrData: 'QR', date: '2026-12-04 13:00:00' } } as any)
    const { svc } = make({ id: 'o1', total_price: 22000, payment_method: 'cash', options: {} })
    const r = await svc.issueForOrder('o1')
    expect(ax.post.mock.calls[0][0]).toBe('http://pos:7080/rest/receipt')
    expect((ax.post.mock.calls[0][1] as any).payments[0].code).toBe('CASH')
    expect(r).toMatchObject({ status: 'sent', ddtd: '000123', lottery: 'AB 12345678', total_vat: 2000 })
  })
})
