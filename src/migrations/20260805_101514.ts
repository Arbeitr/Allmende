import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "iconography_guidelines" ADD COLUMN "is_private" boolean DEFAULT false;
  ALTER TABLE "layout_systems" ADD COLUMN "is_private" boolean DEFAULT false;
  ALTER TABLE "imagery_guidelines" ADD COLUMN "is_private" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "iconography_guidelines" DROP COLUMN "is_private";
  ALTER TABLE "layout_systems" DROP COLUMN "is_private";
  ALTER TABLE "imagery_guidelines" DROP COLUMN "is_private";`)
}
