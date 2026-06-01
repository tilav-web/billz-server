import * as Joi from 'joi';

export const validationSchema = Joi.object({
  // App
  NODE_ENV: Joi.string()
    .valid('development', 'staging', 'production', 'test')
    .default('development'),
  APP_PORT: Joi.number().port().default(3000),
  APP_NAME: Joi.string().default('billz-server'),
  APP_URL: Joi.string().uri().default('http://localhost:3000'),
  API_PREFIX: Joi.string().default('api'),
  LOG_LEVEL: Joi.string()
    .valid('fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent')
    .default('info'),

  // Database
  POSTGRES_HOST: Joi.string().default('localhost'),
  POSTGRES_PORT: Joi.number().port().default(5432),
  POSTGRES_USER: Joi.string().required(),
  POSTGRES_PASSWORD: Joi.string().required(),
  POSTGRES_DB: Joi.string().required(),
  DATABASE_LOGGING: Joi.boolean().default(false),
  DATABASE_SSL: Joi.boolean().default(false),

  // Redis
  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().port().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').default(''),
  REDIS_DB: Joi.number().default(0),

  // JWT
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('30d'),
  JWT_RESET_SECRET: Joi.string().min(32).required(),
  JWT_RESET_EXPIRES_IN: Joi.string().default('10m'),

  // Encryption
  ENCRYPTION_KEY: Joi.string().min(32).required(),

  // S3 / MinIO
  S3_ENDPOINT: Joi.string().uri().required(),
  S3_REGION: Joi.string().default('us-east-1'),
  S3_ACCESS_KEY: Joi.string().required(),
  S3_SECRET_KEY: Joi.string().required(),
  S3_BUCKET: Joi.string().required(),
  S3_FORCE_PATH_STYLE: Joi.boolean().default(true),

  // Meilisearch
  MEILI_HOST: Joi.string().uri().required(),
  MEILI_MASTER_KEY: Joi.string().required(),

  // SMS
  SMS_PROVIDER: Joi.string().valid('eskiz', 'playmobile', 'mock').default('mock'),
  SMS_API_URL: Joi.string().uri().allow(''),
  SMS_API_LOGIN: Joi.string().allow(''),
  SMS_API_PASSWORD: Joi.string().allow(''),
  SMS_FROM: Joi.string().allow(''),

  // SMTP
  SMTP_HOST: Joi.string().default('localhost'),
  SMTP_PORT: Joi.number().port().default(1025),
  SMTP_USER: Joi.string().allow(''),
  SMTP_PASSWORD: Joi.string().allow(''),
  SMTP_FROM: Joi.string().default('Billz <noreply@billz.local>'),
  SMTP_SECURE: Joi.boolean().default(false),

  // Telegram
  TELEGRAM_BOT_TOKEN: Joi.string().allow(''),
  TELEGRAM_BOT_USERNAME: Joi.string().allow(''),

  // Sentry
  SENTRY_DSN: Joi.string().uri().allow(''),
  SENTRY_TRACES_SAMPLE_RATE: Joi.number().min(0).max(1).default(0.1),

  // Recaptcha
  RECAPTCHA_ENABLED: Joi.boolean().default(false),
  RECAPTCHA_SECRET: Joi.string().allow(''),

  // Throttle
  THROTTLE_TTL: Joi.number().default(60),
  THROTTLE_LIMIT: Joi.number().default(100),

  // CORS
  CORS_ORIGIN: Joi.string().default('*'),
});
