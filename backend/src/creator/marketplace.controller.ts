import { Controller, Get, NotFoundException, Param } from '@nestjs/common'
import { CreatorService } from './creator.service'

/**
 * Нийтийн бүтээгчдийн зах (/marketplace, /creators/:id).
 * Зөвхөн батлагдсан (approved) бүтээгчийн нийтэд харагдах мэдээлэл — имэйл, утас гаргахгүй.
 */
@Controller('marketplace')
export class MarketplaceController {
  constructor(private readonly creators: CreatorService) {}

  @Get('creators')
  list() {
    return this.creators.publicCreators()
  }

  @Get('creators/:id')
  async one(@Param('id') id: string) {
    const c = await this.creators.publicCreator(id)
    if (!c) throw new NotFoundException('Бүтээгч олдсонгүй')
    return c
  }

  @Get('creators/:id/portfolio')
  async portfolio(@Param('id') id: string) {
    const rows = await this.creators.getCreatorPortfolio(id)
    return rows.map((r) => ({
      id: r.id,
      type: /video|reel|mp4/i.test(`${r.type} ${r.media_url}`) ? 'video' : 'image',
      url: r.media_url || r.after_url || r.gallery_urls?.[0] || '',
      title: r.title || '',
    }))
  }

  @Get('creators/:id/reviews')
  async reviews(@Param('id') id: string) {
    const rows = await this.creators.getCreatorRatings(id)
    return rows.filter((r) => r.review || r.overall).map((r) => ({
      id: r.id,
      author: r.customer_name || 'Захиалагч',
      rating: Number(r.overall) || 0,
      text: r.review || '',
      date: r.created_at ? new Date(r.created_at).toISOString().slice(0, 10) : '',
    }))
  }
}
