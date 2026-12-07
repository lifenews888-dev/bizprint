import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common'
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
    let set
    try { set = await this.svc.contribTokenOk(t) } catch (e) { if (file?.path) fs.rmSync(file.path, { force: true }); throw e }
    const out = verifyPrintFile(file)
    // Зургийн стандарт: урт тал нь хамгийн багадаа min_px (хэвлэлд ~300 dpi)
    const dim = imageSize(file.path)
    if (set.detailed && set.min_px && dim && Math.max(dim.w, dim.h) < Math.round(set.min_px * 0.6)) { // ирмэг тайрсан тул 60%
      fs.rmSync(file.path, { force: true })
      throw new BadRequestException(`Зургийн нягтрал бага байна (${dim.w}×${dim.h}px). Хамгийн багадаа ${set.min_px}px байх ёстой — эх зургаа илгээнэ үү`)
    }
    return { ...out, width: dim?.w, height: dim?.h }
  }

  /** Зураг таних (AI) — оролцогч */
  @Post('contrib/:token/vision') @Throttle({ default: { limit: 300, ttl: 60 * 60 * 1000 } })
  contribVision(@Param('token') t: string, @Body() dto: any) { return this.svc.visionContrib(t, dto) }

  @Post('contrib/:token/request') @Throttle({ default: { limit: 30, ttl: 60 * 60 * 1000 } })
  contribRequest(@Param('token') t: string, @Body() dto: any) { return this.svc.contribRequest(t, dto) }

  @Post('public/:slug/events') @Throttle({ default: { limit: 60, ttl: 60 * 1000 } })
  track(@Param('slug') slug: string, @Body() dto: any) { return this.svc.track(slug, dto) }

  /** Зураг таних (AI) — эзэн */
  @Post(':id/vision') @UseGuards(JwtAuthGuard) @Throttle({ default: { limit: 600, ttl: 60 * 60 * 1000 } })
  vision(@Req() req: any, @Param('id') id: string, @Body() dto: any) { return this.svc.visionOwner(req.user.id, id, dto) }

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

  @Post(':id/finalize') @UseGuards(JwtAuthGuard) finalize(@Req() req: any, @Param('id') id: string, @Body() dto: any) { return this.svc.finalize(req.user.id, id, dto) }
  @Post(':id/unfinalize') @UseGuards(JwtAuthGuard) unfinalize(@Req() req: any, @Param('id') id: string) { return this.svc.unfinalize(req.user.id, id) }
  @Post(':id/editions') @UseGuards(JwtAuthGuard) newEdition(@Req() req: any, @Param('id') id: string, @Body() dto: any) { return this.svc.newEdition(req.user.id, id, dto) }
  @Get(':id/editions') @UseGuards(JwtAuthGuard) editions(@Req() req: any, @Param('id') id: string) { return this.svc.editions(req.user.id, id) }
  @Post(':id/design-changes') @UseGuards(JwtAuthGuard) designChange(@Req() req: any, @Param('id') id: string, @Body() dto: any) { return this.svc.addDesignChange(req.user.id, id, dto) }

  @Get() @UseGuards(JwtAuthGuard) mine(@Req() req: any) { return this.svc.mine(req.user.id) }
  @Post() @UseGuards(JwtAuthGuard) create(@Req() req: any, @Body() dto: any) { return this.svc.create(req.user.id, dto) }
  @Get(':id') @UseGuards(JwtAuthGuard) get(@Req() req: any, @Param('id') id: string) { return this.svc.get(req.user.id, id) }
  @Put(':id') @UseGuards(JwtAuthGuard) update(@Req() req: any, @Param('id') id: string, @Body() dto: any) { return this.svc.update(req.user.id, id, dto) }
  @Patch(':id/status') @UseGuards(JwtAuthGuard) status(@Req() req: any, @Param('id') id: string, @Body() b: { published?: boolean }) {
    return this.svc.setStatus(req.user.id, id, b?.published === true)
  }
  @Delete(':id') @UseGuards(JwtAuthGuard) remove(@Req() req: any, @Param('id') id: string) { return this.svc.remove(req.user.id, id) }
}

/** PNG / JPEG зургийн хэмжээ (px) — нэмэлт сангүй, файлын толгойноос */
export function imageSize(file: string): { w: number; h: number } | null {
  try {
    const fd = fs.openSync(file, 'r')
    try {
      const head = Buffer.alloc(64 * 1024)
      const n = fs.readSync(fd, head, 0, head.length, 0)
      const b = head.subarray(0, n)
      if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
      if (b[0] === 0xff && b[1] === 0xd8) {
        let i = 2
        while (i + 9 < b.length) {
          if (b[i] !== 0xff) { i++; continue }
          const m = b[i + 1]
          if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) }
          i += 2 + b.readUInt16BE(i + 2)
        }
      }
      return null
    } finally { fs.closeSync(fd) }
  } catch { return null }
}
