import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_sso_audit_log_method" ADD VALUE 'emergency_token';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "sso_audit_log" ALTER COLUMN "method" SET DATA TYPE text;
  DROP TYPE "public"."enum_sso_audit_log_method";
  CREATE TYPE "public"."enum_sso_audit_log_method" AS ENUM('backup_code');
  ALTER TABLE "sso_audit_log" ALTER COLUMN "method" SET DATA TYPE "public"."enum_sso_audit_log_method" USING "method"::"public"."enum_sso_audit_log_method";`)
}
