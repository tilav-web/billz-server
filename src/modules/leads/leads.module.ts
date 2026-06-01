import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Lead } from './entities/lead.entity';
import { LeadActivity } from './entities/lead-activity.entity';
import { LeadsService } from './leads.service';
import { LeadsPublicController } from './leads-public.controller';
import { LeadsAdminController } from './leads-admin.controller';
import { TenantsModule } from '../tenants/tenants.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [TypeOrmModule.forFeature([Lead, LeadActivity]), TenantsModule, UsersModule],
  providers: [LeadsService],
  controllers: [LeadsPublicController, LeadsAdminController],
  exports: [LeadsService],
})
export class LeadsModule {}
