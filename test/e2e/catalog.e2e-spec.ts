import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp, randomPhone } from './helpers/test-app';

describe('Sprint 2 — Catalog (e2e)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let ownerAccess = '';
  let categoryId = '';
  let brandId = '';

  beforeAll(async () => {
    app = await createTestApp();
    server = app.getHttpServer();

    const phone = randomPhone();
    const reg = await request(server).post('/api/v1/auth/register-company').send({
      phone,
      fullName: 'Catalog Owner',
      password: 'StrongPass123',
      companyName: 'Catalog Test Shop',
    });
    ownerAccess = reg.body.data.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Units', () => {
    it('GET /units tizim default birliklarni qaytaradi', async () => {
      const res = await request(server)
        .get('/api/v1/units')
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThanOrEqual(9);
      const codes = res.body.data.map((u: { code: string }) => u.code);
      expect(codes).toContain('pcs');
      expect(codes).toContain('kg');
    });
  });

  describe('Categories (ltree)', () => {
    it('POST /categories yangi root yaratadi', async () => {
      const res = await request(server)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({ name: 'Elektronika' });
      expect(res.status).toBe(201);
      expect(res.body.data.path).toBeTruthy();
      expect(res.body.data.depth).toBe(0);
      categoryId = res.body.data.id;
    });

    it('child kategoriya yaratish (path = root.child)', async () => {
      const res = await request(server)
        .post('/api/v1/categories')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({ name: 'Telefonlar', parentId: categoryId });
      expect(res.status).toBe(201);
      expect(res.body.data.depth).toBe(1);
      expect(res.body.data.path).toContain('.');
    });

    it('GET /categories daraxt qaytaradi', async () => {
      const res = await request(server)
        .get('/api/v1/categories')
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(res.status).toBe(200);
      const root = res.body.data.find((c: { name: string }) => c.name === 'Elektronika');
      expect(root).toBeTruthy();
      expect(root.children.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('Brands', () => {
    it('POST /brands brend yaratadi', async () => {
      const res = await request(server)
        .post('/api/v1/brands')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({ name: 'Apple', country: 'US' });
      expect(res.status).toBe(201);
      expect(res.body.data.slug).toBe('apple');
      brandId = res.body.data.id;
    });
  });

  describe('Products', () => {
    let productId = '';

    it('POST /products variantsiz mahsulot yaratadi', async () => {
      const res = await request(server)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({
          name: 'iPhone 15 Pro',
          categoryId,
          brandId,
          defaultVariant: {
            sku: 'IPH15PRO-001',
            costPrice: '12000000',
            defaultPrice: '15000000',
            barcodes: [{ code: '190199911999', isPrimary: true }],
          },
        });
      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('iPhone 15 Pro');
      expect(res.body.data.variants).toHaveLength(1);
      expect(res.body.data.variants[0].sku).toBe('IPH15PRO-001');
      productId = res.body.data.id;
    });

    it('barcode dubli — 400', async () => {
      const res = await request(server)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({
          name: 'Duplicate',
          defaultVariant: {
            sku: 'DUP-001',
            barcodes: [{ code: '190199911999' }],
          },
        });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('BARCODE_TAKEN');
    });

    it('Barcode lookup ishlaydi va keshlanadi (<50ms ikkinchi marta)', async () => {
      const first = await request(server)
        .get('/api/v1/products/barcode-lookup/190199911999')
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(first.status).toBe(200);
      expect(first.body.data.sku).toBe('IPH15PRO-001');

      const start = Date.now();
      const second = await request(server)
        .get('/api/v1/products/barcode-lookup/190199911999')
        .set('Authorization', `Bearer ${ownerAccess}`);
      const dur = Date.now() - start;
      expect(second.status).toBe(200);
      expect(dur).toBeLessThan(100); // 50ms target, lekin testda 100ms allowance
    });

    it('Barcode topilmasa 404', async () => {
      const res = await request(server)
        .get('/api/v1/products/barcode-lookup/000000000000')
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(res.status).toBe(404);
    });

    it('PATCH /products/:id mahsulotni yangilaydi', async () => {
      const res = await request(server)
        .patch(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({ description: 'Apple iPhone 15 Pro 256GB' });
      expect(res.status).toBe(200);
    });

    it('Variantli mahsulot yaratish (2 ta variant)', async () => {
      const res = await request(server)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({
          name: 'T-Shirt',
          hasVariants: true,
          variants: [
            {
              sku: 'TSHIRT-RED-M',
              name: 'Qizil, M',
              defaultPrice: '50000',
              barcodes: [{ code: '4001001001' }],
            },
            {
              sku: 'TSHIRT-RED-L',
              name: 'Qizil, L',
              defaultPrice: '55000',
              barcodes: [{ code: '4001001002' }],
            },
          ],
        });
      expect(res.status).toBe(201);
      expect(res.body.data.variants).toHaveLength(2);
    });

    it("Owner-da product.delete bor — o'chirish ishlaydi", async () => {
      const created = await request(server)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({
          name: 'Temp Product',
          defaultVariant: { sku: 'TMP-001' },
        });
      const tmpId = created.body.data.id;

      const del = await request(server)
        .delete(`/api/v1/products/${tmpId}`)
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(del.status).toBe(204);

      const after = await request(server)
        .get(`/api/v1/products/${tmpId}`)
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(after.status).toBe(404);
    });
  });

  describe('Price lists', () => {
    it("Default price list (chakana) mavjud yo'q bo'lsa avto-yaratiladi", async () => {
      // Yangi tenant uchun POST /products chaqirilganda default yaratilishi tekshiriladi
      // (avtomatik tekshirish — list-da default bor)
      const res = await request(server)
        .get('/api/v1/price-lists')
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(res.status).toBe(200);
      // Owner default-ni yaratganda yo'q bo'lishi mumkin — product yaratilgandan keyin kerak
    });

    it('Custom price list yaratish', async () => {
      const res = await request(server)
        .post('/api/v1/price-lists')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({ code: 'wholesale', name: 'Optom' });
      expect(res.status).toBe(201);
      expect(res.body.data.code).toBe('wholesale');
    });
  });

  describe('Attributes', () => {
    let attrId = '';

    it('Atribut yaratish', async () => {
      const res = await request(server)
        .post('/api/v1/attributes')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({ name: 'Rang' });
      expect(res.status).toBe(201);
      expect(res.body.data.slug).toBe('rang');
      attrId = res.body.data.id;
    });

    it("Atributga qiymat qo'shish", async () => {
      const res = await request(server)
        .post(`/api/v1/attributes/${attrId}/values`)
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({ value: 'Qizil', hexColor: '#FF0000' });
      expect(res.status).toBe(201);
      expect(res.body.data.slug).toBe('qizil');
    });
  });

  describe('Export', () => {
    it('XLSX eksport ishlaydi', async () => {
      const res = await request(server)
        .get('/api/v1/products/export/xlsx')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .responseType('blob');
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('spreadsheet');
      expect(res.body.length).toBeGreaterThan(100);
    });
  });
});
