import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Existing unlisted brands default to being hidden from non-members (link access is unchanged).
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands" ADD COLUMN "unlisted_members_only" boolean DEFAULT true;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands" DROP COLUMN "unlisted_members_only";`)
}
