import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Customer } from './entities/customer.entity';
import { CustomerGroup } from './entities/customer-group.entity';
import { CustomerAddress } from './entities/customer-address.entity';
import { CustomersService } from './services/customers.service';
import { CustomerGroupsService } from './services/customer-groups.service';
import { CustomersController } from './customers.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Customer, CustomerGroup, CustomerAddress])],
  providers: [CustomersService, CustomerGroupsService],
  controllers: [CustomersController],
  exports: [CustomersService, CustomerGroupsService, TypeOrmModule],
})
export class CustomersModule {}
