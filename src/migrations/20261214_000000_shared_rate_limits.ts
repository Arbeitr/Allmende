import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Raw tables (not Payload collections) for state that must be shared across instances:
 * - `rate_limiter`: rate-limiter-flexible RateLimiterPostgres store
 * - `yunohost_used_totp`: TOTP replay protection for the OIDC 2FA gate
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "rate_limiter" (
      "key"    varchar(255) NOT NULL PRIMARY KEY,
      "points" integer      NOT NULL DEFAULT 0,
      "expire" bigint
    );
  `)
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "yunohost_used_totp" (
      "user_id"    text        NOT NULL,
      "code_hash"  text        NOT NULL,
      "expires_at" timestamptz NOT NULL,
      PRIMARY KEY ("user_id", "code_hash")
    );
  `)
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "yunohost_used_totp_expires_at_idx"
      ON "yunohost_used_totp" ("expires_at");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP TABLE IF EXISTS "yunohost_used_totp";`)
  await db.execute(sql`DROP TABLE IF EXISTS "rate_limiter";`)
}
