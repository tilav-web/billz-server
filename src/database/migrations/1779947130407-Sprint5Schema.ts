import { MigrationInterface, QueryRunner } from 'typeorm';

export class Sprint5Schema1779947130407 implements MigrationInterface {
  name = 'Sprint5Schema1779947130407';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "loyalty_transactions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "account_id" uuid NOT NULL, "customer_id" uuid NOT NULL, "type" character varying(20) NOT NULL, "amount" numeric(18,2) NOT NULL, "balance_after" numeric(18,2) NOT NULL, "ref_type" character varying(40), "ref_id" uuid, "note" character varying(300), "expires_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_df453f678b7575221b335673362" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_loyalty_txns_ref" ON "loyalty_transactions" ("ref_type", "ref_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_loyalty_txns_customer" ON "loyalty_transactions" ("customer_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_loyalty_txns_account" ON "loyalty_transactions" ("account_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_loyalty_txns_tenant" ON "loyalty_transactions" ("tenant_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "loyalty_programs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "name" character varying(120) NOT NULL, "type" character varying(20) NOT NULL DEFAULT 'cashback', "is_active" boolean NOT NULL DEFAULT true, "cashback_percent" numeric(5,2) NOT NULL DEFAULT '0', "bonus_to_currency_rate" numeric(10,4) NOT NULL DEFAULT '1', "max_redeem_percent" numeric(5,2) NOT NULL DEFAULT '100', "bonus_expiry_days" integer, "config" jsonb NOT NULL DEFAULT '{}'::jsonb, CONSTRAINT "PK_9911f010986d7730cc744f91ff4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_loyalty_programs_tenant" ON "loyalty_programs" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "loyalty_accounts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "customer_id" uuid NOT NULL, "balance" numeric(18,2) NOT NULL DEFAULT '0', "lifetime_earned" numeric(18,2) NOT NULL DEFAULT '0', "lifetime_spent" numeric(18,2) NOT NULL DEFAULT '0', CONSTRAINT "PK_115c58d47255c4ea7da5d6f8cf1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_loyalty_accounts_customer" ON "loyalty_accounts" ("customer_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_loyalty_accounts_tenant" ON "loyalty_accounts" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "promotions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "name" character varying(120) NOT NULL, "type" character varying(20) NOT NULL DEFAULT 'buy_x_get_y', "buy_qty" integer NOT NULL, "get_qty" integer NOT NULL, "get_discount_percent" numeric(5,2) NOT NULL DEFAULT '100', "target_variant_id" uuid, "target_category_id" uuid, "starts_at" TIMESTAMP WITH TIME ZONE, "ends_at" TIMESTAMP WITH TIME ZONE, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_380cecbbe3ac11f0e5a7c452c34" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_promotions_active" ON "promotions" ("tenant_id", "is_active") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_promotions_tenant" ON "promotions" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "discounts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "name" character varying(120) NOT NULL, "type" character varying(20) NOT NULL, "value_type" character varying(10) NOT NULL DEFAULT 'percent', "value" numeric(18,2) NOT NULL, "target_product_id" uuid, "target_variant_id" uuid, "target_category_id" uuid, "min_quantity" numeric(18,3), "min_cart_total" numeric(18,2), "customer_group_id" uuid, "starts_at" TIMESTAMP WITH TIME ZONE, "ends_at" TIMESTAMP WITH TIME ZONE, "time_window" jsonb, "priority" integer NOT NULL DEFAULT '0', "stackable" boolean NOT NULL DEFAULT true, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_66c522004212dc814d6e2f14ecc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_discounts_active" ON "discounts" ("tenant_id", "is_active", "type") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_discounts_tenant" ON "discounts" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "coupons" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "code" character varying(40) NOT NULL, "value_type" character varying(10) NOT NULL DEFAULT 'percent', "value" numeric(18,2) NOT NULL, "min_cart_total" numeric(18,2), "max_uses" integer, "used_count" integer NOT NULL DEFAULT '0', "per_customer_limit" integer, "starts_at" TIMESTAMP WITH TIME ZONE, "expires_at" TIMESTAMP WITH TIME ZONE, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_d7ea8864a0150183770f3e9a8cb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_coupons_tenant_code" ON "coupons" ("tenant_id", "code") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_coupons_tenant" ON "coupons" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "coupon_redemptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "coupon_id" uuid NOT NULL, "customer_id" uuid, "sale_id" uuid, "discount_amount" numeric(18,2) NOT NULL, CONSTRAINT "PK_5086813ea980d21dbeb190ed0a7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_coupon_redemptions_customer" ON "coupon_redemptions" ("customer_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_coupon_redemptions_coupon" ON "coupon_redemptions" ("coupon_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "customer_addresses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "customer_id" uuid NOT NULL, "label" character varying(60), "address" text NOT NULL, "city" character varying(80), "latitude" numeric(9,6), "longitude" numeric(9,6), "is_default" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_336bda7b0a0cd04241f719fc834" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_customer_addresses_customer" ON "customer_addresses" ("customer_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "customers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "full_name" character varying(160) NOT NULL, "phone" character varying(20), "email" character varying(160), "card_number" character varying(40), "gender" character varying(10) NOT NULL DEFAULT 'unknown', "birth_date" date, "group_id" uuid, "note" character varying(300), "total_spent" numeric(18,2) NOT NULL DEFAULT '0', "sales_count" integer NOT NULL DEFAULT '0', "last_sale_at" TIMESTAMP WITH TIME ZONE, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_133ec679a801fab5e070f73d3ea" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_customers_tenant_card" ON "customers" ("tenant_id", "card_number") WHERE "card_number" IS NOT NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_customers_tenant_phone" ON "customers" ("tenant_id", "phone") WHERE "phone" IS NOT NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(`CREATE INDEX "idx_customers_group" ON "customers" ("group_id") `);
    await queryRunner.query(`CREATE INDEX "idx_customers_tenant" ON "customers" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "customer_groups" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "name" character varying(120) NOT NULL, "description" character varying(200), "discount_percent" numeric(5,2) NOT NULL DEFAULT '0', "is_auto" boolean NOT NULL DEFAULT false, "color" character varying(9), CONSTRAINT "PK_e5017659e48fc8c387ed5e453e8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_customer_groups_tenant_name" ON "customer_groups" ("tenant_id", "name") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_customer_groups_tenant" ON "customer_groups" ("tenant_id") `,
    );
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
      `ALTER TABLE "product_variants" ALTER COLUMN "attribute_values" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" ALTER COLUMN "attributes" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "tags" SET DEFAULT '{}'::text[]`);
    await queryRunner.query(
      `ALTER TABLE "audit_logs" ALTER COLUMN "payload" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "customer_addresses" ADD CONSTRAINT "FK_6be4e1a698f5c3f2c2e4c75c186" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "customer_addresses" DROP CONSTRAINT "FK_6be4e1a698f5c3f2c2e4c75c186"`,
    );
    await queryRunner.query(`ALTER TABLE "audit_logs" ALTER COLUMN "payload" SET DEFAULT '{}'`);
    await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "tags" SET DEFAULT '{}'`);
    await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "attributes" SET DEFAULT '{}'`);
    await queryRunner.query(
      `ALTER TABLE "product_variants" ALTER COLUMN "attribute_values" SET DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE "shifts" ALTER COLUMN "totals_by_method" SET DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_invitations" ALTER COLUMN "branch_ids" SET DEFAULT '{}'`,
    );
    await queryRunner.query(`ALTER TABLE "tenant_settings" ALTER COLUMN "extra" SET DEFAULT '{}'`);
    await queryRunner.query(`DROP INDEX "public"."idx_customer_groups_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_customer_groups_tenant_name"`);
    await queryRunner.query(`DROP TABLE "customer_groups"`);
    await queryRunner.query(`DROP INDEX "public"."idx_customers_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_customers_group"`);
    await queryRunner.query(`DROP INDEX "public"."uq_customers_tenant_phone"`);
    await queryRunner.query(`DROP INDEX "public"."uq_customers_tenant_card"`);
    await queryRunner.query(`DROP TABLE "customers"`);
    await queryRunner.query(`DROP INDEX "public"."idx_customer_addresses_customer"`);
    await queryRunner.query(`DROP TABLE "customer_addresses"`);
    await queryRunner.query(`DROP INDEX "public"."idx_coupon_redemptions_coupon"`);
    await queryRunner.query(`DROP INDEX "public"."idx_coupon_redemptions_customer"`);
    await queryRunner.query(`DROP TABLE "coupon_redemptions"`);
    await queryRunner.query(`DROP INDEX "public"."idx_coupons_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_coupons_tenant_code"`);
    await queryRunner.query(`DROP TABLE "coupons"`);
    await queryRunner.query(`DROP INDEX "public"."idx_discounts_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_discounts_active"`);
    await queryRunner.query(`DROP TABLE "discounts"`);
    await queryRunner.query(`DROP INDEX "public"."idx_promotions_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_promotions_active"`);
    await queryRunner.query(`DROP TABLE "promotions"`);
    await queryRunner.query(`DROP INDEX "public"."idx_loyalty_accounts_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_loyalty_accounts_customer"`);
    await queryRunner.query(`DROP TABLE "loyalty_accounts"`);
    await queryRunner.query(`DROP INDEX "public"."idx_loyalty_programs_tenant"`);
    await queryRunner.query(`DROP TABLE "loyalty_programs"`);
    await queryRunner.query(`DROP INDEX "public"."idx_loyalty_txns_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_loyalty_txns_account"`);
    await queryRunner.query(`DROP INDEX "public"."idx_loyalty_txns_customer"`);
    await queryRunner.query(`DROP INDEX "public"."idx_loyalty_txns_ref"`);
    await queryRunner.query(`DROP TABLE "loyalty_transactions"`);
  }
}
