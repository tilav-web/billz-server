import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

const TZ = 'Asia/Tashkent';

export type SalesGroupBy = 'day' | 'week' | 'month' | 'branch' | 'cashier' | 'product' | 'category';

export interface DateRange {
  from?: string;
  to?: string;
  // null/undefined = barcha filiallar; massiv = faqat shu filiallar (branch scope).
  branchIds?: string[] | null;
}

export interface SalesReportRow {
  bucket: string;
  label: string;
  salesCount: number;
  revenue: number;
  discount: number;
  cost: number;
  profit: number;
}

@Injectable()
export class ReportsService {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  // ─── Dashboard KPI ───────────────────────────────────────────────
  async dashboard(tenantId: string, branchIds?: string[] | null): Promise<Record<string, unknown>> {
    if (branchIds && branchIds.length === 0) {
      return { today: {}, month: {}, customersCount: 0 };
    }
    const scoped = branchIds && branchIds.length > 0;
    const branchFilter = scoped ? 'AND s.branch_id = ANY($2)' : '';
    const params: unknown[] = scoped ? [tenantId, branchIds] : [tenantId];

    const todayRows = await this.ds.query(
      `SELECT
         COUNT(*)::int AS sales_count,
         COALESCE(SUM(s.total),0)::float AS revenue,
         COALESCE(SUM(s.profit),0)::float AS profit
       FROM sales s
       WHERE s.tenant_id = $1 ${branchFilter}
         AND s.status != 'refunded'
         AND (s.created_at AT TIME ZONE '${TZ}')::date = (now() AT TIME ZONE '${TZ}')::date`,
      params,
    );
    const monthRows = await this.ds.query(
      `SELECT
         COUNT(*)::int AS sales_count,
         COALESCE(SUM(s.total),0)::float AS revenue,
         COALESCE(SUM(s.profit),0)::float AS profit,
         COALESCE(AVG(s.total),0)::float AS avg_check
       FROM sales s
       WHERE s.tenant_id = $1 ${branchFilter}
         AND s.status != 'refunded'
         AND date_trunc('month', s.created_at AT TIME ZONE '${TZ}')
             = date_trunc('month', now() AT TIME ZONE '${TZ}')`,
      params,
    );
    const customersCount = await this.ds.query(
      `SELECT COUNT(*)::int AS c FROM customers WHERE tenant_id = $1 AND deleted_at IS NULL`,
      [tenantId],
    );

    return {
      today: todayRows[0],
      month: monthRows[0],
      customersCount: customersCount[0].c,
    };
  }

  // ─── Sales report (groupBy) ──────────────────────────────────────
  async salesReport(
    tenantId: string,
    groupBy: SalesGroupBy,
    range: DateRange,
  ): Promise<SalesReportRow[]> {
    const { whereSql, params, nextIdx } = this.buildSalesWhere(tenantId, range);

    let bucketExpr: string;
    let labelExpr: string;
    let joinSql = '';
    let groupExpr: string;

    switch (groupBy) {
      case 'day':
        bucketExpr = `to_char((s.created_at AT TIME ZONE '${TZ}')::date, 'YYYY-MM-DD')`;
        labelExpr = bucketExpr;
        groupExpr = `(s.created_at AT TIME ZONE '${TZ}')::date`;
        break;
      case 'week':
        bucketExpr = `to_char(date_trunc('week', s.created_at AT TIME ZONE '${TZ}'), 'YYYY-MM-DD')`;
        labelExpr = bucketExpr;
        groupExpr = `date_trunc('week', s.created_at AT TIME ZONE '${TZ}')`;
        break;
      case 'month':
        bucketExpr = `to_char(date_trunc('month', s.created_at AT TIME ZONE '${TZ}'), 'YYYY-MM')`;
        labelExpr = bucketExpr;
        groupExpr = `date_trunc('month', s.created_at AT TIME ZONE '${TZ}')`;
        break;
      case 'branch':
        bucketExpr = 's.branch_id::text';
        joinSql = 'LEFT JOIN branches b ON b.id = s.branch_id';
        labelExpr = "COALESCE(b.name, 'N/A')";
        groupExpr = 's.branch_id, b.name';
        break;
      case 'cashier':
        bucketExpr = 's.cashier_user_id::text';
        joinSql = 'LEFT JOIN users u ON u.id = s.cashier_user_id';
        labelExpr = "COALESCE(u.full_name, 'N/A')";
        groupExpr = 's.cashier_user_id, u.full_name';
        break;
      default:
        bucketExpr = `to_char((s.created_at AT TIME ZONE '${TZ}')::date, 'YYYY-MM-DD')`;
        labelExpr = bucketExpr;
        groupExpr = `(s.created_at AT TIME ZONE '${TZ}')::date`;
    }

    // product/category — sale_items orqali
    if (groupBy === 'product' || groupBy === 'category') {
      return this.salesReportByItems(tenantId, groupBy, range);
    }

    const rows = await this.ds.query(
      `SELECT
         ${bucketExpr} AS bucket,
         ${labelExpr} AS label,
         COUNT(*)::int AS sales_count,
         COALESCE(SUM(s.total),0)::float AS revenue,
         COALESCE(SUM(s.discount_total),0)::float AS discount,
         COALESCE(SUM(s.cost_total),0)::float AS cost,
         COALESCE(SUM(s.profit),0)::float AS profit
       FROM sales s
       ${joinSql}
       WHERE ${whereSql} AND s.status != 'refunded'
       GROUP BY ${groupExpr}
       ORDER BY revenue DESC
       LIMIT 500`,
      params,
    );
    void nextIdx;
    return rows.map(this.mapRow);
  }

  private async salesReportByItems(
    tenantId: string,
    groupBy: 'product' | 'category',
    range: DateRange,
  ): Promise<SalesReportRow[]> {
    const conditions: string[] = ['s.tenant_id = $1', "s.status != 'refunded'"];
    const params: unknown[] = [tenantId];
    let idx = 2;
    if (range.from) {
      conditions.push(`s.created_at >= $${idx++}`);
      params.push(range.from);
    }
    if (range.to) {
      conditions.push(`s.created_at <= $${idx++}`);
      params.push(range.to);
    }
    if (range.branchIds && range.branchIds.length) {
      conditions.push(`s.branch_id = ANY($${idx++})`);
      params.push(range.branchIds);
    }
    const whereSql = conditions.join(' AND ');

    if (groupBy === 'product') {
      const rows = await this.ds.query(
        `SELECT
           si.variant_id::text AS bucket,
           MAX(si.product_name) AS label,
           COUNT(DISTINCT s.id)::int AS sales_count,
           COALESCE(SUM(si.line_total),0)::float AS revenue,
           COALESCE(SUM(si.discount),0)::float AS discount,
           COALESCE(SUM(si.cost_total),0)::float AS cost,
           COALESCE(SUM(si.line_total - si.cost_total),0)::float AS profit
         FROM sale_items si
         INNER JOIN sales s ON s.id = si.sale_id
         WHERE ${whereSql}
         GROUP BY si.variant_id
         ORDER BY revenue DESC
         LIMIT 500`,
        params,
      );
      return rows.map(this.mapRow);
    }

    // category
    const rows = await this.ds.query(
      `SELECT
         COALESCE(p.category_id::text, 'none') AS bucket,
         COALESCE(c.name, 'Kategoriyasiz') AS label,
         COUNT(DISTINCT s.id)::int AS sales_count,
         COALESCE(SUM(si.line_total),0)::float AS revenue,
         COALESCE(SUM(si.discount),0)::float AS discount,
         COALESCE(SUM(si.cost_total),0)::float AS cost,
         COALESCE(SUM(si.line_total - si.cost_total),0)::float AS profit
       FROM sale_items si
       INNER JOIN sales s ON s.id = si.sale_id
       INNER JOIN product_variants v ON v.id = si.variant_id
       INNER JOIN products p ON p.id = v.product_id
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE ${whereSql}
       GROUP BY p.category_id, c.name
       ORDER BY revenue DESC
       LIMIT 500`,
      params,
    );
    return rows.map(this.mapRow);
  }

  // ─── ABC analysis ────────────────────────────────────────────────
  async abcAnalysis(tenantId: string, range: DateRange): Promise<Array<Record<string, unknown>>> {
    const products = await this.salesReportByItems(tenantId, 'product', range);
    const totalRevenue = products.reduce((s, p) => s + p.revenue, 0);
    if (totalRevenue === 0) return [];
    let cumulative = 0;
    return products.map((p) => {
      // Klassni shu mahsulot QO'SHILISHIDAN OLDINGI kümulativ bo'yicha aniqlaymiz —
      // shunda 80% chegarasini kesib o'tuvchi mahsulot ham A bo'ladi (standart ABC).
      const cumBeforePercent = (cumulative / totalRevenue) * 100;
      cumulative += p.revenue;
      const cumPercent = (cumulative / totalRevenue) * 100;
      const klass = cumBeforePercent < 80 ? 'A' : cumBeforePercent < 95 ? 'B' : 'C';
      return {
        variantId: p.bucket,
        productName: p.label,
        revenue: p.revenue,
        profit: p.profit,
        revenueShare: Math.round((p.revenue / totalRevenue) * 10000) / 100,
        cumulativePercent: Math.round(cumPercent * 100) / 100,
        class: klass,
      };
    });
  }

  // ─── Hourly dynamics ─────────────────────────────────────────────
  async hourlyDynamics(
    tenantId: string,
    range: DateRange,
  ): Promise<Array<Record<string, unknown>>> {
    const { whereSql, params } = this.buildSalesWhere(tenantId, range);
    const rows = await this.ds.query(
      `SELECT
         EXTRACT(HOUR FROM (s.created_at AT TIME ZONE '${TZ}'))::int AS hour,
         COUNT(*)::int AS sales_count,
         COALESCE(SUM(s.total),0)::float AS revenue
       FROM sales s
       WHERE ${whereSql} AND s.status != 'refunded'
       GROUP BY hour
       ORDER BY hour`,
      params,
    );
    return rows;
  }

  // ─── Inventory value (cost) ──────────────────────────────────────
  async inventoryValue(tenantId: string, warehouseId?: string): Promise<Record<string, unknown>> {
    const whFilter = warehouseId ? 'AND st.warehouse_id = $2' : '';
    const params = warehouseId ? [tenantId, warehouseId] : [tenantId];
    const rows = await this.ds.query(
      `SELECT
         COUNT(DISTINCT st.variant_id)::int AS sku_count,
         COALESCE(SUM(st.quantity),0)::float AS total_qty,
         COALESCE(SUM(st.quantity * st.avg_cost),0)::float AS total_cost_value
       FROM stock st
       WHERE st.tenant_id = $1 ${whFilter}`,
      params,
    );
    return rows[0];
  }

  async lowStock(tenantId: string, warehouseId?: string): Promise<Array<Record<string, unknown>>> {
    const whFilter = warehouseId ? 'AND st.warehouse_id = $2' : '';
    const params = warehouseId ? [tenantId, warehouseId] : [tenantId];
    return this.ds.query(
      `SELECT st.variant_id::text, st.warehouse_id::text, st.quantity::float,
              st.low_stock_threshold::float, v.sku, p.name AS product_name
       FROM stock st
       INNER JOIN product_variants v ON v.id = st.variant_id
       INNER JOIN products p ON p.id = v.product_id
       WHERE st.tenant_id = $1 ${whFilter}
         AND st.low_stock_threshold IS NOT NULL
         AND st.quantity <= st.low_stock_threshold
       ORDER BY st.quantity ASC
       LIMIT 200`,
      params,
    );
  }

  // ─── Customer ranking ────────────────────────────────────────────
  async topCustomers(
    tenantId: string,
    range: DateRange,
    limit = 20,
  ): Promise<Array<Record<string, unknown>>> {
    const conditions: string[] = [
      's.tenant_id = $1',
      "s.status != 'refunded'",
      's.customer_id IS NOT NULL',
    ];
    const params: unknown[] = [tenantId];
    let idx = 2;
    if (range.from) {
      conditions.push(`s.created_at >= $${idx++}`);
      params.push(range.from);
    }
    if (range.to) {
      conditions.push(`s.created_at <= $${idx++}`);
      params.push(range.to);
    }
    if (range.branchIds && range.branchIds.length) {
      conditions.push(`s.branch_id = ANY($${idx++})`);
      params.push(range.branchIds);
    }
    params.push(limit);
    return this.ds.query(
      `SELECT c.id::text AS customer_id, c.full_name, c.phone,
              COUNT(s.id)::int AS sales_count,
              COALESCE(SUM(s.total),0)::float AS total_spent,
              COALESCE(AVG(s.total),0)::float AS avg_check
       FROM sales s
       INNER JOIN customers c ON c.id = s.customer_id
       WHERE ${conditions.join(' AND ')}
       GROUP BY c.id
       ORDER BY total_spent DESC
       LIMIT $${idx}`,
      params,
    );
  }

  // ─── Internal ────────────────────────────────────────────────────
  private buildSalesWhere(
    tenantId: string,
    range: DateRange,
  ): { whereSql: string; params: unknown[]; nextIdx: number } {
    const conditions: string[] = ['s.tenant_id = $1'];
    const params: unknown[] = [tenantId];
    let idx = 2;
    if (range.from) {
      conditions.push(`s.created_at >= $${idx++}`);
      params.push(range.from);
    }
    if (range.to) {
      conditions.push(`s.created_at <= $${idx++}`);
      params.push(range.to);
    }
    if (range.branchIds && range.branchIds.length) {
      conditions.push(`s.branch_id = ANY($${idx++})`);
      params.push(range.branchIds);
    }
    return { whereSql: conditions.join(' AND '), params, nextIdx: idx };
  }

  private mapRow(r: {
    bucket: string;
    label: string;
    sales_count: number;
    revenue: number;
    discount: number;
    cost: number;
    profit: number;
  }): SalesReportRow {
    return {
      bucket: r.bucket,
      label: r.label,
      salesCount: r.sales_count,
      revenue: r.revenue,
      discount: r.discount,
      cost: r.cost,
      profit: r.profit,
    };
  }
}
