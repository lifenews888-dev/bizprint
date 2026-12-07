import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import * as fs from 'fs'
import * as path from 'path'
import { printFileStorage, verifyPrintFile } from '../print-network/print-files'
import { Throttle } from '@nestjs/throttler'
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

  @Post('public/:slug/inquiries') @Throttle({ default: { limit: 5, ttl: 10 * 60 * 1000 } })
  inquire(@Param('slug') slug: string, @Body() dto: any) { return this.svc.publicInquiry(slug, dto) }

  /* Оролцогчийн нууц холбоос */
  @Get('contrib/:token') @Throttle({ default: { limit: 120, ttl: 60 * 1000 } })
  contribGet(@Param('token') t: string) { return this.svc.contribGet(t) }
  @Put('contrib/:token') @Throttle({ default: { limit: 120, ttl: 60 * 1000 } })
  contribSave(@Param('token') t: string, @Body() dto: any) { return this.svc.contribSave(t, dto) }
  @Post('contrib/:token/submit') @Throttle({ default: { limit: 10, ttl: 60 * 1000 } })
  contribSubmit(@Param('token') t: string, @Body() dto: any) { return this.svc.contribSave(t, dto, true) }
  @Post('contrib/:token/files') @Throttle({ default: { limit: 600, ttl: 60 * 60 * 1000 } })
  @UseInterceptors(FileInterceptor('file', {
    storage: printFileStorage,
    fileFilter: (_req: any, f: Express.Multer.File, cb: (e: Error | null, ok: boolean) => void) => cb(null, ['.png', '.jpg', '.jpeg'].includes(path.extname(f.originalname || '').toLowerCase())),
    limits: { fileSize: 15 * 1024 * 1024 },
  }))
  async contribFile(@Param('token') t: string, @UploadedFile() file: Express.Multer.File) {
    try { await this.svc.contribTokenOk(t) } catch (e) { if (file?.path) fs.rmSync(file.path, { force: true }); throw e }
    return verifyPrintFile(file)
  }

  @Post('public/:slug/events') @Throttle({ default: { limit: 60, ttl: 60 * 1000 } })
  track(@Param('slug') slug: string, @Body() dto: any) { return this.svc.track(slug, dto) }

  @Get('admin/all') @UseGuards(JwtAuthGuard, AdminGuard) all() { return this.svc.adminList() }

  @Get('inquiries') @UseGuards(JwtAuthGuard) inquiries(@Req() req: any, @Query('catalog') catalog?: string) { return this.svc.inquiries(req.user.id, catalog) }
  @Patch('inquiries/:id') @UseGuards(JwtAuthGuard) inquiryStatus(@Req() req: any, @Param('id') id: string, @Body() b: { status?: string }) {
    return this.svc.setInquiryStatus(req.user.id, id, String(b?.status || ''))
  }
  @Get(':id/contributors') @UseGuards(JwtAuthGuard) contributors(@Req() req: any, @Param('id') id: string) { return this.svc.contributors(req.user.id, id) }
  @Post(':id/contributors') @UseGuards(JwtAuthGuard) addContributors(@Req() req: any, @Param('id') id: string, @Body() dto: any) { return this.svc.addContributors(req.user.id, id, dto) }
  @Patch(':id/contributors/:cid') @UseGuards(JwtAuthGuard) review(@Req() req: any, @Param('id') id: string, @Param('cid') cid: string, @Body() dto: any) {
    return this.svc.reviewContributor(req.user.id, id, cid, dto)
  }
  @Get(':id/stats') @UseGuards(JwtAuthGuard) stats(@Req() req: any, @Param('id') id: string, @Query('days') days?: string) { return this.svc.stats(req.user.id, id, days) }
  @Post(':id/sheet') @UseGuards(JwtAuthGuard) sheet(@Req() req: any, @Param('id') id: string, @Body() b: { url?: string }) { return this.svc.sheetCsv(req.user.id, id, b?.url) }

  @Get() @UseGuards(JwtAuthGuard) mine(@Req() req: any) { return this.svc.mine(req.user.id) }
  @Post() @UseGuards(JwtAuthGuard) create(@Req() req: any, @Body() dto: any) { return this.svc.create(req.user.id, dto) }
  @Get(':id') @UseGuards(JwtAuthGuard) get(@Req() req: any, @Param('id') id: string) { return this.svc.get(req.user.id, id) }
  @Put(':id') @UseGuards(JwtAuthGuard) update(@Req() req: any, @Param('id') id: string, @Body() dto: any) { return this.svc.update(req.user.id, id, dto) }
  @Patch(':id/status') @UseGuards(JwtAuthGuard) status(@Req() req: any, @Param('id') id: string, @Body() b: { published?: boolean }) {
    return this.svc.setStatus(req.user.id, id, b?.published === true)
  }
  @Delete(':id') @UseGuards(JwtAuthGuard) remove(@Req() req: any, @Param('id') id: string) { return this.svc.remove(req.user.id, id) }
}
