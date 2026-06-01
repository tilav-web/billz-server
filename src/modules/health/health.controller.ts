import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckError,
  HealthCheckService,
  HealthIndicatorResult,
  TypeOrmHealthIndicator,
  MemoryHealthIndicator,
} from '@nestjs/terminus';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

import { Public } from '../../common/decorators/public.decorator';
import { CacheService } from '../../infrastructure/cache/cache.service';
import { SearchService } from '../../infrastructure/search/search.service';

@ApiTags('health')
@Controller({ path: 'health', version: VERSION_NEUTRAL })
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly db: TypeOrmHealthIndicator,
    private readonly memory: MemoryHealthIndicator,
    private readonly cache: CacheService,
    private readonly search: SearchService,
  ) {}

  @Public()
  @Get()
  @HealthCheck()
  @ApiOperation({ summary: 'Liveness/readiness tekshiruvi (DB + Redis + Meili + xotira)' })
  check() {
    return this.health.check([
      () => this.db.pingCheck('database', { timeout: 1500 }),
      () => this.checkExternal('redis', () => this.cache.ping()),
      () => this.checkExternal('meilisearch', () => this.search.isHealthy()),
      // Heap va RSS chegaralari sezilarli — alert sifatida ishlatamiz, hard fail emas.
      () => this.memory.checkHeap('memory_heap', 1024 * 1024 * 1024),
      () => this.memory.checkRSS('memory_rss', 2 * 1024 * 1024 * 1024),
    ]);
  }

  private async checkExternal(
    key: string,
    probe: () => Promise<boolean>,
  ): Promise<HealthIndicatorResult> {
    try {
      const ok = await probe();
      if (!ok) throw new Error('unhealthy');
      return { [key]: { status: 'up' } };
    } catch (err) {
      throw new HealthCheckError(`${key} down`, {
        [key]: { status: 'down', message: (err as Error).message },
      });
    }
  }
}
