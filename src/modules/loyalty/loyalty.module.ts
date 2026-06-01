import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { LoyaltyProgram } from './entities/loyalty-program.entity';
import { LoyaltyAccount } from './entities/loyalty-account.entity';
import { LoyaltyTransaction } from './entities/loyalty-transaction.entity';
import { LoyaltyService } from './services/loyalty.service';
import { LoyaltyController } from './loyalty.controller';
import { LoyaltyListener } from './loyalty.listener';
import { CustomersModule } from '../customers/customers.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([LoyaltyProgram, LoyaltyAccount, LoyaltyTransaction]),
    CustomersModule,
  ],
  providers: [LoyaltyService, LoyaltyListener],
  controllers: [LoyaltyController],
  exports: [LoyaltyService],
})
export class LoyaltyModule {}
