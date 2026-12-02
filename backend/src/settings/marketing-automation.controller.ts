import { Body, Controller, Get, Param, Patch, Put, UseGuards } from '@nestjs/common'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { AdminGuard } from '../admin/admin.guard'
import { SettingsService } from './settings.service'

const KEY = 'marketing_automation'
type Auto = { trigger?: string; channel?: string; message?: string; is_active?: boolean }

/**
 * Маркетингийн автомат мессежийн тохиргоо (идэвхтэй эсэх, суваг, мессеж).
 * Өмнө нь зөвхөн хөтөч дээр байж, хуудас дахин ачаалахад алга болдог байсан.
 */
@Controller('marketing/automation')
@UseGuards(JwtAuthGuard, AdminGuard)
export class MarketingAutomationController {
  constructor(private readonly settings: SettingsService) {}

  private async all(): Promise<Record<string, Auto>> {
    try { return JSON.parse((await this.settings.get(KEY)) || '{}') } catch { return {} }
  }

  private async save(key: string, patch: Auto) {
    if (!/^[a-z0-9_-]{1,60}$/i.test(key)) return {}
    const all = await this.all()
    const cur = all[key] || {}
    const next: Auto = {
      trigger: patch.trigger !== undefined ? String(patch.trigger).slice(0, 80) : cur.trigger,
      channel: patch.channel !== undefined ? String(patch.channel).slice(0, 20) : cur.channel,
      message: patch.message !== undefined ? String(patch.message).slice(0, 2000) : cur.message,
      is_active: patch.is_active !== undefined ? !!patch.is_active : !!cur.is_active,
    }
    all[key] = next
    await this.settings.set(KEY, JSON.stringify(all), 'json', 'Маркетингийн автомат мессеж')
    return next
  }

  @Get()
  list() { return this.all() }

  @Put(':key')
  put(@Param('key') key: string, @Body() body: Auto) { return this.save(key, body) }

  @Patch(':key')
  patch(@Param('key') key: string, @Body() body: Auto) { return this.save(key, body) }
}
