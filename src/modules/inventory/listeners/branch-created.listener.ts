import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DataSource } from 'typeorm';

import { WarehousesService } from '../services/warehouses.service';

export interface BranchCreatedEvent {
  tenantId: string;
  branchId: string;
  branchName: string;
}

@Injectable()
export class BranchCreatedListener {
  private readonly logger = new Logger(BranchCreatedListener.name);

  constructor(
    private readonly warehouses: WarehousesService,
    private readonly dataSource: DataSource,
  ) {}

  @OnEvent('branch.created')
  async handleBranchCreated(event: BranchCreatedEvent): Promise<void> {
    try {
      await this.dataSource.transaction(async (em) => {
        await this.warehouses.ensureDefaultForBranch(
          em,
          event.tenantId,
          event.branchId,
          event.branchName,
        );
      });
      this.logger.log(`Default ombor yaratildi: branch=${event.branchId}`);
    } catch (err) {
      this.logger.error(`Default ombor yaratib bo'lmadi: ${(err as Error).message}`);
    }
  }
}
