import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp, randomPhone } from './helpers/test-app';

/**
 * Multi-tenancy boundary app qatlamida (tenant_id filtrlash) ta'minlanadi.
 * Bu test ikki alohida tenant yaratib, biri ikkinchisining ma'lumotlarini
 * o'qiy olmasligini (list, get-by-id) tasdiqlaydi — regressiya himoyasi.
 * Batafsil: .agents/MULTITENANCY.md
 */
describe('Cross-tenant isolation (e2e)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;

  let accessA = '';
  let accessB = '';

  // Tenant A resurslari
  let productA = '';
  let customerA = '';
  let saleA = '';

  const authA = () => ({ Authorization: `Bearer ${accessA}` });
  const authB = () => ({ Authorization: `Bearer ${accessB}` });

  beforeAll(async () => {
    app = await createTestApp();
    server = app.getHttpServer();

    const regA = await request(server).post('/api/v1/auth/register-company').send({
      phone: randomPhone(),
      fullName: 'Owner A',
      password: 'StrongPass123',
      companyName: 'Tenant A Shop',
    });
    accessA = regA.body.data.accessToken;

    const regB = await request(server).post('/api/v1/auth/register-company').send({
      phone: randomPhone(),
      fullName: 'Owner B',
      password: 'StrongPass123',
      companyName: 'Tenant B Shop',
    });
    accessB = regB.body.data.accessToken;

    // event listenerlar (warehouse, cashbox, payment methods)
    await new Promise((r) => setTimeout(r, 700));

    // Tenant A: mahsulot
    const prod = await request(server)
      .post('/api/v1/products')
      .set(authA())
      .send({
        name: 'A maxfiy mahsulot',
        defaultVariant: { sku: `A-SECRET-${Date.now()}`, defaultPrice: '15000' },
      });
    productA = prod.body.data.id;

    // Tenant A: mijoz
    const cust = await request(server)
      .post('/api/v1/customers')
      .set(authA())
      .send({ fullName: 'A maxfiy mijoz', phone: randomPhone() });
    customerA = cust.body.data.id;

    // Tenant A: sotuv (qoldiq + smena bilan)
    const variantId = prod.body.data.variants[0].id;
    const wh = await request(server).get('/api/v1/inventory/warehouses').set(authA());
    const warehouseId = wh.body.data[0].id;
    const cb = await request(server).get('/api/v1/cashbox/cashboxes').set(authA());
    const cashboxId = cb.body.data[0].id;
    const sup = await request(server)
      .post('/api/v1/procurement/suppliers')
      .set(authA())
      .send({ name: 'A Supplier' });
    const po = await request(server)
      .post('/api/v1/procurement/purchases')
      .set(authA())
      .send({
        supplierId: sup.body.data.id,
        warehouseId,
        items: [{ variantId, quantity: 10, unitCost: 9000 }],
      });
    await request(server)
      .post(`/api/v1/procurement/purchases/${po.body.data.id}/confirm`)
      .set(authA());
    const shift = await request(server)
      .post('/api/v1/shifts/open')
      .set(authA())
      .send({ cashboxId, openingCash: 0 });
    const sale = await request(server)
      .post('/api/v1/sales')
      .set(authA())
      .send({
        shiftId: shift.body.data.id,
        items: [{ variantId, quantity: 1 }],
        payments: [{ methodCode: 'cash', amount: 15000 }],
      });
    saleA = sale.body.data.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('Setup: A resurslari yaratildi', () => {
    expect(productA).toBeTruthy();
    expect(customerA).toBeTruthy();
    expect(saleA).toBeTruthy();
  });

  describe('Products', () => {
    it("B ning ro'yxatida A ning mahsuloti yo'q", async () => {
      const res = await request(server).get('/api/v1/products').set(authB());
      expect(res.status).toBe(200);
      const ids = (res.body.data.items ?? []).map((p: { id: string }) => p.id);
      expect(ids).not.toContain(productA);
    });

    it("B A ning mahsulotini id bo'yicha ko'ra olmaydi (404)", async () => {
      const res = await request(server).get(`/api/v1/products/${productA}`).set(authB());
      expect(res.status).toBe(404);
    });
  });

  describe('Customers', () => {
    it("B ning ro'yxatida A ning mijozi yo'q", async () => {
      const res = await request(server).get('/api/v1/customers').set(authB());
      expect(res.status).toBe(200);
      const ids = (res.body.data.items ?? []).map((c: { id: string }) => c.id);
      expect(ids).not.toContain(customerA);
    });

    it("B A ning mijozini id bo'yicha ko'ra olmaydi (404)", async () => {
      const res = await request(server).get(`/api/v1/customers/${customerA}`).set(authB());
      expect(res.status).toBe(404);
    });
  });

  describe('Sales', () => {
    it("B A ning sotuvini id bo'yicha ko'ra olmaydi (404)", async () => {
      const res = await request(server).get(`/api/v1/sales/${saleA}`).set(authB());
      expect(res.status).toBe(404);
    });

    it("B ning sotuvlar ro'yxatida A ning sotuvi yo'q", async () => {
      const res = await request(server).get('/api/v1/sales').set(authB());
      expect(res.status).toBe(200);
      const ids = (res.body.data.items ?? []).map((s: { id: string }) => s.id);
      expect(ids).not.toContain(saleA);
    });
  });
});
