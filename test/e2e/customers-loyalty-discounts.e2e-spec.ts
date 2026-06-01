import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp, randomPhone } from './helpers/test-app';

describe('Sprint 5 — Customers + Loyalty + Discounts (e2e)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let access = '';
  let warehouseId = '';
  let cashboxId = '';
  let supplierId = '';
  let shiftId = '';
  let customerId = '';
  let variantId = '';

  const auth = () => ({ Authorization: `Bearer ${access}` });

  async function stockVariant(
    sku: string,
    price: number,
    cost: number,
    qty: number,
  ): Promise<string> {
    const prod = await request(server)
      .post('/api/v1/products')
      .set(auth())
      .send({ name: `P-${sku}`, defaultVariant: { sku, defaultPrice: String(price) } });
    const vId = prod.body.data.variants[0].id;
    const po = await request(server)
      .post('/api/v1/procurement/purchases')
      .set(auth())
      .send({
        supplierId,
        warehouseId,
        items: [{ variantId: vId, quantity: qty, unitCost: cost }],
      });
    await request(server)
      .post(`/api/v1/procurement/purchases/${po.body.data.id}/confirm`)
      .set(auth());
    return vId;
  }

  beforeAll(async () => {
    app = await createTestApp();
    server = app.getHttpServer();
    const reg = await request(server).post('/api/v1/auth/register-company').send({
      phone: randomPhone(),
      fullName: 'Loyalty Owner',
      password: 'StrongPass123',
      companyName: 'Loyalty Test Shop',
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
    variantId = await stockVariant(`L-${Date.now()}`, 10000, 6000, 200);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Customers', () => {
    it('Mijoz yaratiladi', async () => {
      const res = await request(server)
        .post('/api/v1/customers')
        .set(auth())
        .send({ fullName: 'Vali Aliyev', phone: '+998935550011' });
      expect(res.status).toBe(201);
      customerId = res.body.data.id;
    });

    it('Dublikat telefon — 400', async () => {
      const res = await request(server)
        .post('/api/v1/customers')
        .set(auth())
        .send({ fullName: 'Boshqa', phone: '+998935550011' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('CUSTOMER_PHONE_TAKEN');
    });

    it('Qidiruv (ism/telefon)', async () => {
      const res = await request(server).get('/api/v1/customers?search=Vali').set(auth());
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Discounts + coupon engine', () => {
    beforeAll(async () => {
      await request(server).post('/api/v1/discounts').set(auth()).send({
        name: '50k+',
        type: 'cart',
        valueType: 'fixed',
        value: '5000',
        minCartTotal: '50000',
      });
      await request(server)
        .post('/api/v1/coupons')
        .set(auth())
        .send({ code: 'SAVE10', valueType: 'percent', value: '10' });
    });

    it("Calculate: cart discount + coupon birga qo'llanadi", async () => {
      const res = await request(server)
        .post('/api/v1/sales/calculate')
        .set(auth())
        .send({
          warehouseId,
          items: [{ variantId, quantity: 10 }],
          customerId,
          couponCode: 'SAVE10',
        });
      expect(res.status).toBe(201);
      expect(res.body.data.subtotal).toBe(100000);
      // 5000 (cart) + 10000 (coupon 10%) = 15000
      expect(res.body.data.discountTotal).toBe(15000);
      expect(res.body.data.total).toBe(85000);
      const sources = res.body.data.appliedDiscounts.map((a: { source: string }) => a.source);
      expect(sources).toContain('discount');
      expect(sources).toContain('coupon');
    });
  });

  describe('Loyalty earn + spend', () => {
    it('Cashback dasturi yaratiladi', async () => {
      const res = await request(server)
        .post('/api/v1/loyalty/programs')
        .set(auth())
        .send({ name: 'Cashback 5%', type: 'cashback', cashbackPercent: 5, maxRedeemPercent: 50 });
      expect(res.status).toBe(201);
    });

    it('Sotuvdan keyin cashback hisoblanadi (listener)', async () => {
      await request(server)
        .post('/api/v1/sales')
        .set(auth())
        .send({
          shiftId,
          items: [{ variantId, quantity: 10 }],
          customerId,
          couponCode: 'SAVE10',
          payments: [{ methodCode: 'cash', amount: 85000 }],
        });
      // listener async — biroz kutamiz
      await new Promise((r) => setTimeout(r, 800));
      const bal = await request(server)
        .get(`/api/v1/loyalty/customers/${customerId}/balance`)
        .set(auth());
      // 85000 * 5% = 4250
      expect(bal.body.data.balance).toBe(4250);
    });

    it("Bonus bilan to'lov ishlaydi", async () => {
      const res = await request(server)
        .post('/api/v1/sales')
        .set(auth())
        .send({
          shiftId,
          items: [{ variantId, quantity: 1 }],
          customerId,
          payments: [
            { methodCode: 'bonus', amount: 4000 },
            { methodCode: 'cash', amount: 6000 },
          ],
        });
      expect(res.status).toBe(201);
      await new Promise((r) => setTimeout(r, 800));
      const bal = await request(server)
        .get(`/api/v1/loyalty/customers/${customerId}/balance`)
        .set(auth());
      // 4250 - 4000 spent + (10000*5% = 500 cashback) = 750
      expect(bal.body.data.balance).toBe(750);
    });

    it("Bonus limitidan oshiq to'lov — 400", async () => {
      const res = await request(server)
        .post('/api/v1/sales')
        .set(auth())
        .send({
          shiftId,
          items: [{ variantId, quantity: 1 }],
          customerId,
          payments: [{ methodCode: 'bonus', amount: 9000 }],
        });
      expect(res.status).toBe(400);
      // maxRedeemPercent 50% yoki balans yetmasligi
      expect(['BONUS_LIMIT', 'INSUFFICIENT_BONUS']).toContain(res.body.error.code);
    });

    it('Mijoz statistikasi yangilanadi', async () => {
      const res = await request(server).get(`/api/v1/customers/${customerId}`).set(auth());
      expect(res.body.data.salesCount).toBeGreaterThanOrEqual(2);
      expect(parseFloat(res.body.data.totalSpent)).toBeGreaterThan(0);
    });
  });

  describe('Customer groups', () => {
    it('Guruh yaratish (VIP 10%) va mijozni biriktirish', async () => {
      const group = await request(server)
        .post('/api/v1/customers/groups')
        .set(auth())
        .send({ name: 'VIP', discountPercent: 10 });
      expect(group.status).toBe(201);

      await request(server)
        .patch(`/api/v1/customers/${customerId}`)
        .set(auth())
        .send({ fullName: 'Vali Aliyev', groupId: group.body.data.id });

      // VIP mijoz uchun guruh chegirmasi qo'llanadi
      const calc = await request(server)
        .post('/api/v1/sales/calculate')
        .set(auth())
        .send({ warehouseId, items: [{ variantId, quantity: 1 }], customerId });
      // 10000 * 10% = 1000
      const groupApplied = calc.body.data.appliedDiscounts.find(
        (a: { source: string }) => a.source === 'customer_group',
      );
      expect(groupApplied).toBeTruthy();
      expect(calc.body.data.total).toBe(9000);
    });
  });
});
