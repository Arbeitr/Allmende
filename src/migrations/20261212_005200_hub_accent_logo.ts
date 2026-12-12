import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands" ADD COLUMN "hub_hero_accent_color" varchar;
  ALTER TABLE "brands" ADD COLUMN "hub_hero_logo_set_id" integer;
  ALTER TABLE "brands" ADD CONSTRAINT "brands_hub_hero_logo_set_id_logo_sets_id_fk" FOREIGN KEY ("hub_hero_logo_set_id") REFERENCES "public"."logo_sets"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "brands_hub_hero_hub_hero_logo_set_idx" ON "brands" USING btree ("hub_hero_logo_set_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands" DROP CONSTRAINT "brands_hub_hero_logo_set_id_logo_sets_id_fk";
  
  DROP INDEX "brands_hub_hero_hub_hero_logo_set_idx";
  ALTER TABLE "brands" DROP COLUMN "hub_hero_accent_color";
  ALTER TABLE "brands" DROP COLUMN "hub_hero_logo_set_id";`)
}
