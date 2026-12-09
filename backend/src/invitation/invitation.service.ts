import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Invitation } from './entities/invitation.entity';
import { InvitationGuest } from './entities/invitation-guest.entity';
import { InvitationTemplate } from './entities/invitation-template.entity';
import { UsageService } from '../subscription/usage.service';
import { UploadService } from '../upload/upload.service';
import { randomBytes } from 'crypto';

@Injectable()
export class InvitationService {
  constructor(
    @InjectRepository(Invitation)
    private invitationRepo: Repository<Invitation>,
    @InjectRepository(InvitationGuest)
    private guestRepo: Repository<InvitationGuest>,
    @InjectRepository(InvitationTemplate)
    private templateRepo: Repository<InvitationTemplate>,
    private usageService: UsageService,
    private uploadService: UploadService,
  ) {}

  /** Эзэн засаж болох талбарууд — id, user_id, slug, status, тоолуур, зочдын зургийг гаднаас өөрчлөхгүй */
  private static FIELDS = [
    'title', 'description', 'type', 'event_date', 'event_time', 'event_end_date', 'venue_name', 'venue_address', 'venue_lat', 'venue_lng',
    'template_id', 'cover_image_url', 'gallery_urls', 'music_url', 'video_urls', 'accent_color', 'bg_color', 'font_family',
    'hero_section', 'story_timeline', 'custom_sections', 'rsvp_enabled', 'max_guests', 'plus_one_allowed', 'show_countdown', 'show_map',
    'theme', 'program', 'gift', 'guest_upload',
  ] as const;
  private pick(dto: any): Partial<Invitation> {
    const o: any = {};
    for (const k of InvitationService.FIELDS) if (dto && dto[k] !== undefined) o[k] = dto[k];
    for (const k of ['gallery_urls', 'video_urls', 'story_timeline', 'custom_sections', 'program']) if (k in o && !Array.isArray(o[k])) o[k] = [];
    if ('program' in o) o.program = o.program.slice(0, 30).map((x: any) => ({ time: String(x?.time || '').slice(0, 20), title: String(x?.title || '').slice(0, 120), note: String(x?.note || '').slice(0, 300) }));
    if ('venue_lat' in o) o.venue_lat = o.venue_lat === '' || o.venue_lat == null ? null : Number(o.venue_lat);
    if ('venue_lng' in o) o.venue_lng = o.venue_lng === '' || o.venue_lng == null ? null : Number(o.venue_lng);
    if ('event_date' in o && !o.event_date) o.event_date = null;
    return o;
  }

  // ─── CREATE ───
  async create(userId: string, dto: Partial<Invitation>) {
    // Check subscription limit before creating
    await this.usageService.checkAndEnforce(userId, 'invitations');
    const slug = this.generateSlug(dto.title || 'invitation');
    const invitation = this.invitationRepo.create({
      ...this.pick(dto),
      user_id: userId,
      slug,
      status: 'draft',
    });
    const saved = await this.invitationRepo.save(invitation);
    // Log usage
    await this.usageService.logUsage(userId, 'invitations', 'create', saved.id);
    return saved;
  }

  // ─── UPDATE ───
  async update(id: string, userId: string, dto: Partial<Invitation>) {
    const inv = await this.findOneOwned(id, userId);
    Object.assign(inv, this.pick(dto));
    return this.invitationRepo.save(inv);
  }

  // ─── PUBLISH (activate) ───
  async publish(id: string, userId: string) {
    const inv = await this.findOneOwned(id, userId);
    if (!inv.event_date) throw new BadRequestException('Event date шаардлагатай');
    if (!inv.title) throw new BadRequestException('Гарчиг шаардлагатай');
    inv.status = 'active';
    return this.invitationRepo.save(inv);
  }

  // ─── LIST (user's invitations) ───
  async findByUser(userId: string) {
    return this.invitationRepo.find({
      where: { user_id: userId },
      order: { created_at: 'DESC' },
    });
  }

  // ─── PUBLIC VIEW (by slug) ───
  async findBySlug(slug: string) {
    const inv = await this.invitationRepo.findOne({ where: { slug } });
    if (!inv) throw new NotFoundException('Урилга олдсонгүй');
    if (inv.status !== 'active') throw new NotFoundException('Урилга идэвхгүй байна');
    // increment view
    await this.invitationRepo.increment({ id: inv.id }, 'view_count', 1);
    return inv;
  }

  // ─── PUBLIC VIEW (by token — personalized) ───
  async findByToken(token: string) {
    const guest = await this.guestRepo.findOne({
      where: { invite_token: token },
      relations: ['invitation'],
    });
    if (!guest) throw new NotFoundException('Урилга олдсонгүй');
    if (!guest.has_viewed) {
      guest.has_viewed = true;
      guest.viewed_at = new Date();
      await this.guestRepo.save(guest);
      await this.invitationRepo.increment({ id: guest.invitation_id }, 'view_count', 1);
    }
    return { invitation: guest.invitation, guest };
  }

  // ─── RSVP ───
  async rsvp(guestId: string, dto: { rsvp_status: string; guest_count?: number; plus_one_name?: string; dietary_notes?: string; message?: string; decline_reason?: string }) {
    const guest = await this.guestRepo.findOne({ where: { id: guestId } });
    if (!guest) throw new NotFoundException('Зочны мэдээлэл олдсонгүй');

    if (!['attending', 'declined', 'maybe'].includes(dto.rsvp_status)) throw new BadRequestException('Хариу буруу');
    const was = guest.rsvp_status;
    guest.rsvp_status = dto.rsvp_status as any;
    if (dto.guest_count) guest.guest_count = Math.max(1, Math.min(20, Number(dto.guest_count) || 1));
    if ((dto as any).children_count != null) guest.children_count = Math.max(0, Math.min(guest.guest_count, Number((dto as any).children_count) || 0));
    if ((dto as any).phone) guest.phone = String((dto as any).phone).slice(0, 30);
    if (dto.plus_one_name) guest.plus_one_name = dto.plus_one_name;
    if (dto.dietary_notes) guest.dietary_notes = dto.dietary_notes;
    if (dto.message) guest.message = dto.message;
    if (dto.decline_reason) guest.decline_reason = dto.decline_reason;
    guest.responded_at = new Date();
    await this.guestRepo.save(guest);

    // RSVP тоо — дахин хариулахад давхар тоолохгүй
    if (dto.rsvp_status === 'attending' && was !== 'attending') await this.invitationRepo.increment({ id: guest.invitation_id }, 'rsvp_count', 1);
    if (was === 'attending' && dto.rsvp_status !== 'attending') await this.invitationRepo.decrement({ id: guest.invitation_id }, 'rsvp_count', 1);
    const { invite_token, ...pub } = guest;
    return pub;
  }

  // ─── PUBLIC RSVP (by token) ───
  async rsvpByToken(token: string, dto: { rsvp_status: string; guest_count?: number; plus_one_name?: string; dietary_notes?: string; message?: string }) {
    const guest = await this.guestRepo.findOne({ where: { invite_token: token } });
    if (!guest) throw new NotFoundException('Урилгын токен олдсонгүй');
    return this.rsvp(guest.id, dto);
  }

  // ─── PUBLIC RSVP (by slug — anonymous guest) ───
  async rsvpBySlug(slug: string, dto: { name: string; rsvp_status: string; guest_count?: number; children_count?: number; phone?: string; message?: string; decline_reason?: string }) {
    const inv = await this.invitationRepo.findOne({ where: { slug } });
    if (!inv || inv.status !== 'active') throw new NotFoundException('Урилга олдсонгүй');
    if (!inv.rsvp_enabled) throw new BadRequestException('RSVP идэвхгүй');
    if (!dto?.name?.trim()) throw new BadRequestException('Нэрээ бичнэ үү');
    if (!['attending', 'declined', 'maybe'].includes(dto.rsvp_status)) throw new BadRequestException('Хариу буруу');
    const gc = Math.max(1, Math.min(20, Number(dto.guest_count) || 1));

    const invite_token = randomBytes(16).toString('hex');
    const guest = this.guestRepo.create({
      invitation_id: inv.id,
      name: String(dto.name).trim().slice(0, 120),
      phone: dto.phone ? String(dto.phone).slice(0, 30) : null,
      rsvp_status: dto.rsvp_status as any,
      guest_count: gc,
      children_count: Math.max(0, Math.min(gc, Number(dto.children_count) || 0)),
      message: dto.message ? String(dto.message).slice(0, 1000) : null,
      decline_reason: dto.decline_reason,
      invite_token,
      has_viewed: true,
      viewed_at: new Date(),
      responded_at: new Date(),
    });
    await this.guestRepo.save(guest);

    if (dto.rsvp_status === 'attending') {
      await this.invitationRepo.increment({ id: inv.id }, 'rsvp_count', 1);
    }
    return { ok: true, rsvp_status: guest.rsvp_status };
  }

  // ─── PUBLIC RSVP STATS (by slug) ───
  async getPublicRsvpStats(slug: string) {
    const inv = await this.invitationRepo.findOne({ where: { slug } });
    if (!inv) throw new NotFoundException('Урилга олдсонгүй');
    const guests = await this.guestRepo.find({ where: { invitation_id: inv.id } });
    return {
      total: guests.length,
      attending: guests.filter(g => g.rsvp_status === 'attending').length,
      declined: guests.filter(g => g.rsvp_status === 'declined').length,
      total_guest_count: guests.filter(g => g.rsvp_status === 'attending').reduce((s, g) => s + g.guest_count, 0),
    };
  }

  // ─── ЗОЧДЫН ЗУРАГ («Агшин» цомог) ───
  /** Зочин зураг оруулна (зөвхөн зураг, 10MB, урилга бүрт 500 хүртэл). Дурын холбоос оруулахыг хаасан. */
  async addGuestPhoto(slug: string, file: Express.Multer.File, name?: string) {
    const inv = await this.invitationRepo.findOne({ where: { slug } });
    if (!inv || inv.status !== 'active') throw new NotFoundException('Урилга олдсонгүй');
    if (inv.guest_upload === false) throw new BadRequestException('Зураг оруулах боломжгүй');
    if (!file || !/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) throw new BadRequestException('Зөвхөн зураг (JPG, PNG, WEBP)');
    const photos = Array.isArray(inv.guest_photos) ? inv.guest_photos : [];
    if (photos.length >= 500) throw new BadRequestException('Цомог дүүрсэн байна');
    const r: any = this.uploadService.processFile(file);
    if (!r?.file_url) throw new BadRequestException(r?.error || 'Зураг хадгалж чадсангүй');
    photos.push({ url: r.file_url, name: name ? String(name).slice(0, 60) : undefined, at: new Date().toISOString() });
    await this.invitationRepo.update(inv.id, { guest_photos: photos } as any);
    return { ok: true, url: r.file_url, count: photos.length };
  }

  async removeGuestPhoto(id: string, userId: string, url: string) {
    const inv = await this.findOneOwned(id, userId);
    inv.guest_photos = (inv.guest_photos || []).filter((p) => p.url !== url);
    await this.invitationRepo.save(inv);
    return { ok: true, count: inv.guest_photos.length };
  }

  // ─── GUEST MANAGEMENT ───
  /** Эзэн өөрчилж болох талбарууд л (token, RSVP-ийг гаднаас дарж бичихгүй) */
  private guestFields(dto: any): Partial<InvitationGuest> {
    const o: any = {};
    if (dto?.name != null) o.name = String(dto.name).trim().slice(0, 120);
    if (dto?.phone !== undefined) o.phone = dto.phone ? String(dto.phone).trim().slice(0, 30) : null;
    if (dto?.email !== undefined) o.email = dto.email ? String(dto.email).trim().slice(0, 120) : null;
    if (dto?.guest_count != null) o.guest_count = Math.max(1, Math.min(20, Number(dto.guest_count) || 1));
    if (dto?.plus_one_name !== undefined) o.plus_one_name = dto.plus_one_name || null;
    if (['paper', 'digital', 'both'].includes(dto?.delivery)) o.delivery = dto.delivery;
    return o;
  }

  async updateGuest(guestId: string, userId: string, dto: any) {
    const guest = await this.guestRepo.findOne({ where: { id: guestId }, relations: ['invitation'] });
    if (!guest) throw new NotFoundException();
    if (guest.invitation.user_id !== userId) throw new ForbiddenException();
    Object.assign(guest, this.guestFields(dto));
    const { invitation, ...rest } = await this.guestRepo.save(guest);
    return rest;
  }

  async addGuest(invitationId: string, userId: string, dto: Partial<InvitationGuest>) {
    await this.findOneOwned(invitationId, userId);
    const f = this.guestFields(dto);
    if (!f.name) throw new BadRequestException('Зочны нэр шаардлагатай');
    const invite_token = randomBytes(16).toString('hex');
    const guest = this.guestRepo.create({
      ...f,
      invitation_id: invitationId,
      invite_token,
    });
    return this.guestRepo.save(guest);
  }

  async addGuestsBulk(invitationId: string, userId: string, guests: Partial<InvitationGuest>[]) {
    await this.findOneOwned(invitationId, userId);
    const entities = (guests || []).map(g => this.guestFields(g)).filter(g => g.name).slice(0, 1000).map(g =>
      this.guestRepo.create({
        ...g,
        invitation_id: invitationId,
        invite_token: randomBytes(16).toString('hex'),
      }),
    );
    return this.guestRepo.save(entities);
  }

  async getGuests(invitationId: string, userId: string) {
    await this.findOneOwned(invitationId, userId);
    return this.guestRepo.find({
      where: { invitation_id: invitationId },
      order: { created_at: 'ASC' },
    });
  }

  async removeGuest(guestId: string, userId: string) {
    const guest = await this.guestRepo.findOne({
      where: { id: guestId },
      relations: ['invitation'],
    });
    if (!guest) throw new NotFoundException();
    if (guest.invitation.user_id !== userId) throw new ForbiddenException();
    return this.guestRepo.remove(guest);
  }

  // ─── RSVP STATS ───
  async getRsvpStats(invitationId: string, userId: string) {
    await this.findOneOwned(invitationId, userId);
    const guests = await this.guestRepo.find({ where: { invitation_id: invitationId } });
    return {
      total: guests.length,
      attending: guests.filter(g => g.rsvp_status === 'attending').length,
      declined: guests.filter(g => g.rsvp_status === 'declined').length,
      maybe: guests.filter(g => g.rsvp_status === 'maybe').length,
      pending: guests.filter(g => g.rsvp_status === 'pending').length,
      total_guest_count: guests.filter(g => g.rsvp_status === 'attending').reduce((s, g) => s + g.guest_count, 0),
      viewed: guests.filter(g => g.has_viewed).length,
    };
  }

  // ─── TEMPLATES ───
  async getTemplates(category?: string) {
    const where: any = { is_active: true };
    if (category) where.category = category;
    return this.templateRepo.find({ where, order: { sort_order: 'ASC' } });
  }

  async createTemplate(dto: Partial<InvitationTemplate>) {
    return this.templateRepo.save(this.templateRepo.create(dto));
  }

  async updateTemplate(id: string, dto: Partial<InvitationTemplate>) {
    await this.templateRepo.update(id, dto);
    return this.templateRepo.findOne({ where: { id } });
  }

  // ─── DELETE ───
  async remove(id: string, userId: string) {
    const inv = await this.findOneOwned(id, userId);
    await this.guestRepo.delete({ invitation_id: id });
    const result = await this.invitationRepo.remove(inv);
    // Log usage decrement
    await this.usageService.logUsage(userId, 'invitations', 'delete', id);
    return result;
  }

  // ─── ADMIN ───
  async adminList(page = 1, limit = 20) {
    return this.invitationRepo.findAndCount({
      order: { created_at: 'DESC' },
      take: limit,
      skip: (page - 1) * limit,
      relations: ['user'],
    });
  }

  async getStats() {
    const total = await this.invitationRepo.count();
    const active = await this.invitationRepo.count({ where: { status: 'active' } });
    const totalGuests = await this.guestRepo.count();
    const attending = await this.guestRepo.count({ where: { rsvp_status: 'attending' } });
    return { total, active, totalGuests, attending };
  }

  // ─── HELPERS ───
  private async findOneOwned(id: string, userId: string) {
    const inv = await this.invitationRepo.findOne({ where: { id } });
    if (!inv) throw new NotFoundException('Урилга олдсонгүй');
    if (inv.user_id !== userId) throw new ForbiddenException('Хандах эрхгүй');
    return inv;
  }

  private generateSlug(title: string): string {
    const base = title
      .toLowerCase()
      .replace(/[^a-z0-9\u0400-\u04ff]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 30);
    const suffix = randomBytes(4).toString('hex');
    return `${base}-${suffix}`;
  }
}
