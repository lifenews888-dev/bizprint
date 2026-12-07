import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Order } from '../orders/entities/order.entity';
import { OrdersModule } from '../orders/order.module';
import { Product } from '../products/product.entity';
import { ChannelOrdersController } from './channel-orders.controller';
import { ChannelOrdersService } from './channel-orders.service';

@Module({
  imports: [TypeOrmModule.forFeature([Order, Product]), OrdersModule],
  controllers: [ChannelOrdersController],
  providers: [ChannelOrdersService],
})
export class ChannelOrdersModule {}
