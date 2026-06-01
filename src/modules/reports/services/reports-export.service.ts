import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';

import { DateRange, ReportsService, SalesGroupBy } from './reports.service';

@Injectable()
export class ReportsExportService {
  constructor(private readonly reports: ReportsService) {}

  async exportSalesXlsx(
    tenantId: string,
    groupBy: SalesGroupBy,
    range: DateRange,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const rows = await this.reports.salesReport(tenantId, groupBy, range);
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet('Sales report');
    sheet.columns = [
      { header: 'Label', key: 'label', width: 30 },
      { header: 'Sales', key: 'salesCount', width: 12 },
      { header: 'Revenue', key: 'revenue', width: 16 },
      { header: 'Discount', key: 'discount', width: 14 },
      { header: 'Cost', key: 'cost', width: 16 },
      { header: 'Profit', key: 'profit', width: 16 },
    ];
    for (const r of rows) {
      sheet.addRow({
        label: r.label,
        salesCount: r.salesCount,
        revenue: r.revenue,
        discount: r.discount,
        cost: r.cost,
        profit: r.profit,
      });
    }
    // Jami qator
    sheet.addRow({
      label: 'JAMI',
      salesCount: rows.reduce((s, r) => s + r.salesCount, 0),
      revenue: rows.reduce((s, r) => s + r.revenue, 0),
      discount: rows.reduce((s, r) => s + r.discount, 0),
      cost: rows.reduce((s, r) => s + r.cost, 0),
      profit: rows.reduce((s, r) => s + r.profit, 0),
    });

    const buf = await wb.xlsx.writeBuffer();
    return {
      buffer: Buffer.from(buf),
      filename: `sales-report-${groupBy}-${Date.now()}.xlsx`,
    };
  }
}
