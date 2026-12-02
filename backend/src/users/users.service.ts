import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async findAll(filters: { role?: string; limit?: number } = {}): Promise<User[]> {
    const qb = this.usersRepository.createQueryBuilder('u').orderBy('u.created_at', 'DESC');
    if (filters.role) qb.andWhere('u.role = :role', { role: filters.role });
    if (filters.limit && filters.limit > 0) qb.take(Math.min(filters.limit, 500));
    return qb.getMany();
  }

  async findOne(id: string): Promise<User | null> {
    return this.usersRepository.findOne({ where: { id } });
  }

  /** Хэрэглэгч өөрөө засах боломжтой талбарууд */
  static readonly SELF_EDITABLE: Record<string, number> = {
    full_name: 120, phone: 40, company_name: 160, avatar_url: 500, preferred_lang: 8,
    creator_bio: 2000, portfolio_url: 500,
  };

  async updateOwnProfile(id: string, body: any): Promise<User> {
    const user = await this.findOne(id);
    if (!user) throw new NotFoundException('Хэрэглэгч олдсонгүй');
    const patch: Record<string, any> = {};
    const src = { ...(body || {}) };
    if (src.company !== undefined && src.company_name === undefined) src.company_name = src.company;
    if (src.bio !== undefined && src.creator_bio === undefined) src.creator_bio = src.bio;
    for (const [k, max] of Object.entries(UsersService.SELF_EDITABLE)) {
      if (src[k] === undefined || src[k] === null) continue;
      patch[k] = String(src[k]).trim().slice(0, max);
    }
    for (const k of ['creator_skills', 'creator_capabilities'] as const) {
      const v = src[k] ?? src[k.replace('creator_', '')];
      if (Array.isArray(v)) patch[k] = v.map((x: unknown) => String(x).trim().slice(0, 60)).filter(Boolean).slice(0, 30);
    }
    if (Object.keys(patch).length) await this.usersRepository.update(id, patch);
    return (await this.findOne(id)) as User;
  }
}
