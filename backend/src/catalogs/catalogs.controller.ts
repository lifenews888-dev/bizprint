import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Req, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { CatalogsService } from './catalogs.service'

/**
 * /catalogs/public/:slug — нийтэлсэн каталог (нээлттэй)
 * /catalogs/*            — эзэн өөрийн каталогийг засна
 */
@Controller('catalogs')
export class CatalogsController {
  constructor(private readonly svc: CatalogsService) {}

  @Get('public/:slug') pub(@Param('slug') slug: string) { return this.svc.public(slug) }

  @Get('admin/all') @UseGuards(JwtAuthGuard, AdminGuard) all() { return this.svc.adminList() }

  @Get() @UseGuards(JwtAuthGuard) mine(@Req() req: any) { return this.svc.mine(req.user.id) }
  @Post() @UseGuards(JwtAuthGuard) create(@Req() req: any, @Body() dto: any) { return this.svc.create(req.user.id, dto) }
  @Get(':id') @UseGuards(JwtAuthGuard) get(@Req() req: any, @Param('id') id: string) { return this.svc.get(req.user.id, id) }
  @Put(':id') @UseGuards(JwtAuthGuard) update(@Req() req: any, @Param('id') id: string, @Body() dto: any) { return this.svc.update(req.user.id, id, dto) }
  @Patch(':id/status') @UseGuards(JwtAuthGuard) status(@Req() req: any, @Param('id') id: string, @Body() b: { published?: boolean }) {
    return this.svc.setStatus(req.user.id, id, b?.published === true)
  }
  @Delete(':id') @UseGuards(JwtAuthGuard) remove(@Req() req: any, @Param('id') id: string) { return this.svc.remove(req.user.id, id) }
}
