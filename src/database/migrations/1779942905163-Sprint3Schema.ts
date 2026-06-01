import { MigrationInterface, QueryRunner } from 'typeorm';

export class Sprint3Schema1779942905163 implements MigrationInterface {
  name = 'Sprint3Schema1779942905163';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "suppliers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "code" character varying(40) NOT NULL, "name" character varying(200) NOT NULL, "phone" character varying(20), "email" character varying(160), "inn" character varying(20), "address" text, "contact_person" character varying(160), "balance" numeric(18,2) NOT NULL DEFAULT '0', "currency" character(3) NOT NULL DEFAULT 'UZS', "is_active" boolean NOT NULL DEFAULT true, "note" character varying(300), CONSTRAINT "PK_b70ac51766a9e3144f778cfe81e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_suppliers_tenant_code" ON "suppliers" ("tenant_id", "code") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_suppliers_tenant" ON "suppliers" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "supplier_return_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "supplier_return_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "quantity" numeric(18,3) NOT NULL, "unit_cost" numeric(18,4) NOT NULL, "line_total" numeric(18,2) NOT NULL, CONSTRAINT "PK_28827c40eef29faaeaee24fe4d8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_supplier_return_items_sr" ON "supplier_return_items" ("supplier_return_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "supplier_returns" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "number" character varying(40) NOT NULL, "supplier_id" uuid NOT NULL, "warehouse_id" uuid NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'draft', "total_amount" numeric(18,2) NOT NULL DEFAULT '0', "note" character varying(300), "created_by_id" uuid, "confirmed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_700c8777a97d463d3ecc01aa189" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_supplier_returns_supplier" ON "supplier_returns" ("supplier_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_supplier_returns_tenant" ON "supplier_returns" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "supplier_payments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "supplier_id" uuid NOT NULL, "direction" character varying(10) NOT NULL DEFAULT 'payment', "amount" numeric(18,2) NOT NULL, "currency" character(3) NOT NULL DEFAULT 'UZS', "method" character varying(20) NOT NULL DEFAULT 'cash', "purchase_order_id" uuid, "note" character varying(300), "created_by_id" uuid, CONSTRAINT "PK_76e86f3194494faf999c652dbf9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_supplier_payments_supplier" ON "supplier_payments" ("supplier_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_supplier_payments_tenant" ON "supplier_payments" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "purchase_order_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "purchase_order_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "quantity" numeric(18,3) NOT NULL, "unit_cost" numeric(18,4) NOT NULL, "line_total" numeric(18,2) NOT NULL, CONSTRAINT "PK_e8b7568d25c41e3290db596b312" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_purchase_items_po" ON "purchase_order_items" ("purchase_order_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "purchase_orders" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "number" character varying(40) NOT NULL, "supplier_id" uuid NOT NULL, "warehouse_id" uuid NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'draft', "payment_mode" character varying(10) NOT NULL DEFAULT 'credit', "total_amount" numeric(18,2) NOT NULL DEFAULT '0', "paid_amount" numeric(18,2) NOT NULL DEFAULT '0', "currency" character(3) NOT NULL DEFAULT 'UZS', "note" character varying(300), "created_by_id" uuid, "confirmed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_05148947415204a897e8beb2553" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_purchases_status" ON "purchase_orders" ("tenant_id", "status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_purchases_supplier" ON "purchase_orders" ("supplier_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_purchases_tenant" ON "purchase_orders" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "write_off_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "write_off_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "quantity" numeric(18,3) NOT NULL, "unit_cost" numeric(18,4) NOT NULL DEFAULT '0', CONSTRAINT "PK_eb5cdfcce0113f8a2160e620a74" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_write_off_items_wo" ON "write_off_items" ("write_off_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "write_offs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "number" character varying(40) NOT NULL, "warehouse_id" uuid NOT NULL, "reason" character varying(30) NOT NULL DEFAULT 'other', "note" character varying(300), "total_cost" numeric(18,2) NOT NULL DEFAULT '0', "created_by_id" uuid, CONSTRAINT "PK_5ea700b624a2713f69dcf5998ae" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_write_offs_warehouse" ON "write_offs" ("warehouse_id") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_write_offs_tenant" ON "write_offs" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "warehouses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "code" character varying(40) NOT NULL, "name" character varying(120) NOT NULL, "is_default" boolean NOT NULL DEFAULT false, "is_active" boolean NOT NULL DEFAULT true, CONSTRAINT "PK_56ae21ee2432b2270b48867e4be" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_warehouses_tenant_code" ON "warehouses" ("tenant_id", "code") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_warehouses_branch" ON "warehouses" ("branch_id") `);
    await queryRunner.query(`CREATE INDEX "idx_warehouses_tenant" ON "warehouses" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "stocktaking_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "stocktaking_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "expected_quantity" numeric(18,3) NOT NULL DEFAULT '0', "counted_quantity" numeric(18,3), "unit_cost" numeric(18,4) NOT NULL DEFAULT '0', "counted" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_58f420886923e721db08232966b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_stocktaking_items" ON "stocktaking_items" ("stocktaking_id", "variant_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_stocktaking_items_st" ON "stocktaking_items" ("stocktaking_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "stocktakings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "number" character varying(40) NOT NULL, "warehouse_id" uuid NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'in_progress', "note" character varying(300), "created_by_id" uuid, "finalized_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_1cf2747acb892dcd658425b1940" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_stocktakings_status" ON "stocktakings" ("tenant_id", "status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_stocktakings_warehouse" ON "stocktakings" ("warehouse_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_stocktakings_tenant" ON "stocktakings" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "stock" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "warehouse_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "quantity" numeric(18,3) NOT NULL DEFAULT '0', "reserved_quantity" numeric(18,3) NOT NULL DEFAULT '0', "avg_cost" numeric(18,4) NOT NULL DEFAULT '0', "low_stock_threshold" numeric(18,3), "last_movement_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_092bc1fc7d860426a1dec5aa8e9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_stock_warehouse" ON "stock" ("warehouse_id") `);
    await queryRunner.query(`CREATE INDEX "idx_stock_variant" ON "stock" ("variant_id") `);
    await queryRunner.query(`CREATE INDEX "idx_stock_tenant" ON "stock" ("tenant_id") `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_stock_wh_variant" ON "stock" ("warehouse_id", "variant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "stock_transfer_items" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "transfer_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "quantity" numeric(18,3) NOT NULL, "unit_cost" numeric(18,4) NOT NULL DEFAULT '0', CONSTRAINT "PK_8acee6121ab8a5135dc84495588" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transfer_items_transfer" ON "stock_transfer_items" ("transfer_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "stock_transfers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "number" character varying(40) NOT NULL, "from_warehouse_id" uuid NOT NULL, "to_warehouse_id" uuid NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'draft', "note" character varying(300), "created_by_id" uuid, "completed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_ef738a3a4a578c7f1802c1bb50a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transfers_status" ON "stock_transfers" ("tenant_id", "status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_transfers_tenant" ON "stock_transfers" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "stock_movements" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "warehouse_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "type" character varying(30) NOT NULL, "direction" character varying(4) NOT NULL, "quantity" numeric(18,3) NOT NULL, "unit_cost" numeric(18,4) NOT NULL DEFAULT '0', "total_cost" numeric(18,2) NOT NULL DEFAULT '0', "balance_after" numeric(18,3) NOT NULL DEFAULT '0', "ref_type" character varying(40), "ref_id" uuid, "note" character varying(300), "actor_user_id" uuid, CONSTRAINT "PK_57a26b190618550d8e65fb860e7" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_movements_type" ON "stock_movements" ("type") `);
    await queryRunner.query(
      `CREATE INDEX "idx_movements_ref" ON "stock_movements" ("ref_type", "ref_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_movements_variant" ON "stock_movements" ("variant_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_movements_wh_variant" ON "stock_movements" ("warehouse_id", "variant_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_movements_tenant" ON "stock_movements" ("tenant_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "cost_layers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "warehouse_id" uuid NOT NULL, "variant_id" uuid NOT NULL, "quantity" numeric(18,3) NOT NULL, "remaining_quantity" numeric(18,3) NOT NULL, "unit_cost" numeric(18,4) NOT NULL, "source_movement_id" uuid, "is_exhausted" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_dea9bf085c506b756c217caf714" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_cost_layers_wh_variant_open" ON "cost_layers" ("warehouse_id", "variant_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_cost_layers_tenant" ON "cost_layers" ("tenant_id") `,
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
      `ALTER TABLE "supplier_return_items" ADD CONSTRAINT "FK_50ca21beefce71173cb579417ed" FOREIGN KEY ("supplier_return_id") REFERENCES "supplier_returns"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_items" ADD CONSTRAINT "FK_3f92bb44026cedfe235c8b91244" FOREIGN KEY ("purchase_order_id") REFERENCES "purchase_orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "write_off_items" ADD CONSTRAINT "FK_9ea0174f94bceed2828e4ab3c6d" FOREIGN KEY ("write_off_id") REFERENCES "write_offs"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "stocktaking_items" ADD CONSTRAINT "FK_b53402e518655e550ed1dabcc32" FOREIGN KEY ("stocktaking_id") REFERENCES "stocktakings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "stock_transfer_items" ADD CONSTRAINT "FK_6a0f024e84c92b964c516aa7b79" FOREIGN KEY ("transfer_id") REFERENCES "stock_transfers"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "stock_transfer_items" DROP CONSTRAINT "FK_6a0f024e84c92b964c516aa7b79"`,
    );
    await queryRunner.query(
      `ALTER TABLE "stocktaking_items" DROP CONSTRAINT "FK_b53402e518655e550ed1dabcc32"`,
    );
    await queryRunner.query(
      `ALTER TABLE "write_off_items" DROP CONSTRAINT "FK_9ea0174f94bceed2828e4ab3c6d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "purchase_order_items" DROP CONSTRAINT "FK_3f92bb44026cedfe235c8b91244"`,
    );
    await queryRunner.query(
      `ALTER TABLE "supplier_return_items" DROP CONSTRAINT "FK_50ca21beefce71173cb579417ed"`,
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
    await queryRunner.query(`DROP INDEX "public"."idx_cost_layers_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_cost_layers_wh_variant_open"`);
    await queryRunner.query(`DROP TABLE "cost_layers"`);
    await queryRunner.query(`DROP INDEX "public"."idx_movements_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_movements_wh_variant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_movements_variant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_movements_ref"`);
    await queryRunner.query(`DROP INDEX "public"."idx_movements_type"`);
    await queryRunner.query(`DROP TABLE "stock_movements"`);
    await queryRunner.query(`DROP INDEX "public"."idx_transfers_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_transfers_status"`);
    await queryRunner.query(`DROP TABLE "stock_transfers"`);
    await queryRunner.query(`DROP INDEX "public"."idx_transfer_items_transfer"`);
    await queryRunner.query(`DROP TABLE "stock_transfer_items"`);
    await queryRunner.query(`DROP INDEX "public"."uq_stock_wh_variant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_stock_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_stock_variant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_stock_warehouse"`);
    await queryRunner.query(`DROP TABLE "stock"`);
    await queryRunner.query(`DROP INDEX "public"."idx_stocktakings_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_stocktakings_warehouse"`);
    await queryRunner.query(`DROP INDEX "public"."idx_stocktakings_status"`);
    await queryRunner.query(`DROP TABLE "stocktakings"`);
    await queryRunner.query(`DROP INDEX "public"."idx_stocktaking_items_st"`);
    await queryRunner.query(`DROP INDEX "public"."uq_stocktaking_items"`);
    await queryRunner.query(`DROP TABLE "stocktaking_items"`);
    await queryRunner.query(`DROP INDEX "public"."idx_warehouses_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_warehouses_branch"`);
    await queryRunner.query(`DROP INDEX "public"."uq_warehouses_tenant_code"`);
    await queryRunner.query(`DROP TABLE "warehouses"`);
    await queryRunner.query(`DROP INDEX "public"."idx_write_offs_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_write_offs_warehouse"`);
    await queryRunner.query(`DROP TABLE "write_offs"`);
    await queryRunner.query(`DROP INDEX "public"."idx_write_off_items_wo"`);
    await queryRunner.query(`DROP TABLE "write_off_items"`);
    await queryRunner.query(`DROP INDEX "public"."idx_purchases_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_purchases_supplier"`);
    await queryRunner.query(`DROP INDEX "public"."idx_purchases_status"`);
    await queryRunner.query(`DROP TABLE "purchase_orders"`);
    await queryRunner.query(`DROP INDEX "public"."idx_purchase_items_po"`);
    await queryRunner.query(`DROP TABLE "purchase_order_items"`);
    await queryRunner.query(`DROP INDEX "public"."idx_supplier_payments_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_supplier_payments_supplier"`);
    await queryRunner.query(`DROP TABLE "supplier_payments"`);
    await queryRunner.query(`DROP INDEX "public"."idx_supplier_returns_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_supplier_returns_supplier"`);
    await queryRunner.query(`DROP TABLE "supplier_returns"`);
    await queryRunner.query(`DROP INDEX "public"."idx_supplier_return_items_sr"`);
    await queryRunner.query(`DROP TABLE "supplier_return_items"`);
    await queryRunner.query(`DROP INDEX "public"."idx_suppliers_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_suppliers_tenant_code"`);
    await queryRunner.query(`DROP TABLE "suppliers"`);
  }
}
