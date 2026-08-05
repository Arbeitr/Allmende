import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands" ADD COLUMN "page_visibility_identity_private" boolean DEFAULT false;
  ALTER TABLE "brands" ADD COLUMN "page_visibility_voice_private" boolean DEFAULT false;
  ALTER TABLE "brands" ADD COLUMN "page_visibility_accessibility_private" boolean DEFAULT false;
  ALTER TABLE "brands" ADD COLUMN "page_visibility_governance_private" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands" DROP COLUMN "page_visibility_identity_private";
  ALTER TABLE "brands" DROP COLUMN "page_visibility_voice_private";
  ALTER TABLE "brands" DROP COLUMN "page_visibility_accessibility_private";
  ALTER TABLE "brands" DROP COLUMN "page_visibility_governance_private";`)
}
