# Billz Server

Billz-klon SaaS POS / inventarizatsiya tizimining backend qismi. NestJS + PostgreSQL + TypeORM.

> 📘 To'liq texnik topshiriq: [`../.agents/SPEC.md`](../.agents/SPEC.md). Implementatsiya **sprintlar bo'yicha** (Sprint 0 → Sprint 11). Bu README — faqat ishga tushirish bo'yicha qisqa qo'llanma.

---

## Talablar

- Node.js >= 20
- Docker + Docker Compose
- npm

---

## Lokal ishga tushirish

```bash
# 1. Env faylini yarating
cp .env.example .env
# .env dagi parol va sirlarni o'zgartiring (ayniqsa JWT_*, ENCRYPTION_KEY)

# 2. Infra xizmatlarini ko'taring (postgres, redis, minio, meilisearch, mailhog)
docker compose -f docker/docker-compose.yml up -d

# 3. Bog'liqliklarni o'rnating
npm install

# 4. Migratsiyalarni bajaring
npm run migration:run

# 5. Seedlarni bajaring (Sprint 1 dan boshlab to'ldiriladi)
npm run seed

# 6. Dev server
npm run start:dev
```

Tekshirish:

- **Swagger:** http://localhost:3000/api/docs
- **Health:** http://localhost:3000/health
- **MinIO Console:** http://localhost:9001 (login: `.env` dagi `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD`)
- **Mailhog UI:** http://localhost:8025
- **Meilisearch:** http://localhost:7700

---

## Scriptlar

| Komanda | Tavsif |
|---|---|
| `npm run start:dev` | Dev rejimda, hot-reload bilan |
| `npm run start:debug` | Debug porti bilan (9229) |
| `npm run start:prod` | Build qilingan kodni ishga tushirish |
| `npm run build` | TypeScript → `dist/` |
| `npm run lint` | ESLint avto-fix |
| `npm run lint:check` | Faqat tekshirish |
| `npm run format` | Prettier |
| `npm test` | Unit testlar |
| `npm run test:e2e` | E2E testlar |
| `npm run test:cov` | Coverage hisoboti |
| `npm run migration:generate -- src/database/migrations/NomMigratsiya` | Yangi migratsiya generatsiya |
| `npm run migration:create src/database/migrations/NomMigratsiya` | Bo'sh migratsiya |
| `npm run migration:run` | Migratsiyalarni qo'llash |
| `npm run migration:revert` | Oxirgi migratsiyani bekor qilish |
| `npm run migration:show` | Migratsiyalar holati |
| `npm run seed` | Seedlar |
| `npm run typeorm` | TypeORM CLI to'g'ridan-to'g'ri |

---

## Loyiha tuzilmasi

```
src/
├── main.ts                    # bootstrap
├── app.module.ts              # root modul
├── config/                    # env config + Joi validatsiya
├── database/
│   ├── data-source.ts         # TypeORM CLI uchun
│   ├── migrations/            # SQL migration fayllar
│   └── seeds/                 # boshlang'ich ma'lumotlar
├── common/                    # umumiy filter, interceptor, pipe, DTO, dekorator
├── infrastructure/            # logger, sentry, swagger, storage, search, queue, ...
└── modules/                   # biznes-domenlar (auth, catalog, sales, ...)
    └── health/                # Sprint 0 da yaratildi
```

To'liq tuzilma uchun: [`SPEC.md` §4.2](../.agents/SPEC.md).

---

## Muhitlar

| `NODE_ENV` | Tavsif |
|---|---|
| `development` | Lokal, hot-reload, pretty log |
| `test` | Jest testlari paytida |
| `staging` | Test serveri |
| `production` | Prod, JSON log, optimallashtirilgan |

---

## API javob formati

Muvaffaqiyat:
```json
{
  "success": true,
  "data": { "..." },
  "meta": { "requestId": "uuid", "timestamp": "ISO-8601" }
}
```

Xato:
```json
{
  "success": false,
  "error": { "code": "PRODUCT_NOT_FOUND", "message": "...", "details": null },
  "meta": { "requestId": "uuid", "timestamp": "ISO-8601" }
}
```

Pagination: `meta` ga `page`, `limit`, `total`, `totalPages` qo'shiladi.

Batafsil: [`SPEC.md` §7](../.agents/SPEC.md).

---

## Versioning

- Default barcha endpoint: `/api/v1/...`
- URL versioning (`@Version('2')` orqali kelajakda).
- `/health` — versionsiz (root).
- Swagger: `/api/docs`.

---

## Sprint holati

| Sprint | Holat | Tavsif |
|---|---|---|
| **0** | ✅ Tugadi | Bootstrap (NestJS, TypeORM, Pino, Swagger, /health, Docker compose) |
| 1 | 🔜 Keyingi | Auth + Users + Tenants + RBAC |
| 2–11 | ⏳ | [SPEC §10](../.agents/SPEC.md) ga qarang |

---

## Qisqa muammolar

- **Migration ishlamayapti:** `.env` da DB ulanish to'g'rimi, `docker compose ps` da postgres yashilmi?
- **Port band:** `.env` da `APP_PORT`, `POSTGRES_PORT` va h.k. o'zgartiring.
- **Swagger ochilmadi:** `NODE_ENV=production` da Swagger o'chirilishi mumkin (kelajakda) — hozir hamma muhitda yoqilgan.
