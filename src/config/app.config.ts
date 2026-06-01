import { registerAs } from '@nestjs/config';

export type AppEnv = 'development' | 'staging' | 'production' | 'test';

export interface AppConfig {
  env: AppEnv;
  name: string;
  port: number;
  url: string;
  apiPrefix: string;
  logLevel: string;
  corsOrigin: string[];
}

export const appConfig = registerAs<AppConfig>('app', () => ({
  env: process.env.NODE_ENV as AppEnv,
  name: process.env.APP_NAME!,
  port: parseInt(process.env.APP_PORT!, 10),
  url: process.env.APP_URL!,
  apiPrefix: process.env.API_PREFIX!,
  logLevel: process.env.LOG_LEVEL!,
  corsOrigin: (process.env.CORS_ORIGIN ?? '*').split(',').map((o) => o.trim()),
}));
