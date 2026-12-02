import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { SettingsService } from '../settings/settings.service'

const KEY = 'creator_settings'

/** Админ: бүтээгчдийн ерөнхий тохиргоо (зах дээр харуулах, шууд захиалах г.м.) — settings хүснэгтэд JSON-оор */
@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class CreatorSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('creator-settings')
  async get() {
    try { return JSON.parse((await this.settings.get(KEY)) || '{}') } catch { return {} }
  }

  @Put('creator-settings')
  async put(@Body() body: Record<string, unknown>) {
    const clean: Record<string, string | number | boolean> = {}
    for (const [k, v] of Object.entries(body || {}).slice(0, 40)) {
      if (!/^[a-zA-Z0-9_]{1,40}$/.test(k)) continue
      if (typeof v === 'boolean' || typeof v === 'number') clean[k] = v
      else if (typeof v === 'string') clean[k] = v.slice(0, 500)
    }
    await this.settings.set(KEY, JSON.stringify(clean), 'json', 'Бүтээгчийн тохиргоо')
    return clean
  }
}
