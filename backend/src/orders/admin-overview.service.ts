import { Injectable, Logger } from '@nestjs/common'
import { DataSource } from 'typeorm'

/**
 * Админы өдрийн тойм: «одоо хэн юуг хүлээж байна» — захиалга бүрийн дараагийн алхам гацсан газрууд.
 * Шалгалт бүр тусдаа SQL (нэг хүснэгт байхгүй ч бусад нь ажиллана), тус бүрээс эхний 6 захиалга.
 */

export type OverviewItem = { order_id: string; code: string; title: string; who: string | null; since: string | null; note?: string | null }
export type OverviewCheck = { key: string; label: string; hint: string; tone: 'red' | 'amber' | 'blue'; count: number; items: OverviewItem[]; href?: string }

const LIMIT = 6

const CHECKS: Array<{ key: string; label: string; hint: string; tone: OverviewCheck['tone']; href?: string; sql: string }> = [
  {
    key: 'awaiting_payment', tone: 'amber', label: 'Бэлэн / дансны төлбөр бүртгэх',
    hint: 'Үйлчлүүлэгчтэй холбогдож баталгаажуулаад «Төлбөр авсан» дарна',
    sql: `SELECT o.id, o.product_name AS title, o.customer_name AS who, o.created_at AS since, o.payment_method AS note
          FROM orders o
          WHERE o.status IN ('draft','quotation_sent','confirmed') AND COALESCE(o.payment_status,'') <> 'paid'
            AND (o.payment_method IN ('cash','bank','invoice') OR o.options->>'staff_confirm' = 'true')
          ORDER BY o.created_at`,
  },
  {
    key: 'unrouted', tone: 'red', label: 'Үйлдвэрт хуваарилагдаагүй', href: '/admin/vendor-routing',
    hint: 'Төрлийн дүрэм алга — «Үйлдвэрийн хуваарилалт»-д нэмэх эсвэл захиалга дээр «Үйлдвэрт хуваарилах»',
    sql: `SELECT o.id, o.product_name AS title, o.customer_name AS who, o.created_at AS since,
            (SELECT COUNT(*) FROM order_items i WHERE i.order_id::text = o.id::text AND i.vendor_group_id IS NULL)::text || ' мөр' AS note
          FROM orders o
          WHERE o.status IN ('confirmed','in_production','finishing')
            AND EXISTS (SELECT 1 FROM order_items i WHERE i.order_id::text = o.id::text AND i.vendor_group_id IS NULL)
          ORDER BY o.created_at`,
  },
  {
    key: 'vendor_not_accepted', tone: 'amber', label: 'Үйлдвэр 4+ цаг хүлээж аваагүй',
    hint: 'Үйлдвэрт залгаж сануулах',
    sql: `SELECT o.id, o.product_name AS title, v.company_name AS who, g.assigned_at AS since, NULL AS note
          FROM order_vendor_groups g
          JOIN orders o ON o.id::text = g.order_id::text
          LEFT JOIN vendors v ON v.id::text = g.vendor_id::text
          WHERE g.status = 'pending' AND g.assigned_at < now() - interval '4 hours' AND o.status <> 'cancelled'
          ORDER BY g.assigned_at`,
  },
  {
    key: 'overdue', tone: 'red', label: 'Хугацаа хэтэрсэн',
    hint: 'Үйлчлүүлэгчид мэдэгдэж, үйлдвэрийг шахах',
    sql: `SELECT o.id, o.product_name AS title, o.customer_name AS who, o.deadline AS since, NULL AS note
          FROM orders o
          WHERE o.deadline IS NOT NULL AND o.deadline < now()
            AND o.status NOT IN ('delivered','completed','cancelled','dispatched')
          ORDER BY o.deadline`,
  },
  {
    key: 'ready_to_dispatch', tone: 'blue', label: 'Бэлэн — хүргэлтэд гаргах',
    hint: 'Бүх үйлдвэр бэлэн. Захиалгыг «Хүргэлтэд гаргасан» болгомогц хүргэгч оноогдоно',
    sql: `SELECT o.id, o.product_name AS title, o.customer_name AS who, o.updated_at AS since, NULL AS note
          FROM orders o
          WHERE o.status = 'finishing'
          ORDER BY o.updated_at`,
  },
  {
    key: 'design_unclaimed', tone: 'amber', label: 'Загварын ажил дизайнер аваагүй', href: '/admin/design-requests',
    hint: 'Дизайнерт мэдэгдэх эсвэл админаас оноох',
    sql: `SELECT d.order_id AS id, d.product_name AS title, d.customer_name AS who, d.created_at AS since, NULL AS note
          FROM design_requests d
          WHERE d.status = 'pending' AND d.designer_id IS NULL
          ORDER BY d.created_at`,
  },
  {
    key: 'design_waiting_customer', tone: 'blue', label: 'Үйлчлүүлэгч загвар 2+ хоног батлаагүй',
    hint: 'Үйлчлүүлэгчид залгаж батлуулах',
    sql: `SELECT d.order_id AS id, d.product_name AS title, d.customer_name AS who, d.updated_at AS since, d.designer_name AS note
          FROM design_requests d
          WHERE d.status IN ('under_review','updated_version') AND d.updated_at < now() - interval '2 days'
          ORDER BY d.updated_at`,
  },
  {
    key: 'delivery_problem', tone: 'red', label: 'Хүргэлтийн асуудал',
    hint: 'Хүргэгчгүй эсвэл «Хүргэж чадсангүй» — шалтгааныг харж дахин оноох',
    sql: `SELECT o.id, o.product_name AS title, COALESCE(dl.courier_name, 'Хүргэгчгүй') AS who, dl.updated_at AS since, dl.note AS note
          FROM delivery dl
          JOIN orders o ON o.id::text = dl."orderId"::text
          WHERE dl.status IN ('failed','pending')
          ORDER BY dl.updated_at`,
  },
  {
    key: 'ebarimt_failed', tone: 'amber', label: 'И-баримт алдаатай', href: '/admin/ebarimt',
    hint: 'Алдааг харж «Илгээх» дарна',
    sql: `SELECT e.order_id AS id, NULL AS title, e.buyer_name AS who, e.updated_at AS since, e.error AS note
          FROM ebarimt_receipts e
          WHERE e.status = 'failed'
          ORDER BY e.updated_at`,
  },
  {
    key: 'supply_waiting', tone: 'amber', label: 'Нийлүүлэгч 24+ цаг хүлээж аваагүй', href: '/admin/supply',
    hint: 'Нийлүүлэгч, түрээслүүлэгчид залгаж сануулах эсвэл өөр түншээс захиалах',
    sql: `SELECT COALESCE(r.order_id, '') AS id, r.item_name || ' — ' || trim(to_char(r.qty, 'FM999999990.##')) || ' ' || r.unit AS title,
                 p.company_name AS who, r.created_at AS since, NULL AS note
          FROM supply_requests r JOIN supply_partners p ON p.id = r.partner_id
          WHERE r.status = 'requested' AND r.created_at < now() - interval '24 hours'
          ORDER BY r.created_at`,
  },
  {
    key: 'b2b_overdue', tone: 'red', label: 'Байгууллагын нэхэмжлэх хугацаа хэтэрсэн', href: '/admin/b2b',
    hint: 'Байгууллагатай холбогдож төлбөрийг авна — орсон бол «Төлбөр авсан» дарна',
    sql: `SELECT o.id, c.name AS title, o.customer_name AS who, o.created_at AS since, 'Дансаар' AS note
          FROM orders o JOIN b2b_companies c ON c.id::text = o.b2b_company_id
          WHERE o.payment_method = 'b2b_account' AND COALESCE(o.payment_status,'') <> 'paid' AND o.status NOT IN ('cancelled','draft')
            AND date_trunc('month', o.created_at + interval '8 hours') + interval '1 month' - interval '8 hours'
                + (CASE c."paymentTerms"::text WHEN 'net_15' THEN 15 WHEN 'net_30' THEN 30 WHEN 'net_60' THEN 60 ELSE 0 END) * interval '1 day' < now()
          ORDER BY o.created_at`,
  },
]

@Injectable()
export class AdminOverviewService {
  private readonly logger = new Logger(AdminOverviewService.name)
  constructor(private readonly ds: DataSource) {}

  async overview() {
    const checks = await Promise.all(CHECKS.map((c) => this.run(c)))
    const today = await this.ds.query(
      `SELECT COUNT(*)::int AS n, COALESCE(SUM(total_price),0)::numeric AS v FROM orders
       WHERE created_at >= date_trunc('day', now() AT TIME ZONE 'Asia/Ulaanbaatar') AT TIME ZONE 'Asia/Ulaanbaatar'`,
    ).catch(() => [{ n: 0, v: 0 }])
    return {
      today: { orders: Number(today[0]?.n) || 0, value: Number(today[0]?.v) || 0 },
      attention: checks.reduce((s, c) => s + c.count, 0),
      checks,
    }
  }

  private async run(c: (typeof CHECKS)[number]): Promise<OverviewCheck> {
    try {
      const rows: any[] = await this.ds.query(`SELECT * FROM (${c.sql}) q`)
      return {
        key: c.key, label: c.label, hint: c.hint, tone: c.tone, href: c.href, count: rows.length,
        items: rows.slice(0, LIMIT).map((r) => ({
          order_id: String(r.id || ''), code: String(r.id || '').slice(0, 8).toUpperCase(),
          title: r.title || 'Захиалга', who: r.who || null, since: r.since ? new Date(r.since).toISOString() : null,
          note: r.note != null ? String(r.note).slice(0, 160) : null,
        })),
      }
    } catch (e: any) {
      this.logger.warn(`overview ${c.key}: ${String(e?.message || e).slice(0, 160)}`)
      return { key: c.key, label: c.label, hint: c.hint, tone: c.tone, href: c.href, count: 0, items: [] }
    }
  }
}

export const OVERVIEW_CHECKS_SQL = CHECKS.map((c) => ({ key: c.key, sql: c.sql }))
