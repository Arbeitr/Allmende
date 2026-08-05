import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_guidelines_sections_section_type" ADD VALUE 'image-carousel' BEFORE 'personality-traits';
  CREATE TABLE "guidelines_sections_carousel_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer,
  	"title" varchar,
  	"caption" varchar
  );
  
  ALTER TABLE "guidelines_sections_carousel_items" ADD CONSTRAINT "guidelines_sections_carousel_items_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections_carousel_items" ADD CONSTRAINT "guidelines_sections_carousel_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."guidelines_sections"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "guidelines_sections_carousel_items_order_idx" ON "guidelines_sections_carousel_items" USING btree ("_order");
  CREATE INDEX "guidelines_sections_carousel_items_parent_id_idx" ON "guidelines_sections_carousel_items" USING btree ("_parent_id");
  CREATE INDEX "guidelines_sections_carousel_items_image_idx" ON "guidelines_sections_carousel_items" USING btree ("image_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "guidelines_sections_carousel_items" CASCADE;
  ALTER TABLE "guidelines_sections" ALTER COLUMN "section_type" SET DATA TYPE text;
  ALTER TABLE "guidelines_sections" ALTER COLUMN "section_type" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum_guidelines_sections_section_type";
  CREATE TYPE "public"."enum_guidelines_sections_section_type" AS ENUM('text', 'color-palette', 'typography', 'logo-gallery', 'downloads', 'do-dont', 'personality-traits', 'tonality-matrix', 'imagery-reference', 'iconography-reference', 'layout-reference', 'template-gallery', 'accessibility-info');
  ALTER TABLE "guidelines_sections" ALTER COLUMN "section_type" SET DEFAULT 'text'::"public"."enum_guidelines_sections_section_type";
  ALTER TABLE "guidelines_sections" ALTER COLUMN "section_type" SET DATA TYPE "public"."enum_guidelines_sections_section_type" USING "section_type"::"public"."enum_guidelines_sections_section_type";`)
}
