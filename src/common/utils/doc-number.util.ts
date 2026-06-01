import { EntityManager } from 'typeorm';

/**
 * Hujjat raqami generatori: PREFIX-YYYYMMDD-NNNN ko'rinishida.
 * Counter PostgreSQL sequence o'rniga sodda yondashuv: shu kun + prefiks bo'yicha sanaydi.
 * Tenant ichida unique bo'lishi shart emas (lekin amalda deyarli unique).
 */
export async function generateDocNumber(
  em: EntityManager,
  table: string,
  prefix: string,
  tenantId: string,
): Promise<string> {
  const today = new Date();
  const datePart = `${today.getFullYear()}${(today.getMonth() + 1)
    .toString()
    .padStart(2, '0')}${today.getDate().toString().padStart(2, '0')}`;

  const rows: Array<{ count: string }> = await em.query(
    `SELECT COUNT(*)::text AS count FROM ${table}
     WHERE tenant_id = $1 AND created_at::date = CURRENT_DATE`,
    [tenantId],
  );
  const seq = (parseInt(rows[0]?.count ?? '0', 10) + 1).toString().padStart(4, '0');
  return `${prefix}-${datePart}-${seq}`;
}
