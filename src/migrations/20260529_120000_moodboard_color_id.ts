import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "moodboards_items" DROP COLUMN IF EXISTS "color_index";
    ALTER TABLE "moodboards_items" ADD COLUMN "color_id" varchar;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "moodboards_items" DROP COLUMN IF EXISTS "color_id";
    ALTER TABLE "moodboards_items" ADD COLUMN "color_index" numeric;
  `)
}
