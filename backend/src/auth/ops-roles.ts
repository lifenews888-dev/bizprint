import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'

/**
 * Захиалга хянах эрхтэй үүргүүд: админ, супер админ, борлуулалтын менежер (`manager`).
 * Менежер захиалгыг харах, төлөв солих, төлбөр бүртгэх, үйлдвэр хуваарилах, эх файл хавсаргах,
 * үнийн санал хүсэлтийг шийдвэрлэх боломжтой. Хэрэглэгч, тохиргоо, үнэ, санхүүгийн тайлан,
 * хэтэвч, шимтгэл зэрэг админы бусад хэсэгт хандахгүй (тэдгээр нь AdminGuard-тай хэвээр).
 */
export const OPS_ROLES = ['admin', 'superadmin', 'manager'] as const
export const isOpsRole = (role?: string | null) => !!role && (OPS_ROLES as readonly string[]).includes(role)

@Injectable()
export class OpsGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context.switchToHttp().getRequest().user
    if (!user) throw new ForbiddenException('Нэвтрээгүй байна')
    if (!isOpsRole(user.role)) throw new ForbiddenException('Захиалга хянах эрх шаардлагатай (админ эсвэл борлуулалтын менежер)')
    return true
  }
}
