import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_brands_start_page_hero_cta_buttons_variant" AS ENUM('default', 'outline');
  CREATE TYPE "public"."enum_brands_start_page_hero_cta_buttons_icon" AS ENUM('template', 'book', 'palette', 'download', 'link', 'home', 'mail', 'photo', 'file-text', 'star', 'heart', 'settings', 'user', 'search', 'calendar', 'message', 'bell', 'globe', 'rocket', 'brush', 'layout', 'folder', 'shield', 'bulb', 'arrow-right');
  CREATE TYPE "public"."enum_brands_start_page_announcements_items_type" AS ENUM('info', 'warning', 'success');
  CREATE TYPE "public"."enum_brands_start_page_quick_links_links_icon" AS ENUM('template', 'book', 'palette', 'download', 'link', 'home', 'mail', 'photo', 'file-text', 'star', 'heart', 'settings', 'user', 'search', 'calendar', 'message', 'bell', 'globe', 'rocket', 'brush', 'layout', 'folder', 'shield', 'bulb', 'arrow-right');
  CREATE TYPE "public"."enum_brands_start_page_hero_background_type" AS ENUM('default', 'color', 'image');
  CREATE TABLE "brands_start_page_hero_cta_buttons" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL,
  	"variant" "enum_brands_start_page_hero_cta_buttons_variant" DEFAULT 'default',
  	"icon" "enum_brands_start_page_hero_cta_buttons_icon"
  );
  
  CREATE TABLE "brands_start_page_announcements_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"content" jsonb,
  	"type" "enum_brands_start_page_announcements_items_type" DEFAULT 'info',
  	"active" boolean DEFAULT true
  );
  
  CREATE TABLE "brands_start_page_quick_links_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"url" varchar NOT NULL,
  	"icon" "enum_brands_start_page_quick_links_links_icon"
  );
  
  ALTER TABLE "brands" ADD COLUMN "start_page_hero_enabled" boolean DEFAULT true;
  ALTER TABLE "brands" ADD COLUMN "start_page_hero_title" varchar;
  ALTER TABLE "brands" ADD COLUMN "start_page_hero_subtitle" varchar;
  ALTER TABLE "brands" ADD COLUMN "start_page_hero_background_type" "enum_brands_start_page_hero_background_type" DEFAULT 'default';
  ALTER TABLE "brands" ADD COLUMN "start_page_hero_background_color" varchar;
  ALTER TABLE "brands" ADD COLUMN "start_page_hero_background_image_id" integer;
  ALTER TABLE "brands" ADD COLUMN "start_page_announcements_enabled" boolean DEFAULT false;
  ALTER TABLE "brands" ADD COLUMN "start_page_quick_links_enabled" boolean DEFAULT true;
  ALTER TABLE "brands" ADD COLUMN "start_page_recent_activity_enabled" boolean DEFAULT false;
  ALTER TABLE "brands" ADD COLUMN "start_page_recent_activity_item_count" numeric DEFAULT 6;
  ALTER TABLE "brands_start_page_hero_cta_buttons" ADD CONSTRAINT "brands_start_page_hero_cta_buttons_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_start_page_announcements_items" ADD CONSTRAINT "brands_start_page_announcements_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_start_page_quick_links_links" ADD CONSTRAINT "brands_start_page_quick_links_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "brands_start_page_hero_cta_buttons_order_idx" ON "brands_start_page_hero_cta_buttons" USING btree ("_order");
  CREATE INDEX "brands_start_page_hero_cta_buttons_parent_id_idx" ON "brands_start_page_hero_cta_buttons" USING btree ("_parent_id");
  CREATE INDEX "brands_start_page_announcements_items_order_idx" ON "brands_start_page_announcements_items" USING btree ("_order");
  CREATE INDEX "brands_start_page_announcements_items_parent_id_idx" ON "brands_start_page_announcements_items" USING btree ("_parent_id");
  CREATE INDEX "brands_start_page_quick_links_links_order_idx" ON "brands_start_page_quick_links_links" USING btree ("_order");
  CREATE INDEX "brands_start_page_quick_links_links_parent_id_idx" ON "brands_start_page_quick_links_links" USING btree ("_parent_id");
  ALTER TABLE "brands" ADD CONSTRAINT "brands_start_page_hero_background_image_id_media_id_fk" FOREIGN KEY ("start_page_hero_background_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "brands_start_page_hero_start_page_hero_background_image_idx" ON "brands" USING btree ("start_page_hero_background_image_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands_start_page_hero_cta_buttons" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "brands_start_page_announcements_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "brands_start_page_quick_links_links" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "brands_start_page_hero_cta_buttons" CASCADE;
  DROP TABLE "brands_start_page_announcements_items" CASCADE;
  DROP TABLE "brands_start_page_quick_links_links" CASCADE;
  ALTER TABLE "brands" DROP CONSTRAINT "brands_start_page_hero_background_image_id_media_id_fk";
  
  DROP INDEX "brands_start_page_hero_start_page_hero_background_image_idx";
  ALTER TABLE "brands" DROP COLUMN "start_page_hero_enabled";
  ALTER TABLE "brands" DROP COLUMN "start_page_hero_title";
  ALTER TABLE "brands" DROP COLUMN "start_page_hero_subtitle";
  ALTER TABLE "brands" DROP COLUMN "start_page_hero_background_type";
  ALTER TABLE "brands" DROP COLUMN "start_page_hero_background_color";
  ALTER TABLE "brands" DROP COLUMN "start_page_hero_background_image_id";
  ALTER TABLE "brands" DROP COLUMN "start_page_announcements_enabled";
  ALTER TABLE "brands" DROP COLUMN "start_page_quick_links_enabled";
  ALTER TABLE "brands" DROP COLUMN "start_page_recent_activity_enabled";
  ALTER TABLE "brands" DROP COLUMN "start_page_recent_activity_item_count";
  DROP TYPE "public"."enum_brands_start_page_hero_cta_buttons_variant";
  DROP TYPE "public"."enum_brands_start_page_hero_cta_buttons_icon";
  DROP TYPE "public"."enum_brands_start_page_announcements_items_type";
  DROP TYPE "public"."enum_brands_start_page_quick_links_links_icon";
  DROP TYPE "public"."enum_brands_start_page_hero_background_type";`)
}
