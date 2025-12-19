import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // Add better_auth_id column to users table if it doesn't exist
  await db.execute(sql`
    ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "better_auth_id" varchar;
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "users" DROP COLUMN IF EXISTS "better_auth_id";
  `)
}
