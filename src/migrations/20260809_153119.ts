import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "media" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "brands" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "color_palettes" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "typography_specs" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "logo_sets" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "iconography_guidelines" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "layout_systems" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "imagery_guidelines" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "downloadable_assets" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "guidelines" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "component_libraries" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "moodboards" ADD COLUMN "created_by_id" integer;
  ALTER TABLE "media" ADD CONSTRAINT "media_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "brands" ADD CONSTRAINT "brands_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "color_palettes" ADD CONSTRAINT "color_palettes_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "typography_specs" ADD CONSTRAINT "typography_specs_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "iconography_guidelines" ADD CONSTRAINT "iconography_guidelines_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "layout_systems" ADD CONSTRAINT "layout_systems_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagery_guidelines" ADD CONSTRAINT "imagery_guidelines_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "downloadable_assets" ADD CONSTRAINT "downloadable_assets_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines" ADD CONSTRAINT "guidelines_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "component_libraries" ADD CONSTRAINT "component_libraries_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "moodboards" ADD CONSTRAINT "moodboards_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "media_created_by_idx" ON "media" USING btree ("created_by_id");
  CREATE INDEX "brands_created_by_idx" ON "brands" USING btree ("created_by_id");
  CREATE INDEX "color_palettes_created_by_idx" ON "color_palettes" USING btree ("created_by_id");
  CREATE INDEX "typography_specs_created_by_idx" ON "typography_specs" USING btree ("created_by_id");
  CREATE INDEX "logo_sets_created_by_idx" ON "logo_sets" USING btree ("created_by_id");
  CREATE INDEX "iconography_guidelines_created_by_idx" ON "iconography_guidelines" USING btree ("created_by_id");
  CREATE INDEX "layout_systems_created_by_idx" ON "layout_systems" USING btree ("created_by_id");
  CREATE INDEX "imagery_guidelines_created_by_idx" ON "imagery_guidelines" USING btree ("created_by_id");
  CREATE INDEX "downloadable_assets_created_by_idx" ON "downloadable_assets" USING btree ("created_by_id");
  CREATE INDEX "guidelines_created_by_idx" ON "guidelines" USING btree ("created_by_id");
  CREATE INDEX "component_libraries_created_by_idx" ON "component_libraries" USING btree ("created_by_id");
  CREATE INDEX "moodboards_created_by_idx" ON "moodboards" USING btree ("created_by_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "media" DROP CONSTRAINT "media_created_by_id_users_id_fk";
  
  ALTER TABLE "brands" DROP CONSTRAINT "brands_created_by_id_users_id_fk";
  
  ALTER TABLE "color_palettes" DROP CONSTRAINT "color_palettes_created_by_id_users_id_fk";
  
  ALTER TABLE "typography_specs" DROP CONSTRAINT "typography_specs_created_by_id_users_id_fk";
  
  ALTER TABLE "logo_sets" DROP CONSTRAINT "logo_sets_created_by_id_users_id_fk";
  
  ALTER TABLE "iconography_guidelines" DROP CONSTRAINT "iconography_guidelines_created_by_id_users_id_fk";
  
  ALTER TABLE "layout_systems" DROP CONSTRAINT "layout_systems_created_by_id_users_id_fk";
  
  ALTER TABLE "imagery_guidelines" DROP CONSTRAINT "imagery_guidelines_created_by_id_users_id_fk";
  
  ALTER TABLE "downloadable_assets" DROP CONSTRAINT "downloadable_assets_created_by_id_users_id_fk";
  
  ALTER TABLE "guidelines" DROP CONSTRAINT "guidelines_created_by_id_users_id_fk";
  
  ALTER TABLE "component_libraries" DROP CONSTRAINT "component_libraries_created_by_id_users_id_fk";
  
  ALTER TABLE "moodboards" DROP CONSTRAINT "moodboards_created_by_id_users_id_fk";
  
  DROP INDEX "media_created_by_idx";
  DROP INDEX "brands_created_by_idx";
  DROP INDEX "color_palettes_created_by_idx";
  DROP INDEX "typography_specs_created_by_idx";
  DROP INDEX "logo_sets_created_by_idx";
  DROP INDEX "iconography_guidelines_created_by_idx";
  DROP INDEX "layout_systems_created_by_idx";
  DROP INDEX "imagery_guidelines_created_by_idx";
  DROP INDEX "downloadable_assets_created_by_idx";
  DROP INDEX "guidelines_created_by_idx";
  DROP INDEX "component_libraries_created_by_idx";
  DROP INDEX "moodboards_created_by_idx";
  ALTER TABLE "media" DROP COLUMN "created_by_id";
  ALTER TABLE "brands" DROP COLUMN "created_by_id";
  ALTER TABLE "color_palettes" DROP COLUMN "created_by_id";
  ALTER TABLE "typography_specs" DROP COLUMN "created_by_id";
  ALTER TABLE "logo_sets" DROP COLUMN "created_by_id";
  ALTER TABLE "iconography_guidelines" DROP COLUMN "created_by_id";
  ALTER TABLE "layout_systems" DROP COLUMN "created_by_id";
  ALTER TABLE "imagery_guidelines" DROP COLUMN "created_by_id";
  ALTER TABLE "downloadable_assets" DROP COLUMN "created_by_id";
  ALTER TABLE "guidelines" DROP COLUMN "created_by_id";
  ALTER TABLE "component_libraries" DROP COLUMN "created_by_id";
  ALTER TABLE "moodboards" DROP COLUMN "created_by_id";`)
}
