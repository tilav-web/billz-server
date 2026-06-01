import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';

import { RedisConfig } from '../../config/redis.config';

export const QUEUE_NAMES = {
  CATALOG_IMPORT: 'catalog-import',
  CATALOG_EXPORT: 'catalog-export',
  SEARCH_INDEX: 'search-index',
} as const;

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const r = config.getOrThrow<RedisConfig>('redis');
        return {
          connection: {
            host: r.host,
            port: r.port,
            password: r.password || undefined,
            db: r.db,
          },
          defaultJobOptions: {
            removeOnComplete: { count: 500, age: 24 * 60 * 60 },
            removeOnFail: { count: 1000, age: 7 * 24 * 60 * 60 },
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
          },
        };
      },
    }),
    BullModule.registerQueue(
      { name: QUEUE_NAMES.CATALOG_IMPORT },
      { name: QUEUE_NAMES.CATALOG_EXPORT },
      { name: QUEUE_NAMES.SEARCH_INDEX },
    ),
  ],
  exports: [BullModule],
})
export class QueueModule {}
