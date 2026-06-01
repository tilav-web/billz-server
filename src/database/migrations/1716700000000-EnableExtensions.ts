import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnableExtensions1716700000000 implements MigrationInterface {
  name = 'EnableExtensions1716700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // uuid_generate_v4() uchun (alternativ — pgcrypto.gen_random_uuid()).
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    // gen_random_uuid() va kriptografik funksiyalar.
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);
    // case-insensitive matnlar uchun (email, phone normalize qilingan formatda).
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "citext"`);
    // Trigram qidiruv (ILIKE uchun GIN indeks).
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pg_trgm"`);
    // Hierarchical querylar (kategoriya daraxti uchun).
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "ltree"`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP EXTENSION IF EXISTS "ltree"`);
    await queryRunner.query(`DROP EXTENSION IF EXISTS "pg_trgm"`);
    await queryRunner.query(`DROP EXTENSION IF EXISTS "citext"`);
    await queryRunner.query(`DROP EXTENSION IF EXISTS "pgcrypto"`);
    await queryRunner.query(`DROP EXTENSION IF EXISTS "uuid-ossp"`);
  }
}
