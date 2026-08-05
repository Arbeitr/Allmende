import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "brands_footer_settings_footer_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL
  );
  
  CREATE TABLE "platform_settings_footer_settings_footer_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"url" varchar NOT NULL
  );
  
  ALTER TABLE "brands" ADD COLUMN "footer_settings_copyright_text" varchar;
  ALTER TABLE "brands" ADD COLUMN "footer_settings_imprint_content" jsonb;
  ALTER TABLE "brands" ADD COLUMN "footer_settings_privacy_policy_url" varchar;
  ALTER TABLE "platform_settings" ADD COLUMN "footer_settings_copyright_text" varchar;
  ALTER TABLE "platform_settings" ADD COLUMN "footer_settings_imprint_content" jsonb;
  ALTER TABLE "platform_settings" ADD COLUMN "footer_settings_privacy_policy_url" varchar;
  ALTER TABLE "brands_footer_settings_footer_links" ADD CONSTRAINT "brands_footer_settings_footer_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "platform_settings_footer_settings_footer_links" ADD CONSTRAINT "platform_settings_footer_settings_footer_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."platform_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "brands_footer_settings_footer_links_order_idx" ON "brands_footer_settings_footer_links" USING btree ("_order");
  CREATE INDEX "brands_footer_settings_footer_links_parent_id_idx" ON "brands_footer_settings_footer_links" USING btree ("_parent_id");
  CREATE INDEX "platform_settings_footer_settings_footer_links_order_idx" ON "platform_settings_footer_settings_footer_links" USING btree ("_order");
  CREATE INDEX "platform_settings_footer_settings_footer_links_parent_id_idx" ON "platform_settings_footer_settings_footer_links" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "brands_footer_settings_footer_links" CASCADE;
  DROP TABLE "platform_settings_footer_settings_footer_links" CASCADE;
  ALTER TABLE "brands" DROP COLUMN "footer_settings_copyright_text";
  ALTER TABLE "brands" DROP COLUMN "footer_settings_imprint_content";
  ALTER TABLE "brands" DROP COLUMN "footer_settings_privacy_policy_url";
  ALTER TABLE "platform_settings" DROP COLUMN "footer_settings_copyright_text";
  ALTER TABLE "platform_settings" DROP COLUMN "footer_settings_imprint_content";
  ALTER TABLE "platform_settings" DROP COLUMN "footer_settings_privacy_policy_url";`)
}
