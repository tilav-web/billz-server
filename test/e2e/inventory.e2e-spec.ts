import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp, randomPhone } from './helpers/test-app';

describe('Sprint 3 — Inventory + Procurement (e2e)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let access = '';
  let warehouseId = '';
  let supplierId = '';

  const auth = () => ({ Authorization: `Bearer ${access}` });

  async function createProduct(
    name: string,
    sku: string,
    costMethod?: 'moving_average' | 'fifo',
  ): Promise<string> {
    const res = await request(server)
      .post('/api/v1/products')
      .set(auth())
      .send({
        name,
        ...(costMethod ? { costMethod } : {}),
        defaultVariant: { sku },
      });
    return res.body.data.variants[0].id;
  }

  async function confirmPurchase(variantId: string, qty: number, cost: number): Promise<void> {
    const po = await request(server)
      .post('/api/v1/procurement/purchases')
      .set(auth())
      .send({
        supplierId,
        warehouseId,
        items: [{ variantId, quantity: qty, unitCost: cost }],
      });
    await request(server)
      .post(`/api/v1/procurement/purchases/${po.body.data.id}/confirm`)
      .set(auth())
      .expect(201);
  }

  async function getStock(
    variantId: string,
  ): Promise<{ quantity: string; avgCost: string } | null> {
    const res = await request(server)
      .get(`/api/v1/inventory/stock?variantId=${variantId}`)
      .set(auth());
    return res.body.data[0] ?? null;
  }

  beforeAll(async () => {
    app = await createTestApp();
    server = app.getHttpServer();

    const reg = await request(server).post('/api/v1/auth/register-company').send({
      phone: randomPhone(),
      fullName: 'Inventory Owner',
      password: 'StrongPass123',
      companyName: 'Inventory Test Shop',
    });
    access = reg.body.data.accessToken;

    // Event listener default warehouse yaratguncha biroz kutamiz
    await new Promise((r) => setTimeout(r, 500));

    const wh = await request(server).get('/api/v1/inventory/warehouses').set(auth());
    warehouseId = wh.body.data[0].id;

    const sup = await request(server)
      .post('/api/v1/procurement/suppliers')
      .set(auth())
      .send({ name: 'Test Supplier' });
    supplierId = sup.body.data.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Warehouse', () => {
    it('Default ombor avtomatik yaratilgan', () => {
      expect(warehouseId).toBeTruthy();
    });
  });

  describe('Purchase → stock + moving average cost', () => {
    let variantId = '';

    it('Mahsulot va birinchi kirim (100 @ 10000)', async () => {
      variantId = await createProduct('MA Product', `MA-${Date.now()}`);
      await confirmPurchase(variantId, 100, 10000);
      const stock = await getStock(variantId);
      expect(parseFloat(stock!.quantity)).toBe(100);
      expect(parseFloat(stock!.avgCost)).toBe(10000);
    });

    it("Ikkinchi kirim moving average ni to'g'ri hisoblaydi (50 @ 16000 → 12000)", async () => {
      await confirmPurchase(variantId, 50, 16000);
      const stock = await getStock(variantId);
      expect(parseFloat(stock!.quantity)).toBe(150);
      expect(parseFloat(stock!.avgCost)).toBe(12000);
    });

    it("Supplier qarz balansi to'g'ri (100*10000 + 50*16000 = 1800000)", async () => {
      const res = await request(server)
        .get(`/api/v1/procurement/suppliers/${supplierId}`)
        .set(auth());
      expect(parseFloat(res.body.data.balance)).toBe(1800000);
    });
  });

  describe('FIFO cost method', () => {
    let variantId = '';

    it('FIFO: 2 qatlam (10@1000 + 10@2000), write-off 15 → COGS 20000', async () => {
      variantId = await createProduct('FIFO Product', `FIFO-${Date.now()}`, 'fifo');
      await confirmPurchase(variantId, 10, 1000);
      await confirmPurchase(variantId, 10, 2000);

      const wo = await request(server)
        .post('/api/v1/inventory/write-offs')
        .set(auth())
        .send({
          warehouseId,
          reason: 'damage',
          items: [{ variantId, quantity: 15 }],
        });
      expect(wo.status).toBe(201);
      // FIFO: 10@1000 + 5@2000 = 10000 + 10000 = 20000
      expect(parseFloat(wo.body.data.totalCost)).toBe(20000);

      const stock = await getStock(variantId);
      expect(parseFloat(stock!.quantity)).toBe(5);
    });
  });

  describe('Negative stock guard', () => {
    it("Qoldiqdan ko'p write-off → INSUFFICIENT_STOCK", async () => {
      const variantId = await createProduct('Guard Product', `GRD-${Date.now()}`);
      await confirmPurchase(variantId, 5, 1000);
      const res = await request(server)
        .post('/api/v1/inventory/write-offs')
        .set(auth())
        .send({ warehouseId, items: [{ variantId, quantity: 100 }] });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    });
  });

  describe('Transfer between warehouses', () => {
    it("Ko'chirish: from kamayadi, to oshadi", async () => {
      // Ikkinchi filial + ombor yaratamiz
      const branch = await request(server)
        .post('/api/v1/branches')
        .set(auth())
        .send({ name: 'Ikkinchi filial' });
      await new Promise((r) => setTimeout(r, 400));
      const whs = await request(server).get('/api/v1/inventory/warehouses').set(auth());
      const secondWh = whs.body.data.find(
        (w: { branchId: string; id: string }) => w.branchId === branch.body.data.id,
      );
      expect(secondWh).toBeTruthy();

      const variantId = await createProduct('Transfer Product', `TRF-${Date.now()}`);
      await confirmPurchase(variantId, 30, 5000);

      const transfer = await request(server)
        .post('/api/v1/inventory/transfers')
        .set(auth())
        .send({
          fromWarehouseId: warehouseId,
          toWarehouseId: secondWh.id,
          items: [{ variantId, quantity: 10 }],
        });
      expect(transfer.status).toBe(201);
      expect(transfer.body.data.status).toBe('completed');

      const fromStock = await request(server)
        .get(`/api/v1/inventory/stock?warehouseId=${warehouseId}&variantId=${variantId}`)
        .set(auth());
      // variantId filter warehouse-agnostic — barcha omborlarni qaytaradi
      const all = fromStock.body.data;
      const fromRow = all.find((s: { warehouseId: string }) => s.warehouseId === warehouseId);
      const toRow = all.find((s: { warehouseId: string }) => s.warehouseId === secondWh.id);
      expect(parseFloat(fromRow.quantity)).toBe(20);
      expect(parseFloat(toRow.quantity)).toBe(10);
    });
  });

  describe('Stocktaking', () => {
    it("Inventarizatsiya: farq stocktaking_adjustment movement bo'ladi", async () => {
      const variantId = await createProduct('Stocktake Product', `STK-${Date.now()}`);
      await confirmPurchase(variantId, 50, 3000);

      const st = await request(server)
        .post('/api/v1/inventory/stocktakings')
        .set(auth())
        .send({ warehouseId, note: 'Test inventarizatsiya' });
      expect(st.status).toBe(201);
      const stId = st.body.data.id;

      // Sanab: 45 topildi (5 kam)
      await request(server)
        .post(`/api/v1/inventory/stocktakings/${stId}/items`)
        .set(auth())
        .send({ items: [{ variantId, countedQuantity: 45 }] })
        .expect(201);

      const fin = await request(server)
        .post(`/api/v1/inventory/stocktakings/${stId}/finalize`)
        .set(auth());
      expect(fin.status).toBe(201);
      expect(fin.body.data.adjustments).toBe(1);

      const stock = await getStock(variantId);
      expect(parseFloat(stock!.quantity)).toBe(45);
    });
  });

  describe('Supplier return', () => {
    it('Qaytarish: qoldiq kamayadi, supplier qarzi kamayadi', async () => {
      const sup = await request(server)
        .post('/api/v1/procurement/suppliers')
        .set(auth())
        .send({ name: 'Return Supplier' });
      const supId = sup.body.data.id;

      const variantId = await createProduct('Return Product', `RET-${Date.now()}`);
      // 20 @ 5000 kirim qarzga → balance 100000
      const po = await request(server)
        .post('/api/v1/procurement/purchases')
        .set(auth())
        .send({
          supplierId: supId,
          warehouseId,
          items: [{ variantId, quantity: 20, unitCost: 5000 }],
        });
      await request(server)
        .post(`/api/v1/procurement/purchases/${po.body.data.id}/confirm`)
        .set(auth());

      // 5 dona qaytarish @ 5000 = 25000
      const ret = await request(server)
        .post('/api/v1/procurement/returns')
        .set(auth())
        .send({
          supplierId: supId,
          warehouseId,
          items: [{ variantId, quantity: 5, unitCost: 5000 }],
        });
      expect(ret.status).toBe(201);

      const supplier = await request(server)
        .get(`/api/v1/procurement/suppliers/${supId}`)
        .set(auth());
      // 100000 - 25000 = 75000
      expect(parseFloat(supplier.body.data.balance)).toBe(75000);

      const stock = await getStock(variantId);
      expect(parseFloat(stock!.quantity)).toBe(15);
    });
  });
});
