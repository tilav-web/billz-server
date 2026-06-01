import { MigrationInterface, QueryRunner } from 'typeorm';

export class Sprint4Schema1779945069052 implements MigrationInterface {
  name = 'Sprint4Schema1779945069052';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "shifts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "cashbox_id" uuid NOT NULL, "number" character varying(40) NOT NULL, "cashier_user_id" uuid NOT NULL, "status" character varying(10) NOT NULL DEFAULT 'open', "opened_at" TIMESTAMP WITH TIME ZONE NOT NULL, "closed_at" TIMESTAMP WITH TIME ZONE, "opening_cash" numeric(18,2) NOT NULL DEFAULT '0', "expected_cash" numeric(18,2), "counted_cash" numeric(18,2), "cash_difference" numeric(18,2), "sales_count" integer NOT NULL DEFAULT '0', "sales_total" numeric(18,2) NOT NULL DEFAULT '0', "returns_total" numeric(18,2) NOT NULL DEFAULT '0', "totals_by_method" jsonb NOT NULL DEFAULT '{}'::jsonb, "note" character varying(300), CONSTRAINT "PK_84d692e367e4d6cdf045828768c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_shifts_status" ON "shifts" ("tenant_id", "status") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_shifts_cashier" ON "shifts" ("cashier_user_id") `);
    await queryRunner.query(`CREATE INDEX "idx_shifts_cashbox" ON "shifts" ("cashbox_id") `);
    await queryRunner.query(`CREATE INDEX "idx_shifts_branch" ON "shifts" ("branch_id") `);
    await queryRunner.query(`CREATE INDEX "idx_shifts_tenant" ON "shifts" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "sale_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "sale_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "product_name" character varying(220) NOT NULL, "sku" character varying(60) NOT NULL, "quantity" numeric(18,3) NOT NULL, "unit_price" numeric(18,2) NOT NULL, "discount" numeric(18,2) NOT NULL DEFAULT '0', "line_total" numeric(18,2) NOT NULL, "unit_cost" numeric(18,4) NOT NULL DEFAULT '0', "cost_total" numeric(18,2) NOT NULL DEFAULT '0', "refunded_quantity" numeric(18,3) NOT NULL DEFAULT '0', CONSTRAINT "PK_5a7dc5b4562a9e590528b3e08ab" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sale_items_variant" ON "sale_items" ("variant_id") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_sale_items_sale" ON "sale_items" ("sale_id") `);
    await queryRunner.query(
      `CREATE TABLE "sale_payments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "sale_id" uuid NOT NULL, "payment_method_code" character varying(40) NOT NULL, "is_cash" boolean NOT NULL DEFAULT false, "amount" numeric(18,2) NOT NULL, CONSTRAINT "PK_1117d02608a00d131b95f60a58e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sale_payments_sale" ON "sale_payments" ("sale_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "sales" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "warehouse_id" uuid NOT NULL, "shift_id" uuid NOT NULL, "number" character varying(40) NOT NULL, "customer_id" uuid, "cashier_user_id" uuid NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'completed', "subtotal" numeric(18,2) NOT NULL, "discount_total" numeric(18,2) NOT NULL DEFAULT '0', "total" numeric(18,2) NOT NULL, "paid_total" numeric(18,2) NOT NULL, "change_amount" numeric(18,2) NOT NULL DEFAULT '0', "cost_total" numeric(18,2) NOT NULL DEFAULT '0', "profit" numeric(18,2) NOT NULL DEFAULT '0', "item_count" integer NOT NULL DEFAULT '0', "refunded_total" numeric(18,2) NOT NULL DEFAULT '0', "currency" character(3) NOT NULL DEFAULT 'UZS', "idempotency_key" character varying(80), "note" character varying(300), CONSTRAINT "PK_4f0bc990ae81dba46da680895ea" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_sales_idempotency" ON "sales" ("tenant_id", "idempotency_key") WHERE "idempotency_key" IS NOT NULL`,
    );
    await queryRunner.query(`CREATE INDEX "idx_sales_customer" ON "sales" ("customer_id") `);
    await queryRunner.query(`CREATE INDEX "idx_sales_cashier" ON "sales" ("cashier_user_id") `);
    await queryRunner.query(`CREATE INDEX "idx_sales_shift" ON "sales" ("shift_id") `);
    await queryRunner.query(`CREATE INDEX "idx_sales_branch" ON "sales" ("branch_id") `);
    await queryRunner.query(
      `CREATE INDEX "idx_sales_tenant" ON "sales" ("tenant_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "sale_return_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "sale_return_id" uuid NOT NULL, "sale_item_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "quantity" numeric(18,3) NOT NULL, "unit_price" numeric(18,2) NOT NULL, "unit_cost" numeric(18,4) NOT NULL DEFAULT '0', "line_total" numeric(18,2) NOT NULL, CONSTRAINT "PK_87c0813662620cbb412d65c0cc4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sale_return_items_return" ON "sale_return_items" ("sale_return_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "sale_returns" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "warehouse_id" uuid NOT NULL, "shift_id" uuid NOT NULL, "number" character varying(40) NOT NULL, "original_sale_id" uuid NOT NULL, "cashier_user_id" uuid NOT NULL, "reason" character varying(30) NOT NULL DEFAULT 'other', "total" numeric(18,2) NOT NULL, "refund_method_code" character varying(40) NOT NULL DEFAULT 'cash', "is_cash_refund" boolean NOT NULL DEFAULT true, "note" character varying(300), CONSTRAINT "PK_0dacb97f81ef1ca47f61409f844" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sale_returns_shift" ON "sale_returns" ("shift_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sale_returns_sale" ON "sale_returns" ("original_sale_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_sale_returns_tenant" ON "sale_returns" ("tenant_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "payment_methods" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "code" character varying(40) NOT NULL, "name" character varying(80) NOT NULL, "type" character varying(20) NOT NULL DEFAULT 'cash', "is_cash" boolean NOT NULL DEFAULT false, "is_active" boolean NOT NULL DEFAULT true, "sort_order" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_34f9b8c6dfb4ac3559f7e2820d1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_payment_methods_tenant_code" ON "payment_methods" ("tenant_id", "code") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_payment_methods_tenant" ON "payment_methods" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "incomes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "cashbox_id" uuid, "shift_id" uuid, "source" character varying(80) NOT NULL DEFAULT 'other', "amount" numeric(18,2) NOT NULL, "currency" character(3) NOT NULL DEFAULT 'UZS', "is_cash" boolean NOT NULL DEFAULT true, "note" character varying(300), "created_by_id" uuid, CONSTRAINT "PK_d737b3d0314c1f0da5461a55e5e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_incomes_shift" ON "incomes" ("shift_id") `);
    await queryRunner.query(`CREATE INDEX "idx_incomes_branch" ON "incomes" ("branch_id") `);
    await queryRunner.query(
      `CREATE INDEX "idx_incomes_tenant" ON "incomes" ("tenant_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "expenses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "cashbox_id" uuid, "shift_id" uuid, "category" character varying(30) NOT NULL DEFAULT 'other', "amount" numeric(18,2) NOT NULL, "currency" character(3) NOT NULL DEFAULT 'UZS', "is_cash" boolean NOT NULL DEFAULT true, "note" character varying(300), "created_by_id" uuid, CONSTRAINT "PK_94c3ceb17e3140abc9282c20610" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_expenses_shift" ON "expenses" ("shift_id") `);
    await queryRunner.query(`CREATE INDEX "idx_expenses_branch" ON "expenses" ("branch_id") `);
    await queryRunner.query(
      `CREATE INDEX "idx_expenses_tenant" ON "expenses" ("tenant_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "cashboxes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "code" character varying(40) NOT NULL, "name" character varying(120) NOT NULL, "is_default" boolean NOT NULL DEFAULT false, "is_active" boolean NOT NULL DEFAULT true, "current_shift_id" uuid, CONSTRAINT "PK_a7a5168173c43cb11448fc30d42" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_cashboxes_tenant_code" ON "cashboxes" ("tenant_id", "code") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_cashboxes_branch" ON "cashboxes" ("branch_id") `);
    await queryRunner.query(`CREATE INDEX "idx_cashboxes_tenant" ON "cashboxes" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "cash_movements" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "cashbox_id" uuid NOT NULL, "shift_id" uuid, "direction" character varying(4) NOT NULL, "type" character varying(20) NOT NULL, "amount" numeric(18,2) NOT NULL, "currency" character(3) NOT NULL DEFAULT 'UZS', "ref_type" character varying(40), "ref_id" uuid, "note" character varying(300), "actor_user_id" uuid, CONSTRAINT "PK_25faead19e1ff74153a01604d37" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_cash_movements_ref" ON "cash_movements" ("ref_type", "ref_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_cash_movements_cashbox" ON "cash_movements" ("cashbox_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_cash_movements_shift" ON "cash_movements" ("shift_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_cash_movements_tenant" ON "cash_movements" ("tenant_id", "created_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_settings" ALTER COLUMN "extra" SET DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_invitations" ALTER COLUMN "branch_ids" SET DEFAULT '{}'::uuid[]`,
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
      `ALTER TABLE "sale_items" ADD CONSTRAINT "FK_c210a330b80232c29c2ad68462a" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sale_payments" ADD CONSTRAINT "FK_0e4445597642c2456ebdd7e23b1" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "sale_return_items" ADD CONSTRAINT "FK_fee3a82ea330b3b8df0b41fc5da" FOREIGN KEY ("sale_return_id") REFERENCES "sale_returns"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sale_return_items" DROP CONSTRAINT "FK_fee3a82ea330b3b8df0b41fc5da"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sale_payments" DROP CONSTRAINT "FK_0e4445597642c2456ebdd7e23b1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "sale_items" DROP CONSTRAINT "FK_c210a330b80232c29c2ad68462a"`,
    );
    await queryRunner.query(`ALTER TABLE "audit_logs" ALTER COLUMN "payload" SET DEFAULT '{}'`);
    await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "tags" SET DEFAULT '{}'`);
    await queryRunner.query(`ALTER TABLE "products" ALTER COLUMN "attributes" SET DEFAULT '{}'`);
    await queryRunner.query(
      `ALTER TABLE "product_variants" ALTER COLUMN "attribute_values" SET DEFAULT '{}'`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_invitations" ALTER COLUMN "branch_ids" SET DEFAULT '{}'`,
    );
    await queryRunner.query(`ALTER TABLE "tenant_settings" ALTER COLUMN "extra" SET DEFAULT '{}'`);
    await queryRunner.query(`DROP INDEX "public"."idx_cash_movements_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_cash_movements_shift"`);
    await queryRunner.query(`DROP INDEX "public"."idx_cash_movements_cashbox"`);
    await queryRunner.query(`DROP INDEX "public"."idx_cash_movements_ref"`);
    await queryRunner.query(`DROP TABLE "cash_movements"`);
    await queryRunner.query(`DROP INDEX "public"."idx_cashboxes_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_cashboxes_branch"`);
    await queryRunner.query(`DROP INDEX "public"."uq_cashboxes_tenant_code"`);
    await queryRunner.query(`DROP TABLE "cashboxes"`);
    await queryRunner.query(`DROP INDEX "public"."idx_expenses_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_expenses_branch"`);
    await queryRunner.query(`DROP INDEX "public"."idx_expenses_shift"`);
    await queryRunner.query(`DROP TABLE "expenses"`);
    await queryRunner.query(`DROP INDEX "public"."idx_incomes_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_incomes_branch"`);
    await queryRunner.query(`DROP INDEX "public"."idx_incomes_shift"`);
    await queryRunner.query(`DROP TABLE "incomes"`);
    await queryRunner.query(`DROP INDEX "public"."idx_payment_methods_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_payment_methods_tenant_code"`);
    await queryRunner.query(`DROP TABLE "payment_methods"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sale_returns_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sale_returns_sale"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sale_returns_shift"`);
    await queryRunner.query(`DROP TABLE "sale_returns"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sale_return_items_return"`);
    await queryRunner.query(`DROP TABLE "sale_return_items"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sales_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sales_branch"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sales_shift"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sales_cashier"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sales_customer"`);
    await queryRunner.query(`DROP INDEX "public"."uq_sales_idempotency"`);
    await queryRunner.query(`DROP TABLE "sales"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sale_payments_sale"`);
    await queryRunner.query(`DROP TABLE "sale_payments"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sale_items_sale"`);
    await queryRunner.query(`DROP INDEX "public"."idx_sale_items_variant"`);
    await queryRunner.query(`DROP TABLE "sale_items"`);
    await queryRunner.query(`DROP INDEX "public"."idx_shifts_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_shifts_branch"`);
    await queryRunner.query(`DROP INDEX "public"."idx_shifts_cashbox"`);
    await queryRunner.query(`DROP INDEX "public"."idx_shifts_cashier"`);
    await queryRunner.query(`DROP INDEX "public"."idx_shifts_status"`);
    await queryRunner.query(`DROP TABLE "shifts"`);
  }
}
