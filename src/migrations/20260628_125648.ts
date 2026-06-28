import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "platform_settings" ADD COLUMN "featured_brand_id" integer;
  ALTER TABLE "platform_settings" ADD COLUMN "platform_name" varchar;
  ALTER TABLE "platform_settings" ADD COLUMN "platform_logo_id" integer;
  ALTER TABLE "platform_settings" ADD CONSTRAINT "platform_settings_featured_brand_id_brands_id_fk" FOREIGN KEY ("featured_brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "platform_settings" ADD CONSTRAINT "platform_settings_platform_logo_id_media_id_fk" FOREIGN KEY ("platform_logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "platform_settings_featured_brand_idx" ON "platform_settings" USING btree ("featured_brand_id");
  CREATE INDEX "platform_settings_platform_logo_idx" ON "platform_settings" USING btree ("platform_logo_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "platform_settings" DROP CONSTRAINT "platform_settings_featured_brand_id_brands_id_fk";
  
  ALTER TABLE "platform_settings" DROP CONSTRAINT "platform_settings_platform_logo_id_media_id_fk";
  
  DROP INDEX "platform_settings_featured_brand_idx";
  DROP INDEX "platform_settings_platform_logo_idx";
  ALTER TABLE "platform_settings" DROP COLUMN "featured_brand_id";
  ALTER TABLE "platform_settings" DROP COLUMN "platform_name";
  ALTER TABLE "platform_settings" DROP COLUMN "platform_logo_id";`)
}
