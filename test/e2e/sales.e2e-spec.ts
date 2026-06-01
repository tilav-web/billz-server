import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp, randomPhone } from './helpers/test-app';

describe('Sprint 4 — Sales / POS + Cashbox (e2e)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let access = '';
  let warehouseId = '';
  let cashboxId = '';
  let supplierId = '';

  const auth = () => ({ Authorization: `Bearer ${access}` });

  async function stockedVariant(
    sku: string,
    price: number,
    cost: number,
    qty: number,
  ): Promise<string> {
    const prod = await request(server)
      .post('/api/v1/products')
      .set(auth())
      .send({ name: `P-${sku}`, defaultVariant: { sku, defaultPrice: String(price) } });
    const variantId = prod.body.data.variants[0].id;
    const po = await request(server)
      .post('/api/v1/procurement/purchases')
      .set(auth())
      .send({ supplierId, warehouseId, items: [{ variantId, quantity: qty, unitCost: cost }] });
    await request(server)
      .post(`/api/v1/procurement/purchases/${po.body.data.id}/confirm`)
      .set(auth());
    return variantId;
  }

  async function openShift(openingCash = 100000): Promise<string> {
    const res = await request(server)
      .post('/api/v1/shifts/open')
      .set(auth())
      .send({ cashboxId, openingCash });
    return res.body.data.id;
  }

  beforeAll(async () => {
    app = await createTestApp();
    server = app.getHttpServer();

    const reg = await request(server).post('/api/v1/auth/register-company').send({
      phone: randomPhone(),
      fullName: 'Sales Owner',
      password: 'StrongPass123',
      companyName: 'Sales Test Shop',
    });
    access = reg.body.data.accessToken;
    await new Promise((r) => setTimeout(r, 600)); // event listeners (warehouse, cashbox, payment methods)

    const wh = await request(server).get('/api/v1/inventory/warehouses').set(auth());
    warehouseId = wh.body.data[0].id;
    const cb = await request(server).get('/api/v1/cashbox/cashboxes').set(auth());
    cashboxId = cb.body.data[0].id;
    const sup = await request(server)
      .post('/api/v1/procurement/suppliers')
      .set(auth())
      .send({ name: 'Sales Supplier' });
    supplierId = sup.body.data.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Setup', () => {
    it('Payment methods avto-seed qilingan', async () => {
      const res = await request(server).get('/api/v1/cashbox/payment-methods').set(auth());
      expect(res.status).toBe(200);
      const codes = res.body.data.map((m: { code: string }) => m.code);
      expect(codes).toContain('cash');
      expect(codes).toContain('card');
    });

    it('Default cashbox avto-yaratilgan', () => {
      expect(cashboxId).toBeTruthy();
    });
  });

  describe('Shift lifecycle', () => {
    it('Smena ochiladi', async () => {
      const res = await request(server)
        .post('/api/v1/shifts/open')
        .set(auth())
        .send({ cashboxId, openingCash: 100000 });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('open');
      expect(parseFloat(res.body.data.openingCash)).toBe(100000);
    });

    it('Bitta kassada ikkinchi smena ochilmaydi', async () => {
      const res = await request(server)
        .post('/api/v1/shifts/open')
        .set(auth())
        .send({ cashboxId, openingCash: 0 });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('SHIFT_ALREADY_OPEN');
    });

    it('Smena yopiladi va Z-report keladi', async () => {
      const current = await request(server).get('/api/v1/shifts/current').set(auth());
      const shiftId = current.body.data.id;
      const res = await request(server)
        .post(`/api/v1/shifts/${shiftId}/close`)
        .set(auth())
        .send({ countedCash: 100000 });
      expect(res.status).toBe(201);
      expect(res.body.data.shift.status).toBe('closed');
      expect(res.body.data.zReport).toBeDefined();
      expect(parseFloat(res.body.data.zReport.expectedCash)).toBe(100000);
      expect(parseFloat(res.body.data.zReport.cashDifference)).toBe(0);
    });
  });

  describe('Sale flow', () => {
    let shiftId = '';
    let variantId = '';
    let saleId = '';

    it('Setup: variant + qoldiq + smena', async () => {
      variantId = await stockedVariant(`SALE-${Date.now()}`, 12000, 8000, 100);
      shiftId = await openShift(200000);
      expect(shiftId).toBeTruthy();
    });

    it("Calculate to'g'ri hisoblaydi (2@12000, 1000 chegirma)", async () => {
      const res = await request(server)
        .post('/api/v1/sales/calculate')
        .set(auth())
        .send({ warehouseId, items: [{ variantId, quantity: 2, discount: 1000 }] });
      expect(res.status).toBe(201);
      expect(res.body.data.subtotal).toBe(24000);
      expect(res.body.data.total).toBe(23000);
      expect(res.body.data.costTotal).toBe(16000);
      expect(res.body.data.profit).toBe(7000);
    });

    it('Sotuv yaratiladi, qaytim hisoblanadi', async () => {
      const res = await request(server)
        .post('/api/v1/sales')
        .set(auth())
        .set('Idempotency-Key', `sale-${Date.now()}`)
        .send({
          shiftId,
          items: [{ variantId, quantity: 2, discount: 1000 }],
          payments: [{ methodCode: 'cash', amount: 25000 }],
        });
      expect(res.status).toBe(201);
      expect(parseFloat(res.body.data.total)).toBe(23000);
      expect(parseFloat(res.body.data.changeAmount)).toBe(2000);
      expect(parseFloat(res.body.data.profit)).toBe(7000);
      expect(res.body.data.items).toHaveLength(1);
      saleId = res.body.data.id;
    });

    it('Qoldiq kamayadi (100 → 98)', async () => {
      const res = await request(server)
        .get(`/api/v1/inventory/stock?variantId=${variantId}`)
        .set(auth());
      expect(parseFloat(res.body.data[0].quantity)).toBe(98);
    });

    it("Yetarli bo'lmagan to'lov — 400", async () => {
      const res = await request(server)
        .post('/api/v1/sales')
        .set(auth())
        .send({
          shiftId,
          items: [{ variantId, quantity: 1 }],
          payments: [{ methodCode: 'cash', amount: 5000 }],
        });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INSUFFICIENT_PAYMENT');
    });

    it('Idempotency: bir xil key → bir xil sotuv', async () => {
      const key = `idem-${Date.now()}`;
      const first = await request(server)
        .post('/api/v1/sales')
        .set(auth())
        .set('Idempotency-Key', key)
        .send({
          shiftId,
          items: [{ variantId, quantity: 1 }],
          payments: [{ methodCode: 'cash', amount: 12000 }],
        });
      const second = await request(server)
        .post('/api/v1/sales')
        .set(auth())
        .set('Idempotency-Key', key)
        .send({
          shiftId,
          items: [{ variantId, quantity: 1 }],
          payments: [{ methodCode: 'cash', amount: 12000 }],
        });
      expect(first.body.data.id).toBe(second.body.data.id);
    });

    it('Qaytarish (1 dona) — qoldiq qaytadi', async () => {
      const sale = await request(server).get(`/api/v1/sales/${saleId}`).set(auth());
      const saleItemId = sale.body.data.items[0].id;

      const ret = await request(server)
        .post(`/api/v1/sales/${saleId}/refund`)
        .set(auth())
        .send({
          shiftId,
          items: [{ saleItemId, quantity: 1 }],
          reason: 'defective',
        });
      expect(ret.status).toBe(201);
      expect(parseFloat(ret.body.data.total)).toBeGreaterThan(0);

      const after = await request(server).get(`/api/v1/sales/${saleId}`).set(auth());
      expect(after.body.data.status).toBe('partially_refunded');
    });

    it("Sotilgandan ko'p qaytarish — 400", async () => {
      const sale = await request(server).get(`/api/v1/sales/${saleId}`).set(auth());
      const saleItemId = sale.body.data.items[0].id;
      const res = await request(server)
        .post(`/api/v1/sales/${saleId}/refund`)
        .set(auth())
        .send({ shiftId, items: [{ saleItemId, quantity: 99 }] });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('RETURN_EXCEEDS_SOLD');
    });
  });

  describe('Cashbox — expense/income', () => {
    it('Xarajat yoziladi', async () => {
      const res = await request(server)
        .post('/api/v1/cashbox/expenses')
        .set(auth())
        .send({ cashboxId, category: 'utilities', amount: 50000, note: 'Svet' });
      expect(res.status).toBe(201);
      expect(parseFloat(res.body.data.amount)).toBe(50000);
    });

    it('Daromad yoziladi', async () => {
      const res = await request(server)
        .post('/api/v1/cashbox/incomes')
        .set(auth())
        .send({ cashboxId, source: 'rent', amount: 30000 });
      expect(res.status).toBe(201);
    });
  });

  describe('Z-report cash math', () => {
    it('opening + naqd sotuv − xarajat = expected', async () => {
      // Yangi kassa + smena
      const cb = await request(server)
        .post('/api/v1/cashbox/cashboxes')
        .set(auth())
        .send({
          branchId: (await request(server).get('/api/v1/branches').set(auth())).body.data[0].id,
          name: 'Z-test kassa',
        });
      const zCashbox = cb.body.data.id;

      const shift = await request(server)
        .post('/api/v1/shifts/open')
        .set(auth())
        .send({ cashboxId: zCashbox, openingCash: 50000 });
      const shiftId = shift.body.data.id;

      const variantId = await stockedVariant(`Z-${Date.now()}`, 10000, 5000, 50);
      // naqd sotuv 10000 (1 dona, aniq to'lov)
      await request(server)
        .post('/api/v1/sales')
        .set(auth())
        .send({
          shiftId,
          items: [{ variantId, quantity: 1 }],
          payments: [{ methodCode: 'cash', amount: 10000 }],
        });
      // xarajat 5000
      await request(server)
        .post('/api/v1/cashbox/expenses')
        .set(auth())
        .send({ cashboxId: zCashbox, amount: 5000 });

      // expected = 50000 + 10000 − 5000 = 55000
      const close = await request(server)
        .post(`/api/v1/shifts/${shiftId}/close`)
        .set(auth())
        .send({ countedCash: 55000 });
      expect(parseFloat(close.body.data.zReport.expectedCash)).toBe(55000);
      expect(parseFloat(close.body.data.zReport.cashDifference)).toBe(0);
    });
  });
});
