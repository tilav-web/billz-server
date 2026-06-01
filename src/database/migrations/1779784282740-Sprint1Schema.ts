import { MigrationInterface, QueryRunner } from 'typeorm';

export class Sprint1Schema1779784282740 implements MigrationInterface {
  name = 'Sprint1Schema1779784282740';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "user_credentials" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "user_id" uuid NOT NULL, "password_hash" text, "password_changed_at" TIMESTAMP WITH TIME ZONE, "must_change_password" boolean NOT NULL DEFAULT false, "failed_login_count" smallint NOT NULL DEFAULT '0', "locked_until" TIMESTAMP WITH TIME ZONE, "two_factor_enabled" boolean NOT NULL DEFAULT false, "two_factor_secret" text, "two_factor_backup_codes" text array, CONSTRAINT "REL_dd0918407944553611bb3eb3dd" UNIQUE ("user_id"), CONSTRAINT "PK_5cadc04d03e2d9fe76e1b44eb34" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_user_credentials_user" ON "user_credentials" ("user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "permissions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "key" character varying(80) NOT NULL, "label" character varying(120) NOT NULL, "description" text, "group_key" character varying(40) NOT NULL, "group_label" character varying(80) NOT NULL, "resource" character varying(40) NOT NULL, "resource_label" character varying(80) NOT NULL, "action" character varying(30) NOT NULL, "is_platform_only" boolean NOT NULL DEFAULT false, "is_write_action" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_920331560282b8bd21bb02290df" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_permissions_group" ON "permissions" ("group_key") `);
    await queryRunner.query(`CREATE UNIQUE INDEX "uq_permissions_key" ON "permissions" ("key") `);
    await queryRunner.query(
      `CREATE TABLE "roles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid, "name" character varying(60) NOT NULL, "description" character varying(200), "is_system" boolean NOT NULL DEFAULT false, "is_platform_role" boolean NOT NULL DEFAULT false, "is_owner_role" boolean NOT NULL DEFAULT false, "cloned_from_role_id" uuid, CONSTRAINT "PK_c1433d71a4838793a49dcad46ab" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_roles_system_name" ON "roles" ("name") WHERE "is_system" = true`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_roles_tenant_name" ON "roles" ("tenant_id", "name") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_roles_tenant" ON "roles" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "branches" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "name" character varying(120) NOT NULL, "address" text, "phone" character varying(20), "working_hours" character varying(80), "is_main" boolean NOT NULL DEFAULT false, "is_active" boolean NOT NULL DEFAULT true, "timezone" character varying(64) NOT NULL DEFAULT 'Asia/Tashkent', "latitude" numeric(9,6), "longitude" numeric(9,6), CONSTRAINT "PK_7f37d3b42defea97f1df0d19535" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_branches_tenant_active" ON "branches" ("tenant_id", "is_active") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_branches_tenant" ON "branches" ("tenant_id") `);
    await queryRunner.query(
      `CREATE TABLE "tenant_subscriptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "plan_code" character varying(40) NOT NULL DEFAULT 'trial', "billing_period" character varying(10) NOT NULL DEFAULT 'monthly', "status" character varying(20) NOT NULL DEFAULT 'trial', "current_period_start" TIMESTAMP WITH TIME ZONE NOT NULL, "current_period_end" TIMESTAMP WITH TIME ZONE NOT NULL, "cancelled_at" TIMESTAMP WITH TIME ZONE, "cancel_reason" character varying(200), CONSTRAINT "REL_c59c97d5c1343951e044c137f0" UNIQUE ("tenant_id"), CONSTRAINT "PK_9455f2b3b10365e81538a079da3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_tenant_subs_period_end" ON "tenant_subscriptions" ("current_period_end") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_tenant_subs_status" ON "tenant_subscriptions" ("status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_tenant_subs_tenant" ON "tenant_subscriptions" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "tenant_settings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "allow_negative_stock" boolean NOT NULL DEFAULT false, "cost_method" character varying(20) NOT NULL DEFAULT 'moving_average', "fiscal_provider" character varying(40), "force_owner_2fa" boolean NOT NULL DEFAULT false, "extra" jsonb NOT NULL DEFAULT '{}'::jsonb, CONSTRAINT "REL_a6abc1c3ed0df635955fc852f1" UNIQUE ("tenant_id"), CONSTRAINT "PK_69225c0ca64bcbbf9af8a217043" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "idx_tenant_settings_tenant" ON "tenant_settings" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "tenants" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "name" character varying(160) NOT NULL, "legal_name" character varying(200), "inn" character varying(20), "phone" character varying(20), "email" character varying(160), "logo_url" text, "country" character(2) NOT NULL DEFAULT 'UZ', "currency" character(3) NOT NULL DEFAULT 'UZS', "timezone" character varying(64) NOT NULL DEFAULT 'Asia/Tashkent', "language" character(2) NOT NULL DEFAULT 'uz', "status" character varying(20) NOT NULL DEFAULT 'trial', "trial_ends_at" TIMESTAMP WITH TIME ZONE, "suspended_at" TIMESTAMP WITH TIME ZONE, "owner_user_id" uuid, CONSTRAINT "PK_53be67a04681c66b87ee27c9321" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_tenants_status" ON "tenants" ("status") `);
    await queryRunner.query(
      `CREATE TABLE "user_branches" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_user_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "is_default" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_45063e37edfcad5acaa0158c53a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_user_branches_branch" ON "user_branches" ("branch_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_user_branches_tu" ON "user_branches" ("tenant_user_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_user_branches" ON "user_branches" ("tenant_user_id", "branch_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "tenant_users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "user_id" uuid NOT NULL, "role_id" uuid NOT NULL, "pin_hash" text, "pin_set_at" TIMESTAMP WITH TIME ZONE, "pin_failed_count" smallint NOT NULL DEFAULT '0', "is_active" boolean NOT NULL DEFAULT true, "is_read_only" boolean NOT NULL DEFAULT false, "invited_by_id" uuid, "invited_at" TIMESTAMP WITH TIME ZONE, "joined_at" TIMESTAMP WITH TIME ZONE, "last_active_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_8ce1bc9e3a5887c234900365447" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_tenant_users_role" ON "tenant_users" ("role_id") `);
    await queryRunner.query(`CREATE INDEX "idx_tenant_users_user" ON "tenant_users" ("user_id") `);
    await queryRunner.query(
      `CREATE INDEX "idx_tenant_users_tenant" ON "tenant_users" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_tenant_users" ON "tenant_users" ("tenant_id", "user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "phone" character varying(20) NOT NULL, "phone_verified_at" TIMESTAMP WITH TIME ZONE, "email" character varying(160), "email_verified_at" TIMESTAMP WITH TIME ZONE, "full_name" character varying(160) NOT NULL, "avatar_url" text, "language" character(2) NOT NULL DEFAULT 'uz', "timezone" character varying(64) NOT NULL DEFAULT 'Asia/Tashkent', "status" character varying(20) NOT NULL DEFAULT 'active', "is_platform_staff" boolean NOT NULL DEFAULT false, "platform_role" character varying(30), "last_login_at" TIMESTAMP WITH TIME ZONE, "last_login_ip" inet, CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_users_platform" ON "users" ("is_platform_staff") `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_users_email" ON "users" ("email") WHERE "email" IS NOT NULL AND "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_users_phone" ON "users" ("phone") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "user_invitations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "phone" character varying(20) NOT NULL, "full_name" character varying(160) NOT NULL, "email" character varying(160), "role_id" uuid NOT NULL, "branch_ids" uuid array NOT NULL DEFAULT '{}'::uuid[], "invited_by_id" uuid NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'pending', "accepted_at" TIMESTAMP WITH TIME ZONE, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_c8005acb91c3ce9a7ae581eca8f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_user_invitations_status" ON "user_invitations" ("status") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_user_invitations_phone" ON "user_invitations" ("phone") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_user_invitations_tenant" ON "user_invitations" ("tenant_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "user_permission_overrides" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_user_id" uuid NOT NULL, "permission" character varying(80) NOT NULL, "mode" character varying(10) NOT NULL, "reason" character varying(200), "granted_by_id" uuid, "expires_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_8630d6e8e9664d946595eb6d86a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_user_perm_override_expires" ON "user_permission_overrides" ("expires_at") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_user_perm_override" ON "user_permission_overrides" ("tenant_user_id", "permission") `,
    );
    await queryRunner.query(
      `CREATE TABLE "refresh_tokens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "user_id" uuid NOT NULL, "token_hash" text NOT NULL, "tenant_id" uuid, "branch_id" uuid, "device_id" uuid, "session_type" character varying(20) NOT NULL DEFAULT 'web', "device_name" character varying(160), "ip" inet, "user_agent" text, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "revoked_at" TIMESTAMP WITH TIME ZONE, "revoked_reason" character varying(60), "last_used_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_refresh_tokens_expires" ON "refresh_tokens" ("expires_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_refresh_tokens_user" ON "refresh_tokens" ("user_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_refresh_tokens_hash" ON "refresh_tokens" ("token_hash") `,
    );
    await queryRunner.query(
      `CREATE TABLE "phone_otp_codes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "phone" character varying(20) NOT NULL, "code_hash" text NOT NULL, "purpose" character varying(30) NOT NULL, "attempts" smallint NOT NULL DEFAULT '0', "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "used_at" TIMESTAMP WITH TIME ZONE, "ip" inet, CONSTRAINT "PK_c219c380b64965e026e6501a285" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_phone_otp_expires" ON "phone_otp_codes" ("expires_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_phone_otp_phone_purpose" ON "phone_otp_codes" ("phone", "purpose", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "login_attempts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "identifier" character varying(160) NOT NULL, "user_id" uuid, "success" boolean NOT NULL, "failure_reason" character varying(40), "ip" inet, "user_agent" text, "session_type" character varying(20), CONSTRAINT "PK_070e613c8f768b1a70742705c5b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_login_attempts_ip" ON "login_attempts" ("ip", "created_at") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_login_attempts_user" ON "login_attempts" ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_login_attempts_identifier" ON "login_attempts" ("identifier", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "devices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "name" character varying(120) NOT NULL, "device_fingerprint" character varying(200) NOT NULL, "device_token_hash" text NOT NULL, "paired_by_id" uuid NOT NULL, "paired_at" TIMESTAMP WITH TIME ZONE NOT NULL, "last_seen_at" TIMESTAMP WITH TIME ZONE, "is_active" boolean NOT NULL DEFAULT true, "revoked_at" TIMESTAMP WITH TIME ZONE, "revoked_by_id" uuid, CONSTRAINT "PK_b1514758245c12daf43486dd1f0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "idx_devices_branch" ON "devices" ("branch_id") `);
    await queryRunner.query(`CREATE INDEX "idx_devices_tenant" ON "devices" ("tenant_id") `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_devices_fingerprint" ON "devices" ("device_fingerprint") `,
    );
    await queryRunner.query(
      `CREATE TABLE "audit_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP WITH TIME ZONE, "tenant_id" uuid, "actor_user_id" uuid, "actor_label" character varying(200), "action" character varying(80) NOT NULL, "target_type" character varying(60), "target_id" uuid, "target_label" character varying(200), "payload" jsonb NOT NULL DEFAULT '{}'::jsonb, "ip" inet, "user_agent" text, "request_id" character varying(80), CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_audit_logs_target" ON "audit_logs" ("target_type", "target_id") `,
    );
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_action" ON "audit_logs" ("action") `);
    await queryRunner.query(
      `CREATE INDEX "idx_audit_logs_actor" ON "audit_logs" ("actor_user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_audit_logs_tenant" ON "audit_logs" ("tenant_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "role_permissions" ("role_id" uuid NOT NULL, "permission_id" uuid NOT NULL, CONSTRAINT "PK_25d24010f53bb80b78e412c9656" PRIMARY KEY ("role_id", "permission_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_178199805b901ccd220ab7740e" ON "role_permissions" ("role_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_17022daf3f885f7d35423e9971" ON "role_permissions" ("permission_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "user_credentials" ADD CONSTRAINT "FK_dd0918407944553611bb3eb3ddc" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "branches" ADD CONSTRAINT "FK_fda619979f40a6a44fc9baf02c3" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_subscriptions" ADD CONSTRAINT "FK_c59c97d5c1343951e044c137f02" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_settings" ADD CONSTRAINT "FK_a6abc1c3ed0df635955fc852f1c" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_branches" ADD CONSTRAINT "FK_a8dc02dbf1cb0e8783304ed235e" FOREIGN KEY ("tenant_user_id") REFERENCES "tenant_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_branches" ADD CONSTRAINT "FK_7252d91dd610730c97d6b58ae79" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_users" ADD CONSTRAINT "FK_85a7f13b3f434940151fb44f4c1" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_users" ADD CONSTRAINT "FK_d53e87bfe2cfc2bf22180bb5f73" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_users" ADD CONSTRAINT "FK_65cb192c95318a63e3c793156bf" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_permission_overrides" ADD CONSTRAINT "FK_07a4d98b2cf50726eb3eec00fa6" FOREIGN KEY ("tenant_user_id") REFERENCES "tenant_users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" ADD CONSTRAINT "FK_178199805b901ccd220ab7740ec" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" ADD CONSTRAINT "FK_17022daf3f885f7d35423e9971e" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "role_permissions" DROP CONSTRAINT "FK_17022daf3f885f7d35423e9971e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "role_permissions" DROP CONSTRAINT "FK_178199805b901ccd220ab7740ec"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_permission_overrides" DROP CONSTRAINT "FK_07a4d98b2cf50726eb3eec00fa6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_users" DROP CONSTRAINT "FK_65cb192c95318a63e3c793156bf"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_users" DROP CONSTRAINT "FK_d53e87bfe2cfc2bf22180bb5f73"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_users" DROP CONSTRAINT "FK_85a7f13b3f434940151fb44f4c1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_branches" DROP CONSTRAINT "FK_7252d91dd610730c97d6b58ae79"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_branches" DROP CONSTRAINT "FK_a8dc02dbf1cb0e8783304ed235e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_settings" DROP CONSTRAINT "FK_a6abc1c3ed0df635955fc852f1c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tenant_subscriptions" DROP CONSTRAINT "FK_c59c97d5c1343951e044c137f02"`,
    );
    await queryRunner.query(
      `ALTER TABLE "branches" DROP CONSTRAINT "FK_fda619979f40a6a44fc9baf02c3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_credentials" DROP CONSTRAINT "FK_dd0918407944553611bb3eb3ddc"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_17022daf3f885f7d35423e9971"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_178199805b901ccd220ab7740e"`);
    await queryRunner.query(`DROP TABLE "role_permissions"`);
    await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_actor"`);
    await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_action"`);
    await queryRunner.query(`DROP INDEX "public"."idx_audit_logs_target"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
    await queryRunner.query(`DROP INDEX "public"."uq_devices_fingerprint"`);
    await queryRunner.query(`DROP INDEX "public"."idx_devices_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_devices_branch"`);
    await queryRunner.query(`DROP TABLE "devices"`);
    await queryRunner.query(`DROP INDEX "public"."idx_login_attempts_identifier"`);
    await queryRunner.query(`DROP INDEX "public"."idx_login_attempts_user"`);
    await queryRunner.query(`DROP INDEX "public"."idx_login_attempts_ip"`);
    await queryRunner.query(`DROP TABLE "login_attempts"`);
    await queryRunner.query(`DROP INDEX "public"."idx_phone_otp_phone_purpose"`);
    await queryRunner.query(`DROP INDEX "public"."idx_phone_otp_expires"`);
    await queryRunner.query(`DROP TABLE "phone_otp_codes"`);
    await queryRunner.query(`DROP INDEX "public"."uq_refresh_tokens_hash"`);
    await queryRunner.query(`DROP INDEX "public"."idx_refresh_tokens_user"`);
    await queryRunner.query(`DROP INDEX "public"."idx_refresh_tokens_expires"`);
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);
    await queryRunner.query(`DROP INDEX "public"."uq_user_perm_override"`);
    await queryRunner.query(`DROP INDEX "public"."idx_user_perm_override_expires"`);
    await queryRunner.query(`DROP TABLE "user_permission_overrides"`);
    await queryRunner.query(`DROP INDEX "public"."idx_user_invitations_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_user_invitations_phone"`);
    await queryRunner.query(`DROP INDEX "public"."idx_user_invitations_status"`);
    await queryRunner.query(`DROP TABLE "user_invitations"`);
    await queryRunner.query(`DROP INDEX "public"."uq_users_phone"`);
    await queryRunner.query(`DROP INDEX "public"."uq_users_email"`);
    await queryRunner.query(`DROP INDEX "public"."idx_users_platform"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP INDEX "public"."uq_tenant_users"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tenant_users_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tenant_users_user"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tenant_users_role"`);
    await queryRunner.query(`DROP TABLE "tenant_users"`);
    await queryRunner.query(`DROP INDEX "public"."uq_user_branches"`);
    await queryRunner.query(`DROP INDEX "public"."idx_user_branches_tu"`);
    await queryRunner.query(`DROP INDEX "public"."idx_user_branches_branch"`);
    await queryRunner.query(`DROP TABLE "user_branches"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tenants_status"`);
    await queryRunner.query(`DROP TABLE "tenants"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tenant_settings_tenant"`);
    await queryRunner.query(`DROP TABLE "tenant_settings"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tenant_subs_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tenant_subs_status"`);
    await queryRunner.query(`DROP INDEX "public"."idx_tenant_subs_period_end"`);
    await queryRunner.query(`DROP TABLE "tenant_subscriptions"`);
    await queryRunner.query(`DROP INDEX "public"."idx_branches_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."idx_branches_tenant_active"`);
    await queryRunner.query(`DROP TABLE "branches"`);
    await queryRunner.query(`DROP INDEX "public"."idx_roles_tenant"`);
    await queryRunner.query(`DROP INDEX "public"."uq_roles_tenant_name"`);
    await queryRunner.query(`DROP INDEX "public"."uq_roles_system_name"`);
    await queryRunner.query(`DROP TABLE "roles"`);
    await queryRunner.query(`DROP INDEX "public"."uq_permissions_key"`);
    await queryRunner.query(`DROP INDEX "public"."idx_permissions_group"`);
    await queryRunner.query(`DROP TABLE "permissions"`);
    await queryRunner.query(`DROP INDEX "public"."uq_user_credentials_user"`);
    await queryRunner.query(`DROP TABLE "user_credentials"`);
  }
}
