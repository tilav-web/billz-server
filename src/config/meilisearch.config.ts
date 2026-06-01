import { registerAs } from '@nestjs/config';

export interface MeilisearchConfig {
  host: string;
  masterKey: string;
}

export const meilisearchConfig = registerAs<MeilisearchConfig>('meilisearch', () => ({
  host: process.env.MEILI_HOST!,
  masterKey: process.env.MEILI_MASTER_KEY!,
}));
