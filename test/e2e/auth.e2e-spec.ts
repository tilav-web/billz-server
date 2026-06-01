import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp, randomPhone } from './helpers/test-app';

describe('Sprint 1 — Auth + RBAC (e2e)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;

  beforeAll(async () => {
    app = await createTestApp();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /health', () => {
    it('200 va status: ok', async () => {
      const res = await request(server).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ok');
    });
  });

  describe('Register + login + refresh + permissions', () => {
    const ownerPhone = randomPhone();
    const ownerPassword = 'StrongPass123';
    let ownerAccess = '';
    let ownerRefresh = '';
    let tenantId = '';
    let branchId = '';

    it('POST /auth/register-company yangi kompaniya yaratadi', async () => {
      const res = await request(server).post('/api/v1/auth/register-company').send({
        phone: ownerPhone,
        fullName: 'E2E Owner',
        password: ownerPassword,
        companyName: 'E2E Test Shop',
      });
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.twoFactorRequired).toBe(false);
      expect(res.body.data.accessToken).toBeTruthy();
      expect(res.body.data.refreshToken).toBeTruthy();
      expect(res.body.data.memberships).toHaveLength(1);
      expect(res.body.data.memberships[0].role).toBe('owner');
      ownerAccess = res.body.data.accessToken;
      ownerRefresh = res.body.data.refreshToken;
      tenantId = res.body.data.activeTenantId;
      branchId = res.body.data.activeBranchId;
      expect(tenantId).toBeTruthy();
      expect(branchId).toBeTruthy();
    });

    it('GET /tenants/me hozirgi tenantni qaytaradi', async () => {
      const res = await request(server)
        .get('/api/v1/tenants/me')
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(tenantId);
      expect(res.body.data.status).toBe('trial');
    });

    it('GET /users/me/effective-permissions: owner god mode (72 ta permission)', async () => {
      const res = await request(server)
        .get('/api/v1/users/me/effective-permissions')
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(res.status).toBe(200);
      expect(res.body.data.isOwner).toBe(true);
      expect(res.body.data.role).toBe('owner');
      expect(res.body.data.seesAllBranches).toBe(true);
      expect(res.body.data.permissions.length).toBeGreaterThan(50);
    });

    it('POST /auth/login muvaffaqiyatli login', async () => {
      const res = await request(server)
        .post('/api/v1/auth/login')
        .send({ phone: ownerPhone, password: ownerPassword });
      expect(res.status).toBe(200);
      expect(res.body.data.user.fullName).toBe('E2E Owner');
    });

    it("POST /auth/login noto'g'ri parol — 401", async () => {
      const res = await request(server)
        .post('/api/v1/auth/login')
        .send({ phone: ownerPhone, password: 'WrongPass999' });
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('POST /auth/refresh rotation ishlaydi', async () => {
      const res = await request(server)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: ownerRefresh });
      expect(res.status).toBe(200);
      expect(res.body.data.refreshToken).not.toBe(ownerRefresh);
      ownerRefresh = res.body.data.refreshToken;
    });

    it('refresh reuse → 401 + barcha sessiyalar yopiladi', async () => {
      const fresh = await request(server)
        .post('/api/v1/auth/login')
        .send({ phone: ownerPhone, password: ownerPassword });
      const oldRefresh = fresh.body.data.refreshToken;

      const rotate = await request(server)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: oldRefresh });
      expect(rotate.status).toBe(200);
      const newRefresh = rotate.body.data.refreshToken;

      // Eski tokenni qayta sinab ko'ramiz
      const reuse = await request(server)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: oldRefresh });
      expect(reuse.status).toBe(401);
      expect(reuse.body.error.code).toBe('REFRESH_REUSE');

      // Yangi token ham endi ishlamaydi (reuse natijasida)
      const newOne = await request(server)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: newRefresh });
      expect(newOne.status).toBe(401);
    });
  });

  describe('Invite + RBAC + branch scope', () => {
    const ownerPhone = randomPhone();
    const ownerPassword = 'StrongPass123';
    const cashierPhone = randomPhone();
    let ownerAccess = '';
    let cashierTempPassword = '';
    const cashierPassword = 'NewCashierPass123';
    let cashierTuId = '';
    let cashierRoleId = '';

    beforeAll(async () => {
      const reg = await request(server).post('/api/v1/auth/register-company').send({
        phone: ownerPhone,
        fullName: 'E2E Owner 2',
        password: ownerPassword,
        companyName: 'E2E Shop 2',
      });
      ownerAccess = reg.body.data.accessToken;

      const roles = await request(server)
        .get('/api/v1/roles')
        .set('Authorization', `Bearer ${ownerAccess}`);
      const cashierRole = roles.body.data.find((r: { name: string }) => r.name === 'cashier');
      cashierRoleId = cashierRole.id;
    });

    it('POST /users/invite — kassir yaratiladi va vaqtinchalik parol qaytariladi', async () => {
      const res = await request(server)
        .post('/api/v1/users/invite')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({
          phone: cashierPhone,
          fullName: 'E2E Cashier',
          roleId: cashierRoleId,
          pin: '4321',
        });
      expect(res.status).toBe(201);
      expect(res.body.data.tenantUserId).toBeTruthy();
      expect(res.body.data.temporaryPassword).toBeTruthy();
      cashierTuId = res.body.data.tenantUserId;
      cashierTempPassword = res.body.data.temporaryPassword;
    });

    it('Kassir login qiladi, must_change_password=true', async () => {
      const res = await request(server)
        .post('/api/v1/auth/login')
        .send({ phone: cashierPhone, password: cashierTempPassword });
      expect(res.status).toBe(200);
      expect(res.body.data.user.mustChangePassword).toBe(true);
      expect(res.body.data.memberships[0].role).toBe('cashier');
    });

    it("Kassir parolni o'zgartiradi (must_change_password tugaydi)", async () => {
      const login = await request(server)
        .post('/api/v1/auth/login')
        .send({ phone: cashierPhone, password: cashierTempPassword });
      const access = login.body.data.accessToken;

      // must_change_password=true bo'lsa, change-password allow-listed — boshqa endpointlar 403.
      const blocked = await request(server)
        .get('/api/v1/users/me/effective-permissions')
        .set('Authorization', `Bearer ${access}`);
      expect(blocked.status).toBe(403);
      expect(blocked.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

      const changed = await request(server)
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${access}`)
        .send({ currentPassword: cashierTempPassword, newPassword: cashierPassword });
      expect(changed.status).toBe(200);
    });

    it('Kassir effective permissions ~16 ta', async () => {
      const login = await request(server)
        .post('/api/v1/auth/login')
        .send({ phone: cashierPhone, password: cashierPassword });
      const access = login.body.data.accessToken;

      const eff = await request(server)
        .get('/api/v1/users/me/effective-permissions')
        .set('Authorization', `Bearer ${access}`);
      expect(eff.body.data.isOwner).toBe(false);
      expect(eff.body.data.role).toBe('cashier');
      expect(eff.body.data.seesAllBranches).toBe(false);
      expect(eff.body.data.permissions.length).toBeLessThan(30);
      expect(eff.body.data.permissions).toContain('sale.create');
      expect(eff.body.data.permissions).not.toContain('settings.manage');
    });

    it("Kassir /tenants/me chaqiraolmaydi (settings.read yo'q) — 403", async () => {
      const login = await request(server)
        .post('/api/v1/auth/login')
        .send({ phone: cashierPhone, password: cashierPassword });
      const access = login.body.data.accessToken;

      const res = await request(server)
        .get('/api/v1/tenants/me')
        .set('Authorization', `Bearer ${access}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PERMISSION_DENIED');
    });

    it('Per-user grant override: kassirga sale.refund beriladi', async () => {
      await request(server)
        .post(`/api/v1/users/${cashierTuId}/permission-overrides`)
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({ permission: 'sale.refund', mode: 'grant' })
        .expect(201);

      const login = await request(server)
        .post('/api/v1/auth/login')
        .send({ phone: cashierPhone, password: cashierPassword });
      const access = login.body.data.accessToken;
      const eff = await request(server)
        .get('/api/v1/users/me/effective-permissions')
        .set('Authorization', `Bearer ${access}`);
      expect(eff.body.data.permissions).toContain('sale.refund');
    });

    it('is_read_only flag yoqilganda yozish operatsiyalari rad etiladi', async () => {
      await request(server)
        .patch(`/api/v1/users/${cashierTuId}`)
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({ isReadOnly: true })
        .expect(200);

      const login = await request(server)
        .post('/api/v1/auth/login')
        .send({ phone: cashierPhone, password: cashierPassword });
      const access = login.body.data.accessToken;
      const eff = await request(server)
        .get('/api/v1/users/me/effective-permissions')
        .set('Authorization', `Bearer ${access}`);
      // sale.create — write action, is_read_only=true bilan rad etiladi
      expect(eff.body.data.permissions).not.toContain('sale.create');
      expect(eff.body.data.permissions).not.toContain('sale.refund');
      expect(eff.body.data.isReadOnly).toBe(true);
    });
  });

  describe('Forgot password OTP oqimi', () => {
    const phone = randomPhone();
    const password = 'OrigPass123';

    beforeAll(async () => {
      await request(server)
        .post('/api/v1/auth/register-company')
        .send({ phone, fullName: 'E2E Forgot', password, companyName: 'Forgot Test' });
    });

    it('forgot-password 200 qaytaradi (har doim, phishing oldini olish uchun)', async () => {
      const res = await request(server).post('/api/v1/auth/forgot-password').send({ phone });
      expect(res.status).toBe(200);
    });

    it("noto'g'ri OTP — 400", async () => {
      const res = await request(server)
        .post('/api/v1/auth/forgot-password/verify')
        .send({ phone, code: '000000' });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_OTP');
    });
  });

  describe('Branches CRUD', () => {
    const phone = randomPhone();
    let ownerAccess = '';
    let mainBranchId = '';

    beforeAll(async () => {
      const reg = await request(server).post('/api/v1/auth/register-company').send({
        phone,
        fullName: 'Branch Owner',
        password: 'StrongPass123',
        companyName: 'Branch Shop',
      });
      ownerAccess = reg.body.data.accessToken;
      mainBranchId = reg.body.data.activeBranchId;
    });

    it('GET /branches asosiy filialni qaytaradi', async () => {
      const res = await request(server)
        .get('/api/v1/branches')
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].id).toBe(mainBranchId);
      expect(res.body.data[0].isMain).toBe(true);
    });

    it('POST /branches yangi filial yaratadi', async () => {
      const res = await request(server)
        .post('/api/v1/branches')
        .set('Authorization', `Bearer ${ownerAccess}`)
        .send({ name: 'Filial #2', address: 'Yunusobod' });
      expect(res.status).toBe(201);
      expect(res.body.data.name).toBe('Filial #2');
      expect(res.body.data.isMain).toBe(false);
    });

    it("Asosiy filialni o'chirish — 400", async () => {
      const res = await request(server)
        .delete(`/api/v1/branches/${mainBranchId}`)
        .set('Authorization', `Bearer ${ownerAccess}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('CANNOT_DEACTIVATE_MAIN');
    });
  });
});
