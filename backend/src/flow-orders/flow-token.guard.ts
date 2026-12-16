import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'crypto';

/**
 * n8n (сервер-сервер) дуудлагыг FLOW_API_TOKEN-оор шалгана.
 * Token тохируулаагүй бол бүх хүсэлтийг хаана (нээлттэй endpoint үлдээхгүй).
 */
@Injectable()
export class FlowTokenGuard implements CanActivate {
  canActivate(ctx: ExecutionContext): boolean {
    // FLOW_API_TOKEN (n8n, MenuGo) + CHANNEL_API_TOKENS (таслалаар — Yria г.м. сувгууд тус тусын түлхүүртэй)
    const tokens = [process.env.FLOW_API_TOKEN || '', ...String(process.env.CHANNEL_API_TOKENS || '').split(',')]
      .map((t) => t.trim())
      .filter((t) => t.length >= 16);
    if (!tokens.length)
      throw new ServiceUnavailableException('FLOW_API_TOKEN тохируулаагүй');

    const header = String(
      ctx.switchToHttp().getRequest<{ headers?: Record<string, string> }>()
        .headers?.authorization || '',
    );
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    const a = Buffer.from(token);
    const ok = tokens.some((t) => {
      const b = Buffer.from(t);
      return a.length === b.length && timingSafeEqual(a, b);
    });
    if (!ok) throw new UnauthorizedException();
    return true;
  }
}
