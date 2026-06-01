import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp, randomPhone } from './helpers/test-app';

describe('Sprint 6 — Reports & Analytics (e2e)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let access = '';
  let warehouseId = '';
  let cashboxId = '';
  let supplierId = '';
  let shiftId = '';
  let variantId = '';

  const auth = () => ({ Authorization: `Bearer ${access}` });

  beforeAll(async () => {
    app = await createTestApp();
    server = app.getHttpServer();
    const reg = await request(server).post('/api/v1/auth/register-company').send({
      phone: randomPhone(),
      fullName: 'Reports Owner',
      password: 'StrongPass123',
      companyName: 'Reports Test Shop',
    });
    access = reg.body.data.accessToken;
    await new Promise((r) => setTimeout(r, 600));

    warehouseId = (await request(server).get('/api/v1/inventory/warehouses').set(auth())).body
      .data[0].id;
    cashboxId = (await request(server).get('/api/v1/cashbox/cashboxes').set(auth())).body.data[0]
      .id;
    supplierId = (
      await request(server).post('/api/v1/procurement/suppliers').set(auth()).send({ name: 'Sup' })
    ).body.data.id;
    shiftId = (
      await request(server)
        .post('/api/v1/shifts/open')
        .set(auth())
        .send({ cashboxId, openingCash: 0 })
    ).body.data.id;

    // Mahsulot + qoldiq
    const prod = await request(server)
      .post('/api/v1/products')
      .set(auth())
      .send({
        name: 'Report Product',
        defaultVariant: { sku: `RP-${Date.now()}`, defaultPrice: '20000' },
      });
    variantId = prod.body.data.variants[0].id;
    const po = await request(server)
      .post('/api/v1/procurement/purchases')
      .set(auth())
      .send({ supplierId, warehouseId, items: [{ variantId, quantity: 100, unitCost: 12000 }] });
    await request(server)
      .post(`/api/v1/procurement/purchases/${po.body.data.id}/confirm`)
      .set(auth());

    // 3 ta sotuv (har biri 2 dona = 40000, cost 24000, profit 16000)
    for (let i = 0; i < 3; i++) {
      await request(server)
        .post('/api/v1/sales')
        .set(auth())
        .send({
          shiftId,
          items: [{ variantId, quantity: 2 }],
          payments: [{ methodCode: 'cash', amount: 40000 }],
        });
    }
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Dashboard', () => {
    it('KPI bugungi sotuvni qaytaradi', async () => {
      const res = await request(server).get('/api/v1/reports/dashboard').set(auth());
      expect(res.status).toBe(200);
      expect(res.body.data.today.sales_count).toBe(3);
      expect(res.body.data.today.revenue).toBe(120000);
      expect(res.body.data.today.profit).toBe(48000);
    });
  });

  describe('Sales report', () => {
    it('groupBy=day', async () => {
      const res = await request(server).get('/api/v1/reports/sales?groupBy=day').set(auth());
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      const total = res.body.data.reduce((s: number, r: { revenue: number }) => s + r.revenue, 0);
      expect(total).toBe(120000);
    });

    it('groupBy=product', async () => {
      const res = await request(server).get('/api/v1/reports/sales?groupBy=product').set(auth());
      expect(res.status).toBe(200);
      expect(res.body.data[0].revenue).toBe(120000);
      expect(res.body.data[0].profit).toBe(48000);
    });

    it('groupBy=cashier', async () => {
      const res = await request(server).get('/api/v1/reports/sales?groupBy=cashier').set(auth());
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBe(1);
    });
  });

  describe('ABC analysis', () => {
    it('mahsulotlarni A/B/C ga ajratadi', async () => {
      const res = await request(server).get('/api/v1/reports/products/abc').set(auth());
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
      expect(res.body.data[0].class).toBe('A');
      expect(res.body.data[0].revenueShare).toBe(100);
    });
  });

  describe('Hourly dynamics', () => {
    it("soatlar bo'yicha sotuv", async () => {
      const res = await request(server).get('/api/v1/reports/sales/hourly').set(auth());
      expect(res.status).toBe(200);
      const totalCount = res.body.data.reduce(
        (s: number, r: { sales_count: number }) => s + r.sales_count,
        0,
      );
      expect(totalCount).toBe(3);
    });
  });

  describe('Inventory value', () => {
    it('qoldiq tan narx qiymati', async () => {
      // 94 dona qoldi (100 - 6 sotildi) * 12000 = 1128000
      const res = await request(server).get('/api/v1/reports/inventory/value').set(auth());
      expect(res.status).toBe(200);
      expect(res.body.data.total_qty).toBe(94);
      expect(res.body.data.total_cost_value).toBe(1128000);
    });
  });

  describe('X-report', () => {
    it('joriy smena holati', async () => {
      const res = await request(server)
        .get(`/api/v1/reports/shifts/${shiftId}/x-report`)
        .set(auth());
      expect(res.status).toBe(200);
      expect(res.body.data.salesCount).toBe(3);
      expect(parseFloat(res.body.data.salesTotal)).toBe(120000);
    });
  });

  describe('Excel export', () => {
    it('sotuv hisoboti XLSX', async () => {
      const res = await request(server)
        .get('/api/v1/reports/export/sales?groupBy=day')
        .set(auth())
        .responseType('blob');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('spreadsheet');
      expect(res.body.length).toBeGreaterThan(100);
    });
  });
});
