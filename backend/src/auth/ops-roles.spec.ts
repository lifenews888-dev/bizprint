import { ForbiddenException } from '@nestjs/common'
import { OpsGuard, isOpsRole } from './ops-roles'

const ctx = (user: any) => ({ switchToHttp: () => ({ getRequest: () => ({ user }) }) }) as any

describe('OpsGuard — захиалга хянах эрх', () => {
  it('админ, супер админ, борлуулалтын менежер нэвтэрнэ', () => {
    for (const role of ['admin', 'superadmin', 'manager']) expect(new OpsGuard().canActivate(ctx({ role }))).toBe(true)
  })
  it('бусад үүрэг, нэвтрээгүй хэрэглэгч хандахгүй', () => {
    for (const role of ['customer', 'sales', 'vendor', 'designer']) expect(() => new OpsGuard().canActivate(ctx({ role }))).toThrow(ForbiddenException)
    expect(() => new OpsGuard().canActivate(ctx(undefined))).toThrow(ForbiddenException)
  })
  it('isOpsRole', () => {
    expect(isOpsRole('manager')).toBe(true)
    expect(isOpsRole('sales')).toBe(false)
    expect(isOpsRole(undefined)).toBe(false)
  })
})
