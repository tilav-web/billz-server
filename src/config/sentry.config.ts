import { registerAs } from '@nestjs/config';

export interface SentryConfig {
  dsn: string;
  tracesSampleRate: number;
}

export const sentryConfig = registerAs<SentryConfig>('sentry', () => ({
  dsn: process.env.SENTRY_DSN ?? '',
  tracesSampleRate: parseFloat(process.env.SENTRY_TRACES_SAMPLE_RATE ?? '0.1'),
}));
