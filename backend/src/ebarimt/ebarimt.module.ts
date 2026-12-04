import { Module } from '@nestjs/common'
import { TypeOrmModule } from '@nestjs/typeorm'
import { EbarimtReceipt } from './ebarimt-receipt.entity'
import { EbarimtService } from './ebarimt.service'
import { EbarimtController } from './ebarimt.controller'
import { Order } from '../orders/entities/order.entity'
import { OrderItem } from '../orders/entities/order-item.entity'
import { OrdersModule } from '../orders/order.module'

@Module({
  imports: [TypeOrmModule.forFeature([EbarimtReceipt, Order, OrderItem]), OrdersModule],
  controllers: [EbarimtController],
  providers: [EbarimtService],
  exports: [EbarimtService],
})
export class EbarimtModule {}
