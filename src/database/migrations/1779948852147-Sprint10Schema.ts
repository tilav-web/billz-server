import { MigrationInterface, QueryRunner } from 'typeorm';

export class Sprint10Schema1779948852147 implements MigrationInterface {
  name = 'Sprint10Schema1779948852147';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "lead_activities" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "lead_id" uuid NOT NULL, "actor_id" uuid, "type" character varying(30) NOT NULL, "payload" jsonb NOT NULL DEFAULT '{}'::jsonb, "body" text, CONSTRAINT "PK_1aa1cc6988a817368568ca26bf1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_lead_activities_lead" ON "lead_activities" ("lead_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "leads" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "full_name" character varying(120) NOT NULL, "phone" character varying(20) NOT NULL, "email" character varying(120), "store_name" character varying(160) NOT NULL, "store_type" character varying(50) NOT NULL DEFAULT 'other', "region" character varying(80), "expected_branches" smallint, "source" character varying(40) NOT NULL DEFAULT 'web', "utm_source" character varying(120), "utm_medium" character varying(120), "utm_campaign" character varying(120), "utm_content" character varying(120), "utm_term" character varying(120), "ip" inet, "user_agent" text, "referrer" text, "status" character varying(20) NOT NULL DEFAULT 'new', "assigned_to_id" uuid, "contacted_at" TIMESTAMP WITH TIME ZONE, "qualified_at" TIMESTAMP WITH TIME ZONE, "converted_at" TIMESTAMP WITH TIME ZONE, "rejected_at" TIMESTAMP WITH TIME ZONE, "rejection_reason" character varying(80), "notes" text, "converted_tenant_id" uuid, "linked_lead_ids" uuid array NOT NULL DEFAULT '{}'::uuid[], CONSTRAINT "PK_cd102ed7a9a4ca7d4d8bfeba406" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_leads_status_assigned" ON "leads" ("status", "assigned_to_id") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_leads_created" ON "leads" ("created_at") `);
    await queryRunner.query(`CREATE INDEX "idx_leads_assigned" ON "leads" ("assigned_to_id") `);
    await queryRunner.query(`CREATE INDEX "idx_leads_status" ON "leads" ("status") `);
    await queryRunner.query(`CREATE INDEX "idx_leads_phone" ON "leads" ("phone") `);
    await queryRunner.query(
      `ALTER TABLE "tenant_settings" ALTER COLUMN "extra" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_invitations" ALTER COLUMN "branch_ids" SET DEFAULT '{}'::uuid[]`,
    );
    await queryRunner.query(
      `ALTER TABLE "shifts" ALTER COLUMN "totals_by_method" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "loyalty_programs" ALTER COLUMN "config" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_variants" ALTER COLUMN "attribute_values" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" ALTER COLUMN "attributes" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "tags" SET DEFAULT '{}'::text[]`);
    await queryRunner.query(
      `ALTER TABLE "audit_logs" ALTER COLUMN "payload" SET DEFAULT '{}'::jsonb`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "audit_logs" ALTER COLUMN "payload" SET DEFAULT '{}'`);
    await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "tags" SET DEFAULT '{}'`);
    await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "attributes" SET DEFAULT '{}'`);
    await queryRunner.query(
      `ALTER TABLE "product_variants" ALTER COLUMN "attribute_values" SET DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE "loyalty_programs" ALTER COLUMN "config" SET DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE "shifts" ALTER COLUMN "totals_by_method" SET DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_invitations" ALTER COLUMN "branch_ids" SET DEFAULT '{}'`,
    );
    await queryRunner.query(`ALTER TABLE "tenant_settings" ALTER COLUMN "extra" SET DEFAULT '{}'`);
    await queryRunner.query(`DROP INDEX "public"."idx_leads_phone"`);
    await queryRunner.query(`DROP INDEX "public"."idx_leads_status"`);
    await queryRunner.query(`DROP INDEX "public"."idx_leads_assigned"`);
    await queryRunner.query(`DROP INDEX "public"."idx_leads_created"`);
    await queryRunner.query(`DROP INDEX "public"."idx_leads_status_assigned"`);
    await queryRunner.query(`DROP TABLE "leads"`);
    await queryRunner.query(`DROP INDEX "public"."idx_lead_activities_lead"`);
    await queryRunner.query(`DROP TABLE "lead_activities"`);
  }
}
