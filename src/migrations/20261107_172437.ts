import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands" ADD COLUMN "hub_hero_eyebrow" varchar;
  ALTER TABLE "brands" ADD COLUMN "hub_hero_intro" jsonb;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands" DROP COLUMN "hub_hero_eyebrow";
  ALTER TABLE "brands" DROP COLUMN "hub_hero_intro";`)
}
