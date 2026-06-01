import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import { RedisConfig } from '../../config/redis.config';
import { CacheService, REDIS_CLIENT } from './cache.service';

@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService): Redis => {
        const cfg = config.getOrThrow<RedisConfig>('redis');
        return new Redis({
          host: cfg.host,
          port: cfg.port,
          password: cfg.password || undefined,
          db: cfg.db,
          maxRetriesPerRequest: 3,
          lazyConnect: false,
          enableReadyCheck: true,
        });
      },
    },
    CacheService,
  ],
  exports: [CacheService, REDIS_CLIENT],
})
export class CacheModule {}
