import { registerAs } from '@nestjs/config';

export interface S3Config {
  endpoint: string;
  region: string;
  accessKey: string;
  secretKey: string;
  bucket: string;
  forcePathStyle: boolean;
}

export const s3Config = registerAs<S3Config>('s3', () => ({
  endpoint: process.env.S3_ENDPOINT!,
  region: process.env.S3_REGION!,
  accessKey: process.env.S3_ACCESS_KEY!,
  secretKey: process.env.S3_SECRET_KEY!,
  bucket: process.env.S3_BUCKET!,
  forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
}));
