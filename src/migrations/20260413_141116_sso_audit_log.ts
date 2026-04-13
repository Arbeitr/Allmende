import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_sso_audit_log_method" AS ENUM('emergency_token', 'backup_code');
  CREATE TABLE "sso_audit_log" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"method" "enum_sso_audit_log_method" NOT NULL,
  	"success" boolean DEFAULT false NOT NULL,
  	"ip_address" varchar,
  	"user_agent" varchar,
  	"failure_reason" varchar,
  	"wordpress_timestamp" numeric,
  	"alerts_sent" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "sso_audit_log_id" integer;
  CREATE INDEX "sso_audit_log_email_idx" ON "sso_audit_log" USING btree ("email");
  CREATE INDEX "sso_audit_log_updated_at_idx" ON "sso_audit_log" USING btree ("updated_at");
  CREATE INDEX "sso_audit_log_created_at_idx" ON "sso_audit_log" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sso_audit_log_fk" FOREIGN KEY ("sso_audit_log_id") REFERENCES "public"."sso_audit_log"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_sso_audit_log_id_idx" ON "payload_locked_documents_rels" USING btree ("sso_audit_log_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "sso_audit_log" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "sso_audit_log" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_sso_audit_log_fk";
  
  DROP INDEX "payload_locked_documents_rels_sso_audit_log_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "sso_audit_log_id";
  DROP TYPE "public"."enum_sso_audit_log_method";`)
}
