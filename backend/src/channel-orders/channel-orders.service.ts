import { Injectable, Logger } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Order } from '../orders/entities/order.entity';
import { OrdersService } from '../orders/order.service';
import { Product } from '../products/product.entity';
import { CreateChannelOrderDto } from './channel-order.dto';

const TYPE_LABEL: Record<string, string> = {
  delivery: 'Хүргэлт',
  takeaway: 'Очиж авах',
  dine_in: 'Газар дээр',
  request: 'Хүсэлт',
  catering: 'Кэйтеринг',
  table: 'Цаг/ширээ',
  room: 'Өрөө',
};

/**
 * Гадны сувгийн (MenuGo, …) захиалгыг bizprint-ийн захиалгын нэг жагсаалтад оруулна.
 * Сувгийн сервер FLOW_API_TOKEN-оор дуудна; externalId-ээр давхардлыг хаана (idempotent).
 */
@Injectable()
export class ChannelOrdersService {
  private readonly log = new Logger(ChannelOrdersService.name);
  constructor(
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
    private readonly ordersService: OrdersService,
    private readonly moduleRef: ModuleRef,
  ) {}

  /** Сувагт (Yria г.м.) төлөгдсөн захиалгыг bizprint-ийн нэгдсэн «төлөгдсөн» замаар оруулна */
  private async applyPaid(orderId: string, dto: CreateChannelOrderDto) {
    if (dto.paymentStatus !== 'paid') return null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { PaymentService } = require('../payment/payment.service');
      const payments = this.moduleRef.get(PaymentService, { strict: false });
      return await payments.markOrderPaid(orderId, {
        method: (dto.paymentMethod || dto.source || 'channel').slice(0, 40),
        amount: dto.total,
        ref: dto.paymentRef || `${dto.source}-${dto.externalId}`,
        note: `${dto.source} сувгаар төлөгдсөн`,
        holdProduction:
          dto.productionHold === true && dto.productionReady !== true,
      });
    } catch (e) {
      this.log.error(
        `${dto.source} ${dto.externalId} төлбөр тэмдэглэж чадсангүй: ${(e as Error).message}`,
      );
      return null;
    }
  }

  private routing() {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const {
      VendorRoutingService,
    } = require('../orders/vendor-routing.service');
    return this.moduleRef.get(VendorRoutingService, { strict: false });
  }

  /**
   * Хэвлэлийн хаалт нээгдсэн (productionReady): эх файлыг мөрүүдэд хавсаргаад үйлдвэрт хуваарилна.
   * Файлыг төлбөр бүртгэхээс ӨМНӨ хавсаргана — «Баталгаажсан» event-ээр хуваарилагдахад файл нь хамт очно.
   */
  private async attachFiles(orderId: string, dto: CreateChannelOrderDto) {
    if (dto.productionReady !== true || !dto.artworkFiles?.length) return;
    try {
      await this.routing()?.attachArtworkFiles(orderId, dto.artworkFiles);
    } catch (e) {
      this.log.warn(
        `${dto.source} ${dto.externalId} эх файл хавсаргаж чадсангүй: ${(e as Error).message}`,
      );
    }
  }

  private async release(
    orderId: string,
    dto: CreateChannelOrderDto,
    routedBefore: boolean,
  ) {
    if (dto.productionReady !== true) return null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { PaymentService } = require('../payment/payment.service');
      const payments = this.moduleRef.get(PaymentService, { strict: false });
      return await payments.releaseProduction(orderId, dto.artworkFiles || [], {
        notifyIfRouted: routedBefore,
        allowUnpaid: dto.paymentTerms === 'contract',
      });
    } catch (e) {
      this.log.error(
        `${dto.source} ${dto.externalId} үйлдвэрт явуулж чадсангүй: ${(e as Error).message}`,
      );
      return null;
    }
  }

  private async routedAlready(orderId: string) {
    try {
      const r = await this.orders.manager.query(
        'SELECT COUNT(*)::int AS n FROM order_vendor_groups WHERE order_id = $1',
        [orderId],
      );
      return Number(r?.[0]?.n || 0) > 0;
    } catch {
      return false;
    }
  }

  async create(dto: CreateChannelOrderDto) {
    const existing = await this.orders
      .createQueryBuilder('o')
      .where(`o.options->>'channel' = :s AND o.options->>'external_id' = :e`, {
        s: dto.source,
        e: dto.externalId,
      })
      .getOne();
    if (existing) {
      const routedBefore = await this.routedAlready(existing.id);
      await this.attachFiles(existing.id, dto);
      const paid = await this.applyPaid(existing.id, dto);
      const released = await this.release(existing.id, dto, routedBefore);
      return {
        id: existing.id,
        duplicate: true,
        paid: !!(paid && (paid as any).ok),
        released: !!(released && (released as any).ok),
      };
    }

    const items = dto.items ?? [];
    const slugs = [
      ...new Set(
        items.map((i) => i.productSlug).filter((x): x is string => !!x),
      ),
    ];
    const prods = slugs.length
      ? await this.products
          .createQueryBuilder('p')
          .select(['p.id', 'p.slug'])
          .where('p.slug IN (:...s)', { s: slugs })
          .getMany()
      : [];
    const pid = new Map(prods.map((p) => [p.slug, p.id]));

    const qty = items.reduce((a, i) => a + i.quantity, 0) || 1;
    const sum = items.reduce((a, i) => a + i.totalPrice, 0);
    const total = Math.round(dto.total ?? sum);
    const type = dto.orderType || (items.length ? 'delivery' : 'request');
    const name = items.length
      ? items[0].name + (items.length > 1 ? ` +${items.length - 1}` : '')
      : `${TYPE_LABEL[type] || 'Хүсэлт'} (${dto.source})`;
    const lines = items.map(
      (i) =>
        `• ${i.name}${i.options?.length ? ` (${i.options.join(', ')})` : ''} × ${i.quantity} = ${i.totalPrice.toLocaleString('en-US')}₮${i.note ? ` — ${i.note}` : ''}`,
    );
    const notes = [
      `[${dto.source}${dto.venue ? ` · ${dto.venue}` : ''}] ${TYPE_LABEL[type] || type}${dto.externalNumber ? ` №${dto.externalNumber}` : ''}`,
      dto.deliveryAddress ? `Хаяг: ${dto.deliveryAddress}` : '',
      dto.note ? `Тэмдэглэл: ${dto.note}` : '',
      ...lines,
    ]
      .filter(Boolean)
      .join('\n');

    const saved = await this.ordersService.createOrder({
      customer_name: dto.customer?.name || null,
      customer_phone: dto.customer?.phone || null,
      product_id:
        items.length === 1 ? pid.get(items[0].productSlug || '') || null : null,
      product_name: name.slice(0, 250),
      quantity: qty,
      unit_price: items.length === 1 ? items[0].unitPrice : null,
      total_price: total,
      notes,
      payment_status: 'pending',
      payment_method: dto.source,
      options: {
        channel: dto.source,
        external_id: dto.externalId,
        external_number: dto.externalNumber || null,
        venue: dto.venue || null,
        order_type: type,
        delivery_address: dto.deliveryAddress || null,
        url: dto.url || null,
      },
      items: items.map((i) => ({
        product_id: pid.get(i.productSlug || '') || null,
        quantity: i.quantity,
        unit_price: i.unitPrice,
        total_price: i.totalPrice,
        product_name: [
          i.name,
          i.options?.length ? `(${i.options.join(', ')})` : '',
        ]
          .filter(Boolean)
          .join(' '),
      })),
    });
    this.log.log(
      `${dto.source} захиалга ${dto.externalId} → ${saved.id} (${total}₮)`,
    );
    await this.attachFiles(saved.id, dto);
    const paid = await this.applyPaid(saved.id, dto);
    const released = await this.release(saved.id, dto, false);
    return {
      id: saved.id,
      duplicate: false,
      paid: !!(paid && (paid as any).ok),
      released: !!(released && (released as any).ok),
    };
  }
}
