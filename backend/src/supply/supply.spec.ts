import { canMove, requestTotal } from './supply.service'

describe('Нийлүүлэгч, түрээс — алхам ба дүн', () => {
  it('түнш: хүлээн авах/татгалзах → хүргэх; админ: цуцлах, төлөх', () => {
    expect(canMove('partner', 'requested', 'accepted')).toBe(true)
    expect(canMove('partner', 'requested', 'delivered')).toBe(false)
    expect(canMove('partner', 'accepted', 'delivered')).toBe(true)
    expect(canMove('partner', 'delivered', 'paid')).toBe(false)
    expect(canMove('admin', 'delivered', 'paid')).toBe(true)
    expect(canMove('admin', 'delivered', 'cancelled')).toBe(false)
    expect(canMove('admin', 'requested', 'cancelled')).toBe(true)
  })
  it('нийт дүн', () => {
    expect(requestTotal(1200, 850)).toBe(1_020_000)
    expect(requestTotal(2.5, 45000)).toBe(112_500)
    expect(() => requestTotal(0, 100)).toThrow()
    expect(() => requestTotal(5, -1)).toThrow()
  })
})
