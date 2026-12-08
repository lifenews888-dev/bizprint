import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { CapacityTier, Vendor, VendorStatus, VendorType } from './vendor.entity';
import { districtPoint, validPoint } from '../common/ub-districts';
import { ProductVendor } from './entities/product-vendor.entity';
import { VendorMetrics } from './entities/vendor-metrics.entity';
import { Repository } from 'typeorm';

@Injectable()
export class VendorsService {
  constructor(
    @InjectRepository(Vendor)
    private repo: Repository<Vendor>,
    @InjectRepository(ProductVendor)
    private pvRepo: Repository<ProductVendor>,
    @InjectRepository(VendorMetrics)
    private metricsRepo: Repository<VendorMetrics>,
  ) {}

  create(data: any) {
    const vendor = this.repo.create(data);
    return this.repo.save(vendor);
  }

  /** Нийтэд: хүлээгдэж буй хүсэлтүүд (хувийн мэдээлэлтэй) орохгүй — тэдгээрийг applications() */
  async findAll() {
    const all = await this.repo.find({
      relations: ['vendor_capabilities'],
      order: { score: 'DESC' },
    });
    return all.filter((v) => v.status !== VendorStatus.PENDING);
  }

  /** Админ: үйлдвэрлэгч болох хүсэлтүүд (хүлээгдэж буй нь эхэнд) */
  applications() {
    return this.repo.find({ where: [{ status: VendorStatus.PENDING }, { verified: false }], order: { created_at: 'DESC' } });
  }

  /**
   * Үйлдвэрлэгч болох хүсэлт (нийтэд, /partner/producer): гэртээ, жижиг цех, үйлдвэр — каталогийн аль барааг хийдэг,
   * өөрийн үнэ, хамгийн бага тоо, хүчин чадал. Хүлээгдэж буй (pending) төлөвтэй үүснэ; админ зөвшөөрч шимтгэлээ тохирно.
   *   services    — каталогийн төрлийн slug (bizcard, invitation …)
   *   floor_prices — slug → тэдний нэгж үнэ (₮)
   *   machine_types — тоног төхөөрөмж
   */
  async apply(b: any) {
    const s = (v: any, n = 200) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const email = s(b?.email, 120).toLowerCase();
    const name = s(b?.company_name, 120) || s(b?.contact_name, 120);
    const phone = s(b?.phone, 30);
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new BadRequestException('Имэйл буруу байна');
    if (!name || !phone) throw new BadRequestException('Нэр, утсаа бичнэ үү');
    const services: string[] = Array.isArray(b?.services) ? [...new Set<string>(b.services.filter((x: any) => typeof x === 'string' && /^[a-z0-9-]{2,60}$/.test(x)))].slice(0, 120) : [];
    const requested = s(b?.requested, 1500);
    if (!services.length && !requested) throw new BadRequestException('Хийдэг бараагаа сонгох эсвэл шинэ ангилал бичнэ үү');
    const prices: Record<string, number> = {};
    const mins: string[] = [];
    for (const k of services) {
      const p = Number(b?.prices?.[k]); if (Number.isFinite(p) && p > 0) prices[k] = Math.round(p);
      const m = Number(b?.min_qty?.[k]); if (Number.isFinite(m) && m > 0) mins.push(`${k}: ${Math.round(m)}ш`);
    }
    const cap = Math.max(1, Math.min(100000, Math.round(Number(b?.capacity_per_day) || 10)));
    const KIND: Record<string, string> = { home: 'Гэртээ хэвлэдэг', workshop: 'Жижиг цех', factory: 'Үйлдвэр' };
    const description = [
      `Хэлбэр: ${KIND[b?.business_kind] || 'Тодорхойгүй'}`,
      s(b?.about, 1500) && `Танилцуулга: ${s(b?.about, 1500)}`,
      mins.length ? `Хамгийн бага тоо: ${mins.join(', ')}` : '',
      requested && `Нэмүүлэх ангилал, бараа: ${requested}`,
      s(b?.portfolio, 500) && `Жишээ ажил: ${s(b?.portfolio, 500)}`,
      `Ажилчид: ${Math.max(1, Math.round(Number(b?.staff) || 1))}`,
    ].filter(Boolean).join('\n');

    // Бүртгэлийн хэрэглэгч (auth/register, role vendor) байвал холбоно
    const u = await this.repo.manager.query(`SELECT id FROM users WHERE lower(email) = $1 AND role IN ('vendor','factory') LIMIT 1`, [email]).catch(() => []);
    const userId: string | null = u?.[0]?.id || null;
    const existing = await this.repo.findOne({ where: userId ? [{ user_id: userId }, { contact_email: email }] : [{ contact_email: email }] });
    if (existing && existing.status !== VendorStatus.PENDING) throw new BadRequestException('Энэ имэйлээр үйлдвэрлэгч бүртгэлтэй байна — нэвтэрч орно уу');

    // Байршил: хөтчийн GPS эсвэл дүүргийн төв — захиалгыг ойр үйлдвэрт оноохад
    const pt = validPoint(b?.lat, b?.lng) || districtPoint(b?.district)
    const data: Partial<Vendor> = {
      ...(pt ? { latitude: pt.lat as any, longitude: pt.lng as any } : {}),
      company_name: name,
      contact_name: s(b?.contact_name, 120) || name,
      contact_email: email,
      phone,
      address: s(b?.address, 250),
      district: s(b?.district, 60),
      user_id: userId as any,
      status: VendorStatus.PENDING,
      verified: false,
      accepts_orders: false,
      vendor_type: VendorType.MIXED,
      services,
      floor_prices: prices,
      machine_types: Array.isArray(b?.equipment) ? b.equipment.filter((x: any) => typeof x === 'string').map((x: string) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 30) : [],
      capacity_per_day: cap,
      capacity_tier: cap >= 10000 ? CapacityTier.LARGE : cap >= 1000 ? CapacityTier.MEDIUM : CapacityTier.SMALL,
      has_delivery: b?.has_delivery === true,
      description,
    };
    if (existing) { await this.repo.update(existing.id, data); return { id: existing.id, status: 'pending', updated: true }; }
    const saved = await this.repo.save(this.repo.create(data));
    return { id: saved.id, status: 'pending' };
  }

  async findOne(id: string) {
    const vendor = await this.repo.findOne({
      where: { id },
      relations: ['vendor_capabilities'],
    });
    if (!vendor) throw new NotFoundException('Vendor олдсонгүй');

    const metrics = await this.metricsRepo.findOne({ where: { vendor_id: id } });
    const products = await this.pvRepo.find({ where: { vendor_id: id } });

    return { ...vendor, metrics, product_count: products.length };
  }

  async findBySlug(slug: string) {
    const vendor = await this.repo.findOne({
      where: { slug },
      relations: ['vendor_capabilities'],
    });
    if (!vendor) return null;
    const metrics = await this.metricsRepo.findOne({ where: { vendor_id: vendor.id } });
    const products = await this.pvRepo.find({ where: { vendor_id: vendor.id } });
    return { ...vendor, metrics, product_count: products.length };
  }

  async findByUserId(userId: string) {
    const vendor = await this.repo.findOne({
      where: { user_id: userId },
      relations: ['vendor_capabilities'],
    });
    if (!vendor) return null;
    const metrics = await this.metricsRepo.findOne({ where: { vendor_id: vendor.id } });
    return { ...vendor, metrics };
  }

  async updateByUserId(userId: string, data: Partial<Vendor>, logoUrl?: string): Promise<Vendor | null> {
    const vendor = await this.repo.findOne({ where: { user_id: userId } });
    if (!vendor) throw new NotFoundException('Vendor олдсонгүй');

    // Normalize boolean fields coming from FormData (strings)
    const acceptsOrdersRaw = (data as any).accepts_orders;
    const acceptsOrders = acceptsOrdersRaw === 'true' || acceptsOrdersRaw === true;

    const updateData: Partial<Vendor> = {
      company_name: data.company_name || vendor.company_name,
      slug: (data as any).slug ?? vendor.slug,
      description: data.description ?? vendor.description,
      address: data.address ?? vendor.address,
      district: data.district ?? vendor.district,
      phone: (data as any).phone ?? (data as any).contact_phone ?? vendor.phone,
      contact_email: data.contact_email ?? vendor.contact_email,
      accepts_orders: acceptsOrders,
    };
    if (logoUrl) updateData.logo_url = logoUrl;

    await this.repo.update(vendor.id, updateData);
    return this.repo.findOne({ where: { id: vendor.id } });
  }

  async update(id: string, data: any) {
    await this.repo.update(id, data);
    return this.findOne(id);
  }

  // ─── Product-Vendor ───

  getVendorProducts(vendorId: string) {
    return this.pvRepo.find({
      where: { vendor_id: vendorId },
      relations: ['product'],
      order: { priority: 'ASC' },
    });
  }

  async addVendorProduct(vendorId: string, data: any) {
    const pv = this.pvRepo.create({
      vendor_id: vendorId,
      product_id: data.product_id,
      price_with_vat: data.price_with_vat,
      price_without_vat: data.price_without_vat,
      lead_time_hours: data.lead_time_hours || 24,
      quality_score: data.quality_score || 80,
      priority: data.priority || 1,
      min_quantity: data.min_quantity || 1,
      max_quantity: data.max_quantity || null,
    });
    return this.pvRepo.save(pv);
  }

  async updateVendorProduct(vendorId: string, productId: string, data: any) {
    const pv = await this.pvRepo.findOne({
      where: { vendor_id: vendorId, product_id: productId },
    });
    if (!pv) throw new NotFoundException('Product-vendor холбоос олдсонгүй');
    Object.assign(pv, data);
    return this.pvRepo.save(pv);
  }

  /**
   * Bulk save vendor product capabilities.
   * Replaces all existing product-vendor links for this vendor.
   */
  async saveVendorProducts(vendorId: string, products: Array<{
    product_id: string
    daily_capacity?: number
    capacity_unit?: string
    price_with_vat?: number
    price_without_vat?: number
    lead_time_hours?: number
    quality_score?: number
    min_quantity?: number
    max_quantity?: number
    priority?: number
  }>): Promise<ProductVendor[]> {
    // Remove existing links
    await this.pvRepo.delete({ vendor_id: vendorId });

    if (!products.length) return [];

    // Create new links with per-product capacity
    const entities = products.map((p, i) =>
      this.pvRepo.create({
        vendor_id: vendorId,
        product_id: p.product_id,
        daily_capacity: p.daily_capacity || 100,
        capacity_unit: p.capacity_unit || 'pieces',
        used_capacity: 0,
        price_with_vat: p.price_with_vat || 0,
        price_without_vat: p.price_without_vat || 0,
        lead_time_hours: p.lead_time_hours || 24,
        quality_score: p.quality_score || 80,
        min_quantity: p.min_quantity || 1,
        max_quantity: p.max_quantity || null,
        priority: p.priority || i + 1,
        is_active: true,
      }),
    );

    return this.pvRepo.save(entities);
  }
}