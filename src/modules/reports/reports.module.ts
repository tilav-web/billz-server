import { Module } from '@nestjs/common';

import { ReportsService } from './services/reports.service';
import { ReportsExportService } from './services/reports-export.service';
import { ReportsController } from './reports.controller';
import { SalesModule } from '../sales/sales.module';

@Module({
  imports: [SalesModule],
  providers: [ReportsService, ReportsExportService],
  controllers: [ReportsController],
  exports: [ReportsService],
})
export class ReportsModule {}
