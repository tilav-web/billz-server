import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DataSource } from 'typeorm';

import { CashboxesService } from './services/cashboxes.service';
import { PaymentMethodsService } from './services/payment-methods.service';

interface BranchCreatedEvent {
  tenantId: string;
  branchId: string;
  branchName: string;
}

interface TenantCreatedEvent {
  tenantId: string;
}

@Injectable()
export class CashboxListeners {
  private readonly logger = new Logger(CashboxListeners.name);

  constructor(
    private readonly cashboxes: CashboxesService,
    private readonly paymentMethods: PaymentMethodsService,
    private readonly dataSource: DataSource,
  ) {}

  @OnEvent('tenant.created')
  async handleTenantCreated(event: TenantCreatedEvent): Promise<void> {
    try {
      await this.dataSource.transaction((em) =>
        this.paymentMethods.ensureDefaultsForTenant(em, event.tenantId),
      );
      this.logger.log(`Default to'lov usullari yaratildi: tenant=${event.tenantId}`);
    } catch (err) {
      this.logger.error(`To'lov usullari yaratib bo'lmadi: ${(err as Error).message}`);
    }
  }

  @OnEvent('branch.created')
  async handleBranchCreated(event: BranchCreatedEvent): Promise<void> {
    try {
      await this.dataSource.transaction((em) =>
        this.cashboxes.ensureDefaultForBranch(em, event.tenantId, event.branchId, event.branchName),
      );
      this.logger.log(`Default kassa yaratildi: branch=${event.branchId}`);
    } catch (err) {
      this.logger.error(`Kassa yaratib bo'lmadi: ${(err as Error).message}`);
    }
  }
}
