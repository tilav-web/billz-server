import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { PaymentMethod } from './entities/payment-method.entity';
import { Cashbox } from './entities/cashbox.entity';
import { CashMovement } from './entities/cash-movement.entity';
import { Expense } from './entities/expense.entity';
import { Income } from './entities/income.entity';

import { PaymentMethodsService } from './services/payment-methods.service';
import { CashboxesService } from './services/cashboxes.service';
import { CashMovementsService } from './services/cash-movements.service';
import { CashboxController } from './cashbox.controller';
import { CashboxListeners } from './cashbox.listeners';

@Module({
  imports: [TypeOrmModule.forFeature([PaymentMethod, Cashbox, CashMovement, Expense, Income])],
  providers: [PaymentMethodsService, CashboxesService, CashMovementsService, CashboxListeners],
  controllers: [CashboxController],
  exports: [PaymentMethodsService, CashboxesService, CashMovementsService, TypeOrmModule],
})
export class CashboxModule {}
