import { MigrationInterface, QueryRunner } from 'typeorm';

export class Sprint2Schema1779792296529 implements MigrationInterface {
  name = 'Sprint2Schema1779792296529';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "units" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid, "code" character varying(20) NOT NULL, "name" character varying(60) NOT NULL, "short_name" character varying(10) NOT NULL, "unit_type" character varying(20) NOT NULL DEFAULT 'piece', "allow_fractional" boolean NOT NULL DEFAULT false, "precision" smallint NOT NULL DEFAULT '0', "is_system" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_5a8f2f064919b587d93936cb223" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_units_tenant_code" ON "units" ("tenant_id", "code") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_units_tenant" ON "units" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "barcodes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "code" character varying(64) NOT NULL, "type" character varying(16) NOT NULL DEFAULT 'EAN13', "is_primary" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_96abb033220d041003ad937f587" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_barcodes_tenant_code" ON "barcodes" ("tenant_id", "code") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_barcodes_variant" ON "barcodes" ("variant_id") `);
    await queryRunner.query(`CREATE INDEX "idx_barcodes_tenant" ON "barcodes" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "product_variants" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "product_id" uuid NOT NULL, "sku" character varying(60) NOT NULL, "name" character varying(220), "is_default" boolean NOT NULL DEFAULT false, "attribute_values" jsonb NOT NULL DEFAULT '{}'::jsonb, "cost_price" numeric(18,2) NOT NULL DEFAULT '0', "cost_currency" character(3) NOT NULL DEFAULT 'UZS', "default_price" numeric(18,2) NOT NULL DEFAULT '0', "min_price" numeric(18,2), "weight_grams" integer, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_281e3f2c55652d6a22c0aa59fd7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_variants_tenant_sku" ON "product_variants" ("tenant_id", "sku") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_variants_product" ON "product_variants" ("product_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_variants_tenant" ON "product_variants" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "product_images" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "product_id" uuid NOT NULL, "variant_id" uuid, "storage_key" text NOT NULL, "url" text NOT NULL, "alt" character varying(200), "is_primary" boolean NOT NULL DEFAULT false, "sort_order" integer NOT NULL DEFAULT '0', "width" integer, "height" integer, "size_bytes" integer, "content_type" character varying(60), CONSTRAINT "PK_1974264ea7265989af8392f63a1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_product_images_product" ON "product_images" ("product_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_product_images_tenant" ON "product_images" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "products" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "name" character varying(200) NOT NULL, "slug" character varying(220), "description" text, "sku" character varying(60), "category_id" uuid, "brand_id" uuid, "unit_id" uuid, "has_variants" boolean NOT NULL DEFAULT false, "status" character varying(20) NOT NULL DEFAULT 'active', "is_service" boolean NOT NULL DEFAULT false, "is_weighed" boolean NOT NULL DEFAULT false, "cost_method" character varying(20), "attributes" jsonb NOT NULL DEFAULT '{}'::jsonb, "tags" text array NOT NULL DEFAULT '{}'::text[], CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_products_tenant_sku" ON "products" ("tenant_id", "sku") WHERE "sku" IS NOT NULL`,
    );
    await queryRunner.query(`CREATE INDEX "idx_products_brand" ON "products" ("brand_id") `);
    await queryRunner.query(`CREATE INDEX "idx_products_category" ON "products" ("category_id") `);
    await queryRunner.query(
      `CREATE INDEX "idx_products_tenant_status" ON "products" ("tenant_id", "status") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_products_tenant" ON "products" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "product_prices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "price_list_id" uuid NOT NULL, "price" numeric(18,2) NOT NULL, "currency" character(3) NOT NULL DEFAULT 'UZS', "valid_from" TIMESTAMP WITH TIME ZONE, "valid_until" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_31c33ddacf759f7c0e5d327c4bb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_product_prices_list" ON "product_prices" ("price_list_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_product_prices_variant" ON "product_prices" ("variant_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_product_prices_variant_list" ON "product_prices" ("variant_id", "price_list_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_product_prices_tenant" ON "product_prices" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "price_lists" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "code" character varying(40) NOT NULL, "name" character varying(120) NOT NULL, "currency" character(3) NOT NULL DEFAULT 'UZS', "is_default" boolean NOT NULL DEFAULT false, "is_active" boolean NOT NULL DEFAULT true, "description" character varying(200), CONSTRAINT "PK_fd66ee20b065696da25c97fa45a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_price_lists_tenant_code" ON "price_lists" ("tenant_id", "code") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_price_lists_tenant" ON "price_lists" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "categories" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "name" character varying(120) NOT NULL, "slug" character varying(140) NOT NULL, "parent_id" uuid, "path" ltree NOT NULL, "depth" smallint NOT NULL DEFAULT '0', "sort_order" integer NOT NULL DEFAULT '0', "is_active" boolean NOT NULL DEFAULT true, "icon_url" text, CONSTRAINT "PK_24dbc6126a28ff948da33e97d3b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_categories_tenant_path" ON "categories" ("tenant_id", "path") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_categories_parent" ON "categories" ("parent_id") `);
    await queryRunner.query(`CREATE INDEX "idx_categories_tenant" ON "categories" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "brands" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "name" character varying(120) NOT NULL, "slug" character varying(140) NOT NULL, "logo_url" text, "country" character(2), "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_b0c437120b624da1034a81fc561" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_brands_tenant_slug" ON "brands" ("tenant_id", "slug") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_brands_tenant" ON "brands" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "attribute_values" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "attribute_id" uuid NOT NULL, "value" character varying(120) NOT NULL, "slug" character varying(140) NOT NULL, "hex_color" character varying(9), "sort_order" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_3babf93d1842d73e7ba849c0160" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_attribute_values_attribute_slug" ON "attribute_values" ("attribute_id", "slug") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_attribute_values_attribute" ON "attribute_values" ("attribute_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_attribute_values_tenant" ON "attribute_values" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "attributes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "name" character varying(120) NOT NULL, "slug" character varying(140) NOT NULL, "kind" character varying(20) NOT NULL DEFAULT 'select', "is_variant_axis" boolean NOT NULL DEFAULT true, "sort_order" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_32216e2e61830211d3a5d7fa72c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_attributes_tenant_slug" ON "attributes" ("tenant_id", "slug") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_attributes_tenant" ON "attributes" ("tenant_id") `);
    await queryRunner.query(
      `ALTER TABLE "tenant_settings" ALTER COLUMN "extra" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_invitations" ALTER COLUMN "branch_ids" SET DEFAULT '{}'::uuid[]`,
    );
    await queryRunner.query(
      `ALTER TABLE "audit_logs" ALTER COLUMN "payload" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "barcodes" ADD CONSTRAINT "FK_fc82bf21ead468583e9ff90919a" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_variants" ADD CONSTRAINT "FK_6343513e20e2deab45edfce1316" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_images" ADD CONSTRAINT "FK_4f166bb8c2bfcef2498d97b4068" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "attribute_values" ADD CONSTRAINT "FK_be02d0f6a15bc7a0d835f832b62" FOREIGN KEY ("attribute_id") REFERENCES "attributes"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "attribute_values" DROP CONSTRAINT "FK_be02d0f6a15bc7a0d835f832b62"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_images" DROP CONSTRAINT "FK_4f166bb8c2bfcef2498d97b4068"`,
    );
    await queryRunner.query(
      `ALTER TABLE "product_variants" DROP CONSTRAINT "FK_6343513e20e2deab45edfce1316"`,
    );
    await queryRunner.query(
      `ALTER TABLE "barcodes" DROP CONSTRAINT "FK_fc82bf21ead468583e9ff90919a"`,
    );
    await queryRunner.query(`ALTER TABLE "audit_logs" ALTER COLUMN "payload" SET DEFAULT '{}'`);
    await queryRunner.query(
      `ALTER TABLE "user_invitations" ALTER COLUMN "branch_ids" SET DEFAULT '{}'`,
    );
    await queryRunner.query(`ALTER TABLE "tenant_settings" ALTER COLUMN "extra" SET DEFAULT '{}'`);
    await queryRunner.query(`DROP INDEX "public"."idx_attributes_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_attributes_tenant_slug"`);
    await queryRunner.query(`DROP TABLE "attributes"`);
    await queryRunner.query(`DROP INDEX "public"."idx_attribute_values_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_attribute_values_attribute"`);
    await queryRunner.query(`DROP INDEX "public"."uq_attribute_values_attribute_slug"`);
    await queryRunner.query(`DROP TABLE "attribute_values"`);
    await queryRunner.query(`DROP INDEX "public"."idx_brands_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_brands_tenant_slug"`);
    await queryRunner.query(`DROP TABLE "brands"`);
    await queryRunner.query(`DROP INDEX "public"."idx_categories_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_categories_parent"`);
    await queryRunner.query(`DROP INDEX "public"."uq_categories_tenant_path"`);
    await queryRunner.query(`DROP TABLE "categories"`);
    await queryRunner.query(`DROP INDEX "public"."idx_price_lists_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_price_lists_tenant_code"`);
    await queryRunner.query(`DROP TABLE "price_lists"`);
    await queryRunner.query(`DROP INDEX "public"."idx_product_prices_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_product_prices_variant_list"`);
    await queryRunner.query(`DROP INDEX "public"."idx_product_prices_variant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_product_prices_list"`);
    await queryRunner.query(`DROP TABLE "product_prices"`);
    await queryRunner.query(`DROP INDEX "public"."idx_products_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_products_tenant_status"`);
    await queryRunner.query(`DROP INDEX "public"."idx_products_category"`);
    await queryRunner.query(`DROP INDEX "public"."idx_products_brand"`);
    await queryRunner.query(`DROP INDEX "public"."uq_products_tenant_sku"`);
    await queryRunner.query(`DROP TABLE "products"`);
    await queryRunner.query(`DROP INDEX "public"."idx_product_images_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_product_images_product"`);
    await queryRunner.query(`DROP TABLE "product_images"`);
    await queryRunner.query(`DROP INDEX "public"."idx_variants_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_variants_product"`);
    await queryRunner.query(`DROP INDEX "public"."uq_variants_tenant_sku"`);
    await queryRunner.query(`DROP TABLE "product_variants"`);
    await queryRunner.query(`DROP INDEX "public"."idx_barcodes_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_barcodes_variant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_barcodes_tenant_code"`);
    await queryRunner.query(`DROP TABLE "barcodes"`);
    await queryRunner.query(`DROP INDEX "public"."idx_units_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_units_tenant_code"`);
    await queryRunner.query(`DROP TABLE "units"`);
  }
}
