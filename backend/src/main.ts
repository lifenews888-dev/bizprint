import * as dotenv from 'dotenv';
dotenv.config({ override: true });

// In production, silence stray console.log/info/debug from legacy code paths
// so customer data, payment details and verbose object dumps don't leak into
// container logs. Errors and warnings still go through. Use NestJS Logger or
// the structured `systemLogger` for anything you actually want to keep.
if (process.env.NODE_ENV === 'production') {
  const noop = () => {};
  console.log = noop;
  console.info = noop;
  console.debug = noop;
}

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { mkdirSync } from 'fs';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';
import { ErrorLoggerFilter } from './common/filters/error-logger.filter';
import { ValidationPipe } from '@nestjs/common';
import { systemLogger } from './common/logger';
import helmet from 'helmet';

const FRONTEND_CSP_CONNECT_SRC = [
  "'self'",
  'https://api.bizprint.mn',
  'https://*.bizprint.mn',
  'wss://*.bizprint.mn',
  'https://bizprint-production.up.railway.app',
  'https://*.up.railway.app',
  'wss://bizprint-production.up.railway.app',
  'wss://*.up.railway.app',
  'http://localhost:4000',
  'ws://localhost:4000',
  'https://*.facebook.com',
  'https://connect.facebook.net',
]

async function bootstrap() {
  try { mkdirSync(join(process.cwd(), 'logs'), { recursive: true }); } catch {}

  // Production safety: warn loudly about misconfigured payment / sandbox
  // settings, but only HARD-EXIT on issues that would actively let attackers
  // in. JWT_SECRET is enforced separately at module-import time. Missing
  // payment credentials degrade the payment feature to "unavailable" — the
  // rest of the storefront should keep serving customers.
  if (process.env.NODE_ENV === 'production') {
    const warnings: string[] = []
    const fatal: string[] = []

    const bonumBase = process.env.BONUM_API_BASE || ''
    if (bonumBase.includes('testapi')) {
      // Pointing live customers at the sandbox would route real card data
      // to a test merchant — that one we refuse outright.
      fatal.push('BONUM_API_BASE points at sandbox (testapi.bonum.mn). Set the production URL.')
    } else if (!bonumBase) warnings.push('BONUM_API_BASE not set — Bonum disabled')
    if (!process.env.BONUM_APP_SECRET)    warnings.push('BONUM_APP_SECRET not set — Bonum disabled')
    if (!process.env.BONUM_TERMINAL_ID)   warnings.push('BONUM_TERMINAL_ID not set — Bonum disabled')
    if (!process.env.BONUM_CHECKSUM_KEY)  warnings.push('BONUM_CHECKSUM_KEY not set — Bonum webhooks will be rejected')

    const tdbOauth = process.env.TDB_OAUTH_URL || ''
    if (tdbOauth.includes('sandbox')) fatal.push('TDB_OAUTH_URL points at sandbox')
    if (!process.env.TDB_CLIENT_ID)     warnings.push('TDB_CLIENT_ID not set — TDB QR disabled')
    if (!process.env.TDB_CLIENT_SECRET) warnings.push('TDB_CLIENT_SECRET not set — TDB QR disabled')

    if (!process.env.CORS_ORIGINS) warnings.push('CORS_ORIGINS not set — defaulting to localhost (frontend will be blocked)')

    if (warnings.length) {
      console.warn('⚠️  Production startup warnings:')
      warnings.forEach(w => console.warn('   - ' + w))
    }
    if (fatal.length) {
      console.error('❌ FATAL: refusing to start in production with insecure config:')
      fatal.forEach(m => console.error('   - ' + m))
      process.exit(1)
    }
  }
  // Нууц утгагүй тохиргооны товч (зөвхөн нэр/хост) — deploy бүрийн дараа логоос шалгахад.
  try {
    const { shouldSynchronizeSchema } = require('./config/db-sync')
    let bonumHost = 'unset'
    try { bonumHost = process.env.BONUM_API_BASE ? new URL(process.env.BONUM_API_BASE).host : 'unset (default testapi)' } catch { bonumHost = 'invalid' }
    console.warn(`[config] NODE_ENV=${process.env.NODE_ENV || 'unset'} bonum=${bonumHost} db_synchronize=${shouldSynchronizeSchema()} backend_url=${process.env.BACKEND_URL ? 'set' : 'default'}`)
  } catch {}
  if (process.env.NODE_ENV !== 'production') {
    // Dev mode — just warn
    if (!process.env.BONUM_APP_SECRET) console.warn('⚠️  BONUM_APP_SECRET not set — Bonum payments will fail')
    if (!process.env.BONUM_CHECKSUM_KEY) console.warn('⚠️  BONUM_CHECKSUM_KEY not set — webhook signatures will not be verified')
  }

  // rawBody: Bonum webhook-ийн x-checksum-v2-ыг Bonum-ын илгээсэн яг тэр байтаас тооцохын тулд
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  // Админы сайтын каталог (~250KB JSON) хадгалахад 100KB-ийн анхны хязгаар хүрэлцэхгүй
  app.useBodyParser('json', { limit: '5mb' });

  // CSP — strict in production, permissive in dev so the Next.js HMR /
  // chat widget / inline analytics scripts don't choke. The frontend lives
  // on a separate origin so we don't need our own scripts to be inline; we
  // do allow inline styles for dynamic colour tokens, and Cloudinary +
  // payment provider hosts for images and iframes.
  const isProd = process.env.NODE_ENV === 'production'
  app.use(helmet({
    contentSecurityPolicy: isProd ? {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com', 'https://res-console.cloudinary.com', 'https:'],
        connectSrc: FRONTEND_CSP_CONNECT_SRC,
        fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
        frameSrc: ["'self'", 'https://*.bonum.mn', 'https://*.tdbmlabs.mn', 'https://zoom.us'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'self'"],
      },
    } : false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    crossOriginOpenerPolicy: false,
  }));
  app.useGlobalInterceptors(new ResponseInterceptor());
  app.useGlobalFilters(new ErrorLoggerFilter());
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));

  // CORS
  const allowedOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map(s => s.trim())
    : [
      'http://localhost:3000',
      'http://localhost:3001',
      'http://localhost:3002',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3001',
      'http://127.0.0.1:3002',
    ];

  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Api-Version', 'X-Idempotency-Key'],
    credentials: true,
  });

  // Request logger (dev only)
  if (process.env.NODE_ENV !== 'production') {
    app.use((req: any, _res: any, next: any) => {
      console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url} from ${req.ip}`);
      next();
    });
  }

  // Maintenance mode middleware
  app.use((req: any, res: any, next: any) => {
    // Skip admin/auth/cms routes
    if (req.url.startsWith('/auth') || req.url.startsWith('/system') || req.url.startsWith('/cms')) return next();
    try {
      const { SystemService } = require('./system/system.service');
      if (SystemService.isMaintenanceMode && SystemService.isMaintenanceMode()) {
        return res.status(503).json({ message: 'Систем түр засвартай байна. Удахгүй буцаж ирнэ.', maintenance: true });
      }
    } catch {}
    next();
  });

  // Static files
  app.setGlobalPrefix('api');
  app.use('/uploads/inquiries', (_req: any, res: any) => {
    res.status(404).json({ message: 'Inquiry files require authorized API access' });
  });
  app.useStaticAssets(join(process.cwd(), 'uploads'), { prefix: '/uploads/' });

  const port = process.env.PORT || 4000;
  await app.listen(port, '0.0.0.0');
  console.log(`🚀 BizPrint API running on port ${port} [build: 2026-04-06T09]`);

  // Self-healing: memory check every 60s
  setInterval(() => {
    const mem = process.memoryUsage();
    const heapPct = Math.round((mem.heapUsed / mem.heapTotal) * 100);
    if (heapPct > 90) {
      systemLogger.warn('High memory usage', { heapPct });
      if (global.gc) global.gc();
    }
  }, 60_000);

  // Uncaught exception handler
  process.on('uncaughtException', (err) => {
    systemLogger.error('Uncaught Exception', { message: err.message, stack: err.stack });
    const { SystemService } = require('./system/system.service');
    SystemService.logError({ level: 'fatal', message: err.message, stack: err.stack?.slice(0, 2000) });
  });

  process.on('unhandledRejection', (reason: any) => {
    systemLogger.error('Unhandled Rejection', { message: reason?.message || String(reason) });
  });

  console.log(`BizPrint API running on http://0.0.0.0:${port}`);
}
bootstrap();
