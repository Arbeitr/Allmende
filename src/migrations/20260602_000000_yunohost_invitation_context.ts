import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Migration: Extend yunohost_pending_sessions with invitation context
 *
 * Adds invitation tracking to OIDC pending sessions for automatic
 * role/brand assignment after YunoHost TOTP verification.
 *
 * Also extends invitations collection:
 * - Adds 'failed' status for PocketID API failures
 * - Adds fields for YunoHost user invitations
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  // 1. Extend yunohost_pending_sessions table with invitation context
  await db.execute(sql`
    ALTER TABLE "yunohost_pending_sessions"
      ADD COLUMN IF NOT EXISTS "invitation_id" integer,
      ADD COLUMN IF NOT EXISTS "brand_id" integer;
  `)

  // 2. Add composite index for invitation queries
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "yunohost_pending_sessions_invitation_expires_idx"
      ON "yunohost_pending_sessions" ("invitation_id", "expires_at")
      WHERE "invitation_id" IS NOT NULL;
  `)

  // 3. Add 'failed' status to invitations status enum
  await db.execute(sql`
    ALTER TYPE "public"."enum_invitations_status" ADD VALUE 'failed';
  `)

  // 4. Add YunoHost user fields to invitations table
  await db.execute(sql`
    ALTER TABLE "invitations"
      ADD COLUMN IF NOT EXISTS "is_yunohost_user" boolean DEFAULT false,
      ADD COLUMN IF NOT EXISTS "first_name" varchar,
      ADD COLUMN IF NOT EXISTS "last_name" varchar,
      ADD COLUMN IF NOT EXISTS "pocket_id_user_id" varchar,
      ADD COLUMN IF NOT EXISTS "pocket_id_setup_token" varchar;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // Remove invitation context columns from pending sessions
  await db.execute(sql`
    ALTER TABLE "yunohost_pending_sessions"
      DROP COLUMN IF EXISTS "invitation_id",
      DROP COLUMN IF EXISTS "brand_id";
  `)

  // Drop composite index
  await db.execute(sql`
    DROP INDEX IF EXISTS "yunohost_pending_sessions_invitation_expires_idx";
  `)

  // Remove YunoHost fields from invitations (cannot remove enum value)
  await db.execute(sql`
    ALTER TABLE "invitations"
      DROP COLUMN IF EXISTS "is_yunohost_user",
      DROP COLUMN IF EXISTS "first_name",
      DROP COLUMN IF EXISTS "last_name",
      DROP COLUMN IF EXISTS "pocket_id_user_id",
      DROP COLUMN IF EXISTS "pocket_id_setup_token";
  `)
}
