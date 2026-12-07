import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { FlowTokenGuard } from '../flow-orders/flow-token.guard';
import { CreateChannelOrderDto } from './channel-order.dto';
import { ChannelOrdersService } from './channel-orders.service';

/** POST /api/flow/channel-orders — MenuGo зэрэг сувгийн захиалга (FLOW_API_TOKEN) */
@Controller('flow/channel-orders')
@UseGuards(FlowTokenGuard)
export class ChannelOrdersController {
  constructor(private readonly service: ChannelOrdersService) {}

  @Post()
  create(@Body() dto: CreateChannelOrderDto) {
    return this.service.create(dto);
  }
}
