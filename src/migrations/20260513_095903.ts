import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "platform_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"wordpress_sso_enabled" boolean DEFAULT true,
  	"template_builder_enabled" boolean DEFAULT true,
  	"yunohost_sso_enabled" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "sso_audit_log" ALTER COLUMN "method" SET DATA TYPE text;
  DROP TYPE "public"."enum_sso_audit_log_method";
  CREATE TYPE "public"."enum_sso_audit_log_method" AS ENUM('backup_code');
  ALTER TABLE "sso_audit_log" ALTER COLUMN "method" SET DATA TYPE "public"."enum_sso_audit_log_method" USING "method"::"public"."enum_sso_audit_log_method";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_sso_audit_log_method" ADD VALUE 'emergency_token' BEFORE 'backup_code';
  DROP TABLE "platform_settings" CASCADE;`)
}
