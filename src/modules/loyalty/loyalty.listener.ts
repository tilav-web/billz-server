import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DataSource } from 'typeorm';

import { LoyaltyService } from './services/loyalty.service';
import { CustomersService } from '../customers/services/customers.service';

export interface SaleCompletedEvent {
  tenantId: string;
  saleId: string;
  branchId: string;
  customerId?: string | null;
  total: number;
}

@Injectable()
export class LoyaltyListener {
  private readonly logger = new Logger(LoyaltyListener.name);

  constructor(
    private readonly loyalty: LoyaltyService,
    private readonly customers: CustomersService,
    private readonly dataSource: DataSource,
  ) {}

  @OnEvent('sale.completed')
  async handleSaleCompleted(event: SaleCompletedEvent): Promise<void> {
    if (!event.customerId) return;
    try {
      const program = await this.loyalty.getActiveProgram(event.tenantId);
      await this.dataSource.transaction(async (em) => {
        // Mijoz statistikasi
        await this.customers.recordSale(
          em,
          event.tenantId,
          event.customerId!,
          event.total,
          new Date(),
        );

        // Cashback
        if (program && program.type === 'cashback') {
          const pct = parseFloat(program.cashbackPercent);
          const bonus = Math.round(((event.total * pct) / 100) * 100) / 100;
          if (bonus > 0) {
            await this.loyalty.earn(em, event.tenantId, event.customerId!, bonus, {
              refType: 'sale',
              refId: event.saleId,
              note: `Cashback ${pct}%`,
              expiryDays: program.bonusExpiryDays,
            });
          }
        }
      });
    } catch (err) {
      this.logger.error(`Loyalty award failed (sale ${event.saleId}): ${(err as Error).message}`);
    }
  }
}
