import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "color_palettes" ADD COLUMN "is_private" boolean DEFAULT false;
  ALTER TABLE "typography_specs" ADD COLUMN "is_private" boolean DEFAULT false;
  ALTER TABLE "logo_sets" ADD COLUMN "is_private" boolean DEFAULT false;
  ALTER TABLE "downloadable_assets" ADD COLUMN "is_private" boolean DEFAULT false;
  ALTER TABLE "media" DROP COLUMN "visibility";
  DROP TYPE "public"."enum_media_visibility";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_media_visibility" AS ENUM('public', 'authenticated', 'admin');
  ALTER TABLE "media" ADD COLUMN "visibility" "enum_media_visibility" DEFAULT 'authenticated';
  ALTER TABLE "color_palettes" DROP COLUMN "is_private";
  ALTER TABLE "typography_specs" DROP COLUMN "is_private";
  ALTER TABLE "logo_sets" DROP COLUMN "is_private";
  ALTER TABLE "downloadable_assets" DROP COLUMN "is_private";`)
}
