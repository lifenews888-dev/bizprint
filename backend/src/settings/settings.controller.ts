import { Controller, Get, Post, Body, Param, Delete, UseGuards } from '@nestjs/common';
import { SettingsService } from './settings.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../admin/admin.guard';

@Controller('settings')
export class SettingsController {
  constructor(private readonly service: SettingsService) {}

  // Хэрэглээгүй байсан бөгөөд бүх тохиргоог (үйлдвэрийн хуваарилалт гэх мэт) задалдаг байсан — админд хаав.
  // Сайтын нийтийн тохиргоо /cms/settings/public-аар явдаг.
  @Get('public')
  @UseGuards(JwtAuthGuard, AdminGuard)
  getPublic() {
    return this.service.getAll();
  }

  @Get()
  @UseGuards(JwtAuthGuard, AdminGuard)
  getAll() {
    return this.service.getAll();
  }

  @Post('bulk')
  @UseGuards(JwtAuthGuard, AdminGuard)
  bulkSet(@Body() data: Record<string, string>) {
    return this.service.bulkSet(data);
  }

  @Post()
  @UseGuards(JwtAuthGuard, AdminGuard)
  set(@Body() body: { key: string; value: string; type?: string; label?: string }) {
    return this.service.set(body.key, body.value, body.type, body.label);
  }

  @Delete(':key')
  @UseGuards(JwtAuthGuard, AdminGuard)
  delete(@Param('key') key: string) {
    return this.service.delete(key);
  }
}