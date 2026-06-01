import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { createTestApp, randomPhone } from './helpers/test-app';

describe('Sprint 10 — Leads & CRM (e2e)', () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication['getHttpServer']>;
  let saAccess = '';

  const sa = () => ({ Authorization: `Bearer ${saAccess}` });

  beforeAll(async () => {
    app = await createTestApp();
    server = app.getHttpServer();

    // SuperAdmin seed orqali yaratilgan (npm run seed)
    const login = await request(server)
      .post('/api/v1/auth/login')
      .send({ phone: '+998900000000', password: 'superadmin123' });
    saAccess = login.body.data?.accessToken ?? '';
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Public submit', () => {
    it("anonim so'rov qabul qilinadi (lead ID qaytarilmaydi)", async () => {
      const res = await request(server).post('/api/v1/public/leads').send({
        fullName: 'E2E Lead',
        phone: randomPhone(),
        storeName: 'E2E Market',
        storeType: 'retail',
      });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeUndefined();
    });

    it("honeypot to'ldirilsa — jim muvaffaqiyat (lead yaratilmaydi)", async () => {
      const res = await request(server).post('/api/v1/public/leads').send({
        fullName: 'Bot',
        phone: randomPhone(),
        storeName: 'Spam',
        website: 'http://spam.example',
      });
      expect(res.status).toBe(200);
    });

    it("noto'g'ri telefon — 400", async () => {
      const res = await request(server)
        .post('/api/v1/public/leads')
        .send({ fullName: 'X', phone: '123', storeName: 'Y' });
      expect(res.status).toBe(400);
    });
  });

  describe('Admin (SuperAdmin)', () => {
    let leadPhone = '';
    let leadId = '';
    // DB testlar orasida tozalanmaydi — qidiruv/unique to'qnashmasligi uchun run-ga xos qiymatlar.
    const runTag = Date.now();
    const leadName = `Convert Target ${runTag}`;
    const ownerEmail = `owner+${runTag}@convert.example`;

    it('SuperAdmin login ishlaydi', () => {
      expect(saAccess).toBeTruthy();
    });

    it("Lead yaratib, admin ro'yxatda ko'rinadi", async () => {
      leadPhone = randomPhone();
      await request(server).post('/api/v1/public/leads').send({
        fullName: leadName,
        phone: leadPhone,
        storeName: 'Convert Shop',
        storeType: 'retail',
      });

      const list = await request(server)
        .get(`/api/v1/admin/leads?search=${encodeURIComponent(leadName)}`)
        .set(sa());
      expect(list.status).toBe(200);
      const found = list.body.data.find((l: { phone: string }) => l.phone === leadPhone);
      expect(found).toBeTruthy();
      leadId = found.id;
    });

    it("Activity (call) qo'shilganda status contacted bo'ladi", async () => {
      await request(server)
        .post(`/api/v1/admin/leads/${leadId}/activities`)
        .set(sa())
        .send({ type: 'call', outcome: 'answered', durationSec: 60 })
        .expect(201);
      const detail = await request(server).get(`/api/v1/admin/leads/${leadId}`).set(sa());
      expect(detail.body.data.status).toBe('contacted');
      expect(detail.body.data.activities.length).toBeGreaterThanOrEqual(1);
    });

    it('Konvertatsiya: tenant + owner yaratiladi, owner login qiladi', async () => {
      const conv = await request(server)
        .post(`/api/v1/admin/leads/${leadId}/convert`)
        .set(sa())
        .send({ ownerEmail });
      expect(conv.status).toBe(201);
      expect(conv.body.data.tenantId).toBeTruthy();
      expect(conv.body.data.userId).toBeTruthy();
      const tempPass = conv.body.data.temporaryPassword;
      expect(tempPass).toBeTruthy();

      // Owner login + must_change_password
      const ownerLogin = await request(server)
        .post('/api/v1/auth/login')
        .send({ phone: leadPhone, password: tempPass });
      expect(ownerLogin.status).toBe(200);
      expect(ownerLogin.body.data.user.mustChangePassword).toBe(true);
      expect(ownerLogin.body.data.memberships[0].role).toBe('owner');

      // Lead converted
      const detail = await request(server).get(`/api/v1/admin/leads/${leadId}`).set(sa());
      expect(detail.body.data.status).toBe('converted');
      expect(detail.body.data.convertedTenantId).toBe(conv.body.data.tenantId);
    });

    it('Konvertatsiya qilingan leadni qayta convert — 400', async () => {
      const res = await request(server)
        .post(`/api/v1/admin/leads/${leadId}/convert`)
        .set(sa())
        .send({});
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('ALREADY_CONVERTED');
    });

    it('Reject oqimi', async () => {
      const phone = randomPhone();
      await request(server)
        .post('/api/v1/public/leads')
        .send({ fullName: 'Reject Me', phone, storeName: 'R' });
      const list = await request(server).get(`/api/v1/admin/leads?search=Reject Me`).set(sa());
      const id = list.body.data.find((l: { phone: string }) => l.phone === phone).id;

      const res = await request(server)
        .post(`/api/v1/admin/leads/${id}/reject`)
        .set(sa())
        .send({ reason: 'not_interested', note: 'Qiziqmadi' });
      expect(res.status).toBe(201);
      expect(res.body.data.status).toBe('rejected');
    });

    it('Analitika voronkani qaytaradi', async () => {
      const res = await request(server).get('/api/v1/admin/leads/analytics').set(sa());
      expect(res.status).toBe(200);
      expect(res.body.data.totalLeads).toBeGreaterThanOrEqual(1);
      expect(res.body.data).toHaveProperty('conversionRate');
      expect(res.body.data).toHaveProperty('funnel');
    });
  });

  describe('Authorization', () => {
    it('Oddiy tenant owner admin/leads ga kira olmaydi — 403', async () => {
      const reg = await request(server).post('/api/v1/auth/register-company').send({
        phone: randomPhone(),
        fullName: 'Tenant Owner',
        password: 'StrongPass123',
        companyName: 'Tenant Shop',
      });
      const access = reg.body.data.accessToken;
      const res = await request(server)
        .get('/api/v1/admin/leads')
        .set({ Authorization: `Bearer ${access}` });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PLATFORM_ONLY');
    });

    it('Auth-siz admin/leads — 401', async () => {
      const res = await request(server).get('/api/v1/admin/leads');
      expect(res.status).toBe(401);
    });
  });
});
