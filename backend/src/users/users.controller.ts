import { Body, Controller, Get, Patch, Query, UseGuards, Request } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminGuard } from '../admin/admin.guard';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  // SECURITY: бүх хэрэглэгчийн жагсаалт (имэйл, утас, банкны данс…) — зөвхөн админ.
  @UseGuards(JwtAuthGuard, AdminGuard)
  @Get()
  findAll(@Query('role') role?: string, @Query('limit') limit?: string) {
    return this.usersService.findAll({ role, limit: limit ? parseInt(limit) : undefined });
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  getProfile(@Request() req) {
    return this.usersService.findOne(req.user.id);
  }

  /** Өөрийн профайл засах — зөвхөн зөвшөөрөгдсөн талбарууд (роль, имэйл, баталгаажуулалт өөрчлөхгүй). */
  @UseGuards(JwtAuthGuard)
  @Patch('profile')
  updateProfile(@Request() req, @Body() body: any) {
    return this.usersService.updateOwnProfile(req.user.id, body);
  }
}
