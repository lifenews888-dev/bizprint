import { Injectable, NotFoundException, BadRequestException, OnModuleInit, ForbiddenException } from '@nestjs/common';
import { Order } from '../orders/entities/order.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { SubscriptionPlan } from './entities/subscription-plan.entity';
import { UserSubscription } from './entities/user-subscription.entity';
import { SubscriptionAddon } from './entities/subscription-addon.entity';
import { UserAddon } from './entities/user-addon.entity';
import { ProductPricing } from './entities/product-pricing.entity';

@Injectable()
export class SubscriptionService implements OnModuleInit {
  constructor(
    @InjectRepository(SubscriptionPlan)
    private planRepo: Repository<SubscriptionPlan>,
    @InjectRepository(UserSubscription)
    private subRepo: Repository<UserSubscription>,
    @InjectRepository(SubscriptionAddon)
    private addonRepo: Repository<SubscriptionAddon>,
    @InjectRepository(UserAddon)
    private userAddonRepo: Repository<UserAddon>,
    @InjectRepository(ProductPricing)
    private pricingRepo: Repository<ProductPricing>,
    @InjectRepository(Order)
    private orderRepo: Repository<Order>,
  ) {}

  // ════════════════════════════════════
  //  PLANS
  // ════════════════════════════════════

  async getPlans() {
    return this.planRepo.find({
      where: { is_active: true },
      order: { sort_order: 'ASC' },
    });
  }

  /** Admin: all plans including inactive */
  async getAllPlans() {
    return this.planRepo.find({ order: { sort_order: 'ASC' } });
  }

  async getPlan(id: string) {
    const plan = await this.planRepo.findOne({ where: { id } });
    if (!plan) throw new NotFoundException('Багц олдсонгүй');
    return plan;
  }

  async createPlan(dto: Partial<SubscriptionPlan>) {
    return this.planRepo.save(this.planRepo.create(dto));
  }

  async updatePlan(id: string, dto: Partial<SubscriptionPlan>) {
    await this.planRepo.update(id, dto);
    return this.planRepo.findOne({ where: { id } });
  }

  async togglePlan(id: string) {
    const plan = await this.getPlan(id);
    plan.is_active = !plan.is_active;
    return this.planRepo.save(plan);
  }

  // ════════════════════════════════════
  //  USER SUBSCRIPTIONS
  // ════════════════════════════════════

  // ════════════════════════════════════
  //  SaaS ТӨЛБӨР — захиалга үүсгэж Bonum-оор төлүүлнэ (үйлдвэрт явахгүй)
  // ════════════════════════════════════

  /** Анхдагч багцууд: админд нэг ч багц байхгүй бол нэг удаа үүсгэнэ. Үнийг админаас засна. */
  async onModuleInit() {
    try {
      const n = await this.planRepo.count();
      if (n > 0) return;
      const base = { custom_domain: false, remove_branding: false, advanced_analytics: false, priority_support: false, ai_content_generation: false, team_members: false, max_team_members: 1, loyalty_enabled: true, qr_campaign_enabled: false, max_loyalty_campaigns: -1, max_storage_mb: 100, is_active: true }; // loyalty, кампани — үнэгүй (-1 = хязгааргүй)
      const plans: Partial<SubscriptionPlan>[] = [
        { ...base, slug: 'free', name: 'Үнэгүй', tier: 'free', description: 'Дэлгүүр, үнэ тооцоолох, захиалга, дизайн editor', price_monthly: 0, price_yearly: 0, max_digital_cards: 0, max_invitations: 0, max_product_qrs: 0, max_qr_codes: 0, sort_order: 1,
          features_list: [{ name: 'Хэвлэлийн захиалга, үнэ тооцоолох', included: true }, { name: 'Дизайн editor, захиалгын түүх', included: true }, { name: 'Дижитал нэрийн хуудас (QR)', included: false }, { name: 'Цахим урилга', included: false }, { name: 'QR код', included: false }] },
        { ...base, slug: 'basic', name: 'Basic', tier: 'basic', description: 'Жижиг бизнес, хувь хүнд', price_monthly: 29900, price_yearly: 299000, max_digital_cards: 1, max_invitations: 3, max_product_qrs: 10, max_qr_codes: 10, sort_order: 2,
          features_list: [{ name: 'Дижитал нэрийн хуудас (QR) — 1', included: true }, { name: 'Цахим урилга — 3', included: true }, { name: 'QR код — 10', included: true }, { name: 'Бүх үнэгүй боломж', included: true }] },
        { ...base, slug: 'pro', name: 'Pro', tier: 'pro', description: 'Өсөж буй бизнест', price_monthly: 79900, price_yearly: 799000, max_digital_cards: 10, max_invitations: 20, max_product_qrs: 100, max_qr_codes: 100, is_popular: true, priority_support: true, sort_order: 3,
          features_list: [{ name: 'Дижитал нэрийн хуудас (QR) — 10', included: true }, { name: 'Цахим урилга — 20', included: true }, { name: 'QR код — 100', included: true }, { name: 'Тэргүүн ээлжийн тусламж', included: true }] },
        { ...base, slug: 'business', name: 'Байгууллага', tier: 'business', description: 'Том байгууллагад — үнэ тохиролцоогоор', price_monthly: 0, price_yearly: 0, max_digital_cards: 500, max_invitations: 500, max_product_qrs: 5000, max_qr_codes: 5000, remove_branding: true, priority_support: true, team_members: true, max_team_members: 50, sort_order: 4,
          features_list: [{ name: 'Хязгаар тохиролцоогоор', included: true }, { name: 'Брэндгүй', included: true }, { name: 'Багийн гишүүд', included: true }] },
      ];
      for (const p of plans) await this.planRepo.save(this.planRepo.create(p as any));
    } catch { /* хүснэгт бэлэн биш бол алгасна */ }
  }

  private planPrice(plan: SubscriptionPlan, cycle: 'monthly' | 'yearly') {
    return Math.round(Number(cycle === 'yearly' ? plan.price_yearly : plan.price_monthly) || 0);
  }

  /** Төлбөртэй багц: захиалга (ноорог) үүсгэж төлбөрийн хуудасны холбоосыг буцаана. Үнэгүй багц: шууд идэвхжүүлнэ. */
  async startPlanCheckout(userId: string, planId: string, cycleIn: string) {
    const cycle: 'monthly' | 'yearly' = cycleIn === 'yearly' ? 'yearly' : 'monthly';
    const plan = await this.getPlan(planId);
    if (!plan.is_active) throw new BadRequestException('Энэ багц идэвхгүй байна');
    const price = this.planPrice(plan, cycle);
    if (plan.tier === 'free') return { activated: true, subscription: await this.subscribe(userId, plan.id, cycle, 'free') };
    if (!(price > 0)) throw new BadRequestException('Энэ багцын үнийг тохиролцоогоор — 7200-0444 утсаар холбогдоно уу');
    const user: any = (await this.orderRepo.manager.query('SELECT full_name, email, phone FROM users WHERE id = $1', [userId]).catch(() => []))[0] || {};
    const name = `BizPrint ${plan.name} багц — ${cycle === 'yearly' ? 'жилийн' : 'сарын'} эрх`;
    const order: any = await this.orderRepo.save(this.orderRepo.create({
      customer_id: userId,
      customer_name: user.full_name || null,
      customer_email: user.email || null,
      customer_phone: user.phone || null,
      product_name: name,
      quantity: 1,
      unit_price: price,
      total_price: price,
      status: 'draft',
      payment_status: 'pending',
      options: { kind: 'saas_subscription', plan_id: plan.id, plan_slug: plan.slug, billing_cycle: cycle, no_production: true },
      notes: 'SaaS багцын эрх (хэвлэлгүй, үйлдвэрт явахгүй)',
    } as any) as any);
    const pay_url = `/checkout/pay?orderId=${order.id}&amount=${price}&desc=${encodeURIComponent(name)}`;
    return { order_id: order.id, amount: price, description: name, pay_url };
  }

  /** Сунгах: одоогийн (эсвэл сүүлийн) багцаар шинэ төлбөр үүсгэнэ. */
  async startRenewCheckout(userId: string) {
    const sub = await this.subRepo.findOne({ where: { user_id: userId }, order: { created_at: 'DESC' } });
    if (!sub) throw new BadRequestException('Эрх олдсонгүй');
    return this.startPlanCheckout(userId, sub.plan_id, sub.billing_cycle as any);
  }

  /** Төлөгдсөн SaaS захиалгыг шалгаж эрхийг идэвхжүүлнэ / сунгана (давхар идэвхжүүлэхгүй). */
  async syncPaidPlans(userId: string): Promise<number> {
    const rows: any[] = await this.orderRepo.createQueryBuilder('o')
      .where('o.customer_id = :uid', { uid: userId })
      .andWhere(`o.options ->> 'kind' = 'saas_subscription'`)
      .andWhere(`o.payment_status = 'paid'`)
      .andWhere(`coalesce(o.options ->> 'activated_at', '') = ''`)
      .orderBy('o.created_at', 'ASC')
      .getMany()
      .catch(() => [] as any[]);
    for (const o of rows) {
      const opt = o.options || {};
      const cur = await this.subRepo.findOne({ where: { user_id: userId, status: 'active' as any }, order: { created_at: 'DESC' } });
      if (cur && cur.plan_id === opt.plan_id && cur.expires_at > new Date()) {
        // Ижил багцыг сунгана
        const ms = opt.billing_cycle === 'yearly' ? 365 * 86400000 : 30 * 86400000;
        cur.expires_at = new Date(new Date(cur.expires_at).getTime() + ms);
        cur.payment_id = o.id;
        await this.subRepo.save(cur);
      } else {
        await this.subscribe(userId, opt.plan_id, opt.billing_cycle === 'yearly' ? 'yearly' : 'monthly', o.id);
      }
      await this.orderRepo.update(o.id, { status: 'completed', options: { ...opt, activated_at: new Date().toISOString() } } as any).catch(() =>
        this.orderRepo.update(o.id, { options: { ...opt, activated_at: new Date().toISOString() } } as any));
    }
    return rows.length;
  }

  async getCurrentSubscription(userId: string) {
    await this.syncPaidPlans(userId).catch(() => 0);
    // Хугацаа дууссан эрхийг идэвхгүй болгоно
    await this.subRepo.createQueryBuilder().update().set({ status: 'expired' as any })
      .where('user_id = :uid AND status = :st AND expires_at < now()', { uid: userId, st: 'active' }).execute().catch(() => null);
    const sub = await this.subRepo.findOne({
      where: { user_id: userId, status: 'active' as any },
      relations: ['plan'],
      order: { created_at: 'DESC' },
    });
    if (!sub) {
      // Return free tier info
      const freePlan = await this.planRepo.findOne({ where: { tier: 'free' as any } });
      return { plan: freePlan, status: 'free', is_free: true };
    }
    const days_left = Math.max(0, Math.ceil((sub.expires_at.getTime() - Date.now()) / 86400000));
    return { ...sub, days_left, is_free: false };
  }

  async subscribe(userId: string, planId: string, billingCycle: 'monthly' | 'yearly', paymentId?: string) {
    const plan = await this.getPlan(planId);

    // Cancel existing active subscription
    await this.subRepo.update(
      { user_id: userId, status: 'active' as any },
      { status: 'cancelled' as any, cancelled_at: new Date() },
    );

    const now = new Date();
    const durationMs = billingCycle === 'yearly' ? 365 * 86400000 : 30 * 86400000;
    const amount = billingCycle === 'yearly' ? Number(plan.price_yearly) : Number(plan.price_monthly);

    const sub = this.subRepo.create({
      user_id: userId,
      plan_id: planId,
      status: 'active',
      billing_cycle: billingCycle,
      amount_paid: amount,
      starts_at: now,
      expires_at: new Date(now.getTime() + durationMs),
      payment_id: paymentId,
    });
    return this.subRepo.save(sub);
  }

  async cancel(userId: string, reason?: string) {
    const sub = await this.subRepo.findOne({
      where: { user_id: userId, status: 'active' as any },
    });
    if (!sub) throw new BadRequestException('Идэвхтэй эрх олдсонгүй');
    sub.status = 'cancelled';
    sub.cancelled_at = new Date();
    sub.cancel_reason = reason;
    sub.auto_renew = false;
    return this.subRepo.save(sub);
  }

  async renew(userId: string, paymentId?: string) {
    const sub = await this.subRepo.findOne({
      where: { user_id: userId },
      relations: ['plan'],
      order: { created_at: 'DESC' },
    });
    if (!sub) throw new BadRequestException('Эрх олдсонгүй');

    const now = new Date();
    const startFrom = sub.expires_at > now ? sub.expires_at : now;
    const durationMs = sub.billing_cycle === 'yearly' ? 365 * 86400000 : 30 * 86400000;
    const amount = sub.billing_cycle === 'yearly' ? Number(sub.plan.price_yearly) : Number(sub.plan.price_monthly);

    sub.status = 'active';
    sub.starts_at = startFrom;
    sub.expires_at = new Date(startFrom.getTime() + durationMs);
    sub.amount_paid = amount;
    sub.payment_id = paymentId;
    sub.renewal_count += 1;
    sub.cancelled_at = null;
    return this.subRepo.save(sub);
  }

  // ════════════════════════════════════
  //  FEATURE GATING
  // ════════════════════════════════════

  async getUserLimits(userId: string) {
    const sub = await this.getCurrentSubscription(userId);
    const plan = sub.plan || (sub as any);
    if (!plan) {
      return {
        tier: 'free', max_digital_cards: 1, max_invitations: 0,
        max_product_qrs: 0, max_qr_codes: 5, max_storage_mb: 50,
        max_loyalty_campaigns: -1,
        custom_domain: false, remove_branding: false, advanced_analytics: false,
        ai_content_generation: false, loyalty_enabled: false, qr_campaign_enabled: false,
      };
    }
    return {
      tier: plan.tier,
      max_digital_cards: plan.max_digital_cards,
      max_invitations: plan.max_invitations,
      max_product_qrs: plan.max_product_qrs,
      max_qr_codes: plan.max_qr_codes,
      max_storage_mb: plan.max_storage_mb,
      max_loyalty_campaigns: plan.max_loyalty_campaigns ?? 0,
      custom_domain: plan.custom_domain,
      remove_branding: plan.remove_branding,
      advanced_analytics: plan.advanced_analytics,
      ai_content_generation: plan.ai_content_generation,
      loyalty_enabled: plan.loyalty_enabled ?? false,
      qr_campaign_enabled: plan.qr_campaign_enabled ?? false,
    };
  }

  async checkLimit(userId: string, feature: string, currentCount: number): Promise<boolean> {
    const limits = await this.getUserLimits(userId);
    const limitKey = `max_${feature}` as keyof typeof limits;
    const max = limits[limitKey];
    if (typeof max !== 'number') return true;
    return currentCount < max;
  }

  // ════════════════════════════════════
  //  AUTO-ASSIGN FREE PLAN
  // ════════════════════════════════════

  async autoAssignFree(userId: string) {
    // Check if user already has a subscription
    const existing = await this.subRepo.findOne({
      where: { user_id: userId, status: 'active' as any },
    });
    if (existing) return existing;

    const freePlan = await this.planRepo.findOne({ where: { tier: 'free' as any } });
    if (!freePlan) return null;

    const now = new Date();
    const sub = this.subRepo.create({
      user_id: userId,
      plan_id: freePlan.id,
      status: 'active',
      billing_cycle: 'monthly',
      amount_paid: 0,
      starts_at: now,
      expires_at: new Date(now.getTime() + 365 * 10 * 86400000), // 10 years for free
    });
    return this.subRepo.save(sub);
  }

  // ════════════════════════════════════
  //  ADD-ONS
  // ════════════════════════════════════

  async getAddons() {
    return this.addonRepo.find({
      where: { is_active: true },
      order: { sort_order: 'ASC' },
    });
  }

  async getUserAddons(userId: string) {
    return this.userAddonRepo.find({
      where: { user_id: userId, is_active: true },
      relations: ['addon'],
      order: { purchased_at: 'DESC' },
    });
  }

  async purchaseAddon(userId: string, addonId: string, paymentId?: string) {
    // Төлбөргүйгээр нэмэлт идэвхжүүлэхгүй — админ гараар (payment_id = 'admin:...') эсвэл дараагийн шатанд Bonum-оор
    if (!String(paymentId || '').startsWith('admin:')) throw new ForbiddenException('Нэмэлт эрхийг 7200-0444 утсаар захиална уу');
    const addon = await this.addonRepo.findOne({ where: { id: addonId, is_active: true } });
    if (!addon) throw new NotFoundException('Нэмэлт олдсонгүй');

    // Get current subscription for linking
    const sub = await this.subRepo.findOne({
      where: { user_id: userId, status: 'active' as any },
      order: { created_at: 'DESC' },
    });

    const userAddon = this.userAddonRepo.create({
      user_id: userId,
      addon_id: addonId,
      subscription_id: sub?.id,
      payment_id: paymentId,
      is_active: true,
      // Expires when subscription expires, or null for permanent
      expires_at: sub?.expires_at || null,
    });
    return this.userAddonRepo.save(userAddon);
  }

  // ════════════════════════════════════
  // ════════════════════════════════════
  //  PRODUCT PRICING (admin-controlled)
  // ════════════════════════════════════

  async getProductPricing() {
    return this.pricingRepo.find({ order: { sort_order: 'ASC' } });
  }

  async getActiveProductPricing() {
    return this.pricingRepo.find({ where: { is_active: true }, order: { sort_order: 'ASC' } });
  }

  async getProductPricingBySlug(slug: string) {
    return this.pricingRepo.findOne({ where: { slug } });
  }

  async getProductPricingByType(productType: string) {
    return this.pricingRepo.find({ where: { product_type: productType as any, is_active: true }, order: { sort_order: 'ASC' } });
  }

  async createProductPricing(dto: Partial<ProductPricing>) {
    return this.pricingRepo.save(this.pricingRepo.create(dto));
  }

  async updateProductPricing(id: string, dto: Partial<ProductPricing>) {
    await this.pricingRepo.update(id, dto);
    return this.pricingRepo.findOne({ where: { id } });
  }

  async deleteProductPricing(id: string) {
    const p = await this.pricingRepo.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Бүтээгдэхүүний үнэ олдсонгүй');
    await this.pricingRepo.delete(id);
    return { deleted: true };
  }

  async toggleProductPricing(id: string) {
    const p = await this.pricingRepo.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Бүтээгдэхүүний үнэ олдсонгүй');
    p.is_active = !p.is_active;
    return this.pricingRepo.save(p);
  }

  //  ADMIN
  // ════════════════════════════════════

  async expireOverdue() {
    const result = await this.subRepo.update(
      { status: 'active' as any, expires_at: LessThan(new Date()) },
      { status: 'expired' as any },
    );
    return { expired: result.affected };
  }

  async getStats() {
    const totalActive = await this.subRepo.count({ where: { status: 'active' as any } });
    const totalRevenue = await this.subRepo.createQueryBuilder('s')
      .select('SUM(s.amount_paid)', 'sum')
      .getRawOne();
    const byPlan = await this.subRepo.createQueryBuilder('s')
      .leftJoinAndSelect('s.plan', 'plan')
      .select('plan.name', 'plan_name')
      .addSelect('COUNT(*)', 'count')
      .where('s.status = :status', { status: 'active' })
      .groupBy('plan.name')
      .getRawMany();
    return {
      totalActive,
      totalRevenue: Number(totalRevenue?.sum || 0),
      byPlan,
    };
  }

  async adminListSubscriptions(page = 1, limit = 20) {
    return this.subRepo.findAndCount({
      relations: ['user', 'plan'],
      order: { created_at: 'DESC' },
      take: limit,
      skip: (page - 1) * limit,
    });
  }
}
