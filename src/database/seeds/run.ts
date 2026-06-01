import { DataSource } from 'typeorm';

import { AppDataSource } from '../data-source';
import { PERMISSIONS_SEED } from './permissions.seed';
import { ROLES_SEED } from './roles.seed';
import { UNITS_SEED } from './units.seed';

/**
 * Idempotent seed:
 * - Permissionlar: insert yoki update (key bo'yicha).
 * - Tizim rollari: insert yoki update (name bo'yicha, is_system=true va tenant_id IS NULL).
 * - role_permissions: tizim rollari uchun qayta hisoblanadi.
 *
 * Custom rollar va boshqa tenant ma'lumotlari bu seed-ga tegmaydi.
 */
async function seedPermissions(ds: DataSource): Promise<void> {
  const qr = ds.createQueryRunner();
  try {
    for (const p of PERMISSIONS_SEED) {
      await qr.query(
        `INSERT INTO permissions (key, label, description, group_key, group_label, resource, resource_label, action, is_platform_only, is_write_action)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (key) DO UPDATE SET
           label = EXCLUDED.label,
           description = EXCLUDED.description,
           group_key = EXCLUDED.group_key,
           group_label = EXCLUDED.group_label,
           resource = EXCLUDED.resource,
           resource_label = EXCLUDED.resource_label,
           action = EXCLUDED.action,
           is_platform_only = EXCLUDED.is_platform_only,
           is_write_action = EXCLUDED.is_write_action,
           updated_at = now()`,
        [
          p.key,
          p.label,
          p.description ?? null,
          p.groupKey,
          p.groupLabel,
          p.resource,
          p.resourceLabel,
          p.action,
          p.isPlatformOnly ?? false,
          p.isWriteAction ?? false,
        ],
      );
    }
    console.log(`[seed] permissions: ${PERMISSIONS_SEED.length} ta yangilandi`);
  } finally {
    await qr.release();
  }
}

async function seedRoles(ds: DataSource): Promise<void> {
  const qr = ds.createQueryRunner();
  try {
    for (const r of ROLES_SEED) {
      const existing: Array<{ id: string }> = await qr.query(
        `SELECT id FROM roles WHERE name = $1 AND is_system = true AND tenant_id IS NULL LIMIT 1`,
        [r.name],
      );

      let roleId: string;
      if (existing.length === 0) {
        const inserted: Array<{ id: string }> = await qr.query(
          `INSERT INTO roles (tenant_id, name, description, is_system, is_platform_role, is_owner_role, cloned_from_role_id)
           VALUES (NULL, $1, $2, true, $3, $4, NULL)
           RETURNING id`,
          [r.name, r.description, r.isPlatformRole, r.isOwnerRole ?? false],
        );
        roleId = inserted[0].id;
      } else {
        roleId = existing[0].id;
        await qr.query(
          `UPDATE roles SET description = $1, is_platform_role = $2, is_owner_role = $3, updated_at = now() WHERE id = $4`,
          [r.description, r.isPlatformRole, r.isOwnerRole ?? false, roleId],
        );
      }

      // permission ro'yxatini hal qilamiz
      let permissionKeys: string[];
      if (r.permissions === '*') {
        // tenant rol uchun: barcha NON-platform permissionlar
        const all: Array<{ key: string }> = await qr.query(
          `SELECT key FROM permissions WHERE is_platform_only = false`,
        );
        permissionKeys = all.map((x) => x.key);
      } else {
        permissionKeys = r.permissions;
      }

      // mavjud bog'lanishlarni o'chirib, qayta yozamiz
      await qr.query(`DELETE FROM role_permissions WHERE role_id = $1`, [roleId]);
      if (permissionKeys.length > 0) {
        await qr.query(
          `INSERT INTO role_permissions (role_id, permission_id)
           SELECT $1, p.id FROM permissions p WHERE p.key = ANY($2::text[])`,
          [roleId, permissionKeys],
        );
      }

      console.log(`[seed] role "${r.name}" (${roleId}) → ${permissionKeys.length} ta permission`);
    }
  } finally {
    await qr.release();
  }
}

async function seedUnits(ds: DataSource): Promise<void> {
  const qr = ds.createQueryRunner();
  try {
    for (const u of UNITS_SEED) {
      await qr.query(
        `INSERT INTO units (tenant_id, code, name, short_name, unit_type, allow_fractional, precision, is_system)
         VALUES (NULL, $1, $2, $3, $4, $5, $6, true)
         ON CONFLICT (tenant_id, code) DO UPDATE SET
           name = EXCLUDED.name,
           short_name = EXCLUDED.short_name,
           unit_type = EXCLUDED.unit_type,
           allow_fractional = EXCLUDED.allow_fractional,
           precision = EXCLUDED.precision,
           is_system = true,
           updated_at = now()`,
        [u.code, u.name, u.shortName, u.unitType, u.allowFractional, u.precision],
      );
    }
    console.log(`[seed] system units: ${UNITS_SEED.length} ta yangilandi`);
  } catch (err) {
    // tenant_id IS NULL bilan unique constraint ishlamasligi mumkin — manual fallback
    console.warn(`[seed] units upsert fallback: ${(err as Error).message}`);
    for (const u of UNITS_SEED) {
      const existing: Array<{ id: string }> = await qr.query(
        `SELECT id FROM units WHERE tenant_id IS NULL AND code = $1 LIMIT 1`,
        [u.code],
      );
      if (existing.length === 0) {
        await qr.query(
          `INSERT INTO units (tenant_id, code, name, short_name, unit_type, allow_fractional, precision, is_system)
           VALUES (NULL, $1, $2, $3, $4, $5, $6, true)`,
          [u.code, u.name, u.shortName, u.unitType, u.allowFractional, u.precision],
        );
      } else {
        await qr.query(
          `UPDATE units SET name = $1, short_name = $2, unit_type = $3, allow_fractional = $4, precision = $5, updated_at = now() WHERE id = $6`,
          [u.name, u.shortName, u.unitType, u.allowFractional, u.precision, existing[0].id],
        );
      }
    }
    console.log(`[seed] system units (fallback): ${UNITS_SEED.length} ta yangilandi`);
  } finally {
    await qr.release();
  }
}

/**
 * Platforma SuperAdmin — leadlar/tenantlar boshqaruvi uchun.
 * Dev uchun default credential; prod-da SUPERADMIN_PHONE/SUPERADMIN_PASSWORD env orqali.
 * Parol bcrypt bilan hashlanadi (CryptoService o'rniga shu yerda inline scrypt emas — bcryptjs yo'q,
 * shuning uchun pgcrypto crypt() ishlatamiz: bcrypt-mos `bf` algoritmi).
 */
async function seedSuperAdmin(ds: DataSource): Promise<void> {
  const phone = process.env.SUPERADMIN_PHONE ?? '+998900000000';
  const password = process.env.SUPERADMIN_PASSWORD ?? 'superadmin123';
  const fullName = process.env.SUPERADMIN_NAME ?? 'Platform SuperAdmin';

  const qr = ds.createQueryRunner();
  try {
    const existing: Array<{ id: string }> = await qr.query(
      `SELECT id FROM users WHERE phone = $1 LIMIT 1`,
      [phone],
    );
    let userId: string;
    if (existing.length === 0) {
      const inserted: Array<{ id: string }> = await qr.query(
        `INSERT INTO users (phone, phone_verified_at, full_name, status, is_platform_staff, platform_role)
         VALUES ($1, now(), $2, 'active', true, 'superadmin')
         RETURNING id`,
        [phone, fullName],
      );
      userId = inserted[0].id;
    } else {
      userId = existing[0].id;
      await qr.query(
        `UPDATE users SET is_platform_staff = true, platform_role = 'superadmin', status = 'active', updated_at = now() WHERE id = $1`,
        [userId],
      );
    }

    // Parol — pgcrypto crypt() bilan bcrypt ($2a) formatida (CryptoService.verifyPassword bcrypt.compare bilan moslashadi)
    const credExists: Array<{ id: string }> = await qr.query(
      `SELECT id FROM user_credentials WHERE user_id = $1 LIMIT 1`,
      [userId],
    );
    if (credExists.length === 0) {
      await qr.query(
        `INSERT INTO user_credentials (user_id, password_hash, password_changed_at, must_change_password)
         VALUES ($1, crypt($2, gen_salt('bf', 12)), now(), false)`,
        [userId, password],
      );
    } else {
      await qr.query(
        `UPDATE user_credentials SET password_hash = crypt($2, gen_salt('bf', 12)), updated_at = now() WHERE user_id = $1`,
        [userId, password],
      );
    }
    console.log(`[seed] SuperAdmin: ${phone} (parol: ${password}) → ${userId}`);
  } finally {
    await qr.release();
  }
}

async function run(): Promise<void> {
  console.log('[seed] DataSource ulanishi...');
  await AppDataSource.initialize();
  console.log('[seed] Ulandi.');

  await seedPermissions(AppDataSource);
  await seedRoles(AppDataSource);
  await seedUnits(AppDataSource);
  await seedSuperAdmin(AppDataSource);

  await AppDataSource.destroy();
  console.log('[seed] Tugadi.');
}

run().catch((err) => {
  console.error('[seed] Failed', err);
  process.exit(1);
});
