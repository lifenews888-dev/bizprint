import { evaluateAccountOrder, monthRange, dueDate } from './b2b-account.service'

const company = { status: 'active', paymentTerms: 'net_30', creditLimit: 1_000_000, discountRate: 10 }
const buyer = { canPlaceOrder: true, monthlyBudget: 300_000 as number | null, requiresApproval: true, role: 'buyer' }

describe('B2B данс — захиалгын дүрэм', () => {
  it('хөнгөлөлтийг тооцож, батлалт шаардана', () => {
    const r = evaluateAccountOrder({ company, member: buyer, gross: 250_000, outstanding: 0, monthSpent: 0 })
    expect(r).toMatchObject({ discount: 25_000, net: 225_000, blocked: null, needsApproval: true })
  })
  it('менежер батлалтгүй', () => {
    const r = evaluateAccountOrder({ company, member: { ...buyer, role: 'manager' }, gross: 100_000, outstanding: 0, monthSpent: 0 })
    expect(r.needsApproval).toBe(false)
  })
  it('зээлийн үлдэгдэл хүрэлцэхгүй бол хаана', () => {
    const r = evaluateAccountOrder({ company, member: { ...buyer, monthlyBudget: null }, gross: 400_000, outstanding: 700_000, monthSpent: 0 })
    expect(r.blocked).toMatch(/Зээлийн үлдэгдэл/)
  })
  it('сарын төсөв хэтэрвэл хаана', () => {
    const r = evaluateAccountOrder({ company, member: buyer, gross: 100_000, outstanding: 0, monthSpent: 225_000 })
    expect(r.blocked).toMatch(/сарын төсөв/)
  })
  it('урьдчилж төлөх нөхцөлтэй, хүлээгдэж буй, хаагдсан байгууллага', () => {
    const m = { ...buyer, monthlyBudget: null }
    expect(evaluateAccountOrder({ company: { ...company, paymentTerms: 'prepaid' }, member: m, gross: 1, outstanding: 0, monthSpent: 0 }).blocked).toMatch(/нэхэмжлэхийн нөхцөл/)
    expect(evaluateAccountOrder({ company: { ...company, status: 'pending' }, member: m, gross: 1, outstanding: 0, monthSpent: 0 }).blocked).toMatch(/хянагдаж/)
    expect(evaluateAccountOrder({ company: { ...company, status: 'suspended' }, member: m, gross: 1, outstanding: 0, monthSpent: 0 }).blocked).toMatch(/хаагдсан/)
  })
  it('сар Улаанбаатарын цагаар, төлөх хугацаа дараа сарын 1 + нөхцөл', () => {
    const r = monthRange('2026-12')
    expect(r.from.toISOString()).toBe('2026-11-30T16:00:00.000Z')
    expect(r.to.toISOString()).toBe('2026-12-31T16:00:00.000Z')
    expect(dueDate('2026-12', 'net_15').toISOString()).toBe('2027-01-15T16:00:00.000Z')
  })
})
