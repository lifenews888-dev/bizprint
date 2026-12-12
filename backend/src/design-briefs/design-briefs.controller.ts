import { BadRequestException, Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common'
import { FileFieldsInterceptor } from '@nestjs/platform-express'
import { Throttle, ThrottlerGuard } from '@nestjs/throttler'
import { memoryStorage } from 'multer'
import { DesignBriefsService } from './design-briefs.service'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'

@Controller('design-briefs')
export class DesignBriefsController {
  constructor(private readonly svc: DesignBriefsService) {}

  /** Нээлттэй: хэрэглэгч дизайны санаагаа илгээнэ (нэвтрэлт шаардахгүй). */
  @Post()
  @UseGuards(OptionalJwtAuthGuard, ThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @UseInterceptors(FileFieldsInterceptor([{ name: 'logo', maxCount: 1 }, { name: 'refs', maxCount: 6 }, { name: 'photos', maxCount: 6 }], {
    storage: memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (file.mimetype.startsWith('image/')) cb(null, true)
      else cb(new BadRequestException('Зөвхөн зураг (JPG, PNG, WEBP…) хавсаргана уу'), false)
    },
  }))
  create(
    @Body() body: any,
    @UploadedFiles() files: { logo?: Express.Multer.File[]; refs?: Express.Multer.File[]; photos?: Express.Multer.File[] },
    @Req() req: any,
  ) {
    return this.svc.create(req.user?.id || null, body, files || {})
  }

  @Get()
  @UseGuards(JwtAuthGuard, AdminGuard)
  list(@Query('status') status?: string, @Query('q') q?: string) {
    return this.svc.list(status, q)
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.svc.findOne(id)
  }

  /** Админ: брифийг дизайнерын самбарт илгээнэ (дизайнер авч, хувилбар илгээж, үйлчлүүлэгч батална) */
  @Post(':id/send-to-design')
  @UseGuards(JwtAuthGuard, AdminGuard)
  sendToDesign(@Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.svc.sendToDesign(id, typeof body?.text === 'string' ? body.text : undefined)
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, AdminGuard)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.svc.update(id, body)
  }
}
