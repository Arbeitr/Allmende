import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Migration: YunoHost SSO — pending sessions table + role update
 *
 * Creates:
 * - `yunohost_pending_sessions` raw table for OIDC 2FA flow
 * - Adds `yunohost_oidc` to sso_audit_log method enum
 * - Adds `oidc_sub`, `stage` columns to sso_audit_log
 * - Adds `yunohost_setup` value to users role enum
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  // 1. Create pending sessions table (NOT a Payload collection)
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "yunohost_pending_sessions" (
      "id"         text        NOT NULL PRIMARY KEY,
      "user_id"    text        NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      "expires_at" timestamptz NOT NULL
    );
  `)

  // Index for fast lookup by id and cleanup of expired rows
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "yunohost_pending_sessions_expires_at_idx"
      ON "yunohost_pending_sessions" ("expires_at");
  `)

  // 2. Add yunohost_oidc to sso_audit_log method enum
  await db.execute(sql`
    ALTER TYPE "public"."enum_sso_audit_log_method" ADD VALUE 'yunohost_oidc';
  `)

  // 3. Add oidcSub column to sso_audit_log
  await db.execute(sql`
    ALTER TABLE "sso_audit_log"
      ADD COLUMN IF NOT EXISTS "oidc_sub" varchar,
      ADD COLUMN IF NOT EXISTS "stage" varchar;
  `)

  // 4. Add yunohost_setup to users role enum
  await db.execute(sql`
    ALTER TYPE "public"."enum_users_role" ADD VALUE 'yunohost_setup';
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Drop pending sessions table
  await db.execute(sql`DROP TABLE IF EXISTS "yunohost_pending_sessions";`)

  // Note: PostgreSQL does not support removing enum values.
  // Manually rebuild enums if needed.
  await db.execute(sql`
    ALTER TABLE "sso_audit_log"
      DROP COLUMN IF EXISTS "oidc_sub",
      DROP COLUMN IF EXISTS "stage";
  `)
}
