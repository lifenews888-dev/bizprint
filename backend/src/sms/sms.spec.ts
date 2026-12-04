import axios from 'axios'
import { buildSmsUrl, loadSmsConfig, normalizeMnPhone, SmsService } from './sms.service'
import { SmsNotifierService } from './sms-notifier.service'

jest.mock('axios')
const ax = axios as jest.Mocked<typeof axios>

describe('sms', () => {
  const env = process.env
  afterEach(() => { process.env = env; jest.resetAllMocks() })

  it('normalizes Mongolian mobiles and rejects others', () => {
    expect(normalizeMnPhone('+976 9911-2233')).toBe('99112233')
    expect(normalizeMnPhone('88001122')).toBe('88001122')
    expect(normalizeMnPhone('11-332211')).toBeNull()
    expect(normalizeMnPhone('')).toBeNull()
  })

  it('fills the provider URL template', () => {
    const cfg = loadSmsConfig({ SMS_MODE: 'http', SMS_URL: 'https://x/send?key={key}&from={from}&to={to}&text={text}', SMS_KEY: 'k 1', SMS_FROM: '7200' } as any)
    expect(buildSmsUrl(cfg, '99112233', 'Сайн уу')).toBe('https://x/send?key=k%201&from=7200&to=99112233&text=%D0%A1%D0%B0%D0%B9%D0%BD%20%D1%83%D1%83')
  })

  it('off mode logs without sending; duplicates skipped; live mode sends', async () => {
    const q = jest.fn().mockResolvedValueOnce([{ id: '1' }]).mockResolvedValueOnce([])
    const svc = new SmsService({ query: q } as any)
    process.env = { ...env, SMS_MODE: 'off' }
    expect(await svc.send('99112233', 'a', 'order_paid', 'o1')).toBe('off')
    expect(await svc.send('99112233', 'a', 'order_paid', 'o1')).toBe('skipped')
    expect(ax.get).not.toHaveBeenCalled()

    process.env = { ...env, SMS_MODE: 'http', SMS_URL: 'https://x/?to={to}&t={text}' }
    q.mockResolvedValue([{ id: '2' }])
    ax.get.mockResolvedValue({ status: 200, data: 'OK' } as any)
    expect(await svc.send('88001122', 'b', 'delivered', 'o2')).toBe('sent')
    expect(ax.get.mock.calls[0][0]).toBe('https://x/?to=88001122&t=b')
  })

  it('customer gets a short paid message with the order code', async () => {
    const send = jest.fn()
    const ds = { query: jest.fn().mockResolvedValue([{ id: 'abcdef1234', customer_phone: '99112233' }]) }
    const n = new SmsNotifierService({ send } as any, ds as any, { on: jest.fn() } as any, {} as any)
    await n.paid('abcdef1234')
    expect(send).toHaveBeenCalledWith('99112233', expect.stringContaining('#ABCDEF12 захиалгын төлбөр орлоо'), 'order_paid', 'abcdef1234')
  })
})
