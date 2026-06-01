import 'reflect-metadata';

import { NestFactory } from '@nestjs/core';
import { Logger as NestLogger, ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Logger as PinoLogger } from 'nestjs-pino';
import helmet from 'helmet';
import compression from 'compression';

import { AppModule } from './app.module';
import { AppConfig } from './config/app.config';
import { SentryConfig } from './config/sentry.config';
import { initSentry } from './infrastructure/sentry/sentry';
import { setupSwagger } from './infrastructure/swagger/swagger';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
  });

  const config = app.get(ConfigService);
  const appCfg = config.getOrThrow<AppConfig>('app');
  const sentryCfg = config.getOrThrow<SentryConfig>('sentry');

  // Sentry — Nest filterlardan oldin ulanishi kerak.
  initSentry({
    dsn: sentryCfg.dsn,
    environment: appCfg.env,
    tracesSampleRate: sentryCfg.tracesSampleRate,
  });

  app.useLogger(app.get(PinoLogger));

  app.use(helmet());
  app.use(compression());

  app.enableCors({
    origin: appCfg.corsOrigin.includes('*') ? true : appCfg.corsOrigin,
    credentials: true,
  });

  app.setGlobalPrefix(appCfg.apiPrefix, {
    exclude: ['health', '/'],
  });

  // Versioning: /api/v1/... default. Endpointlarda @Version('2') bilan o'zgartirish mumkin.
  // Swagger va public endpointlar uchun @Version(VERSION_NEUTRAL) qo'llaniladi.
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
    prefix: 'v',
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalInterceptors(new TransformInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  setupSwagger(app, {
    path: `${appCfg.apiPrefix}/docs`,
    title: 'Billz API',
    description: "Billz-klon backend (NestJS). To'liq texnik topshiriq: `.agents/SPEC.md`.",
    version: '0.1.0',
  });

  app.enableShutdownHooks();

  await app.listen(appCfg.port);

  const logger = new NestLogger('Bootstrap');
  logger.log(`🚀 ${appCfg.name} running on ${appCfg.url}`);
  logger.log(`📚 Swagger:  ${appCfg.url}/${appCfg.apiPrefix}/docs`);
  logger.log(`❤️  Health:   ${appCfg.url}/health`);
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[bootstrap] Failed to start:', err);
  process.exit(1);
});
