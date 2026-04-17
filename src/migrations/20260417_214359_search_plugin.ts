import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "search" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"priority" numeric,
  	"description" varchar,
  	"metadata" jsonb,
  	"slug" varchar,
  	"brand_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "search_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"color_palettes_id" integer,
  	"templates_id" integer,
  	"logo_sets_id" integer,
  	"typography_specs_id" integer,
  	"guidelines_id" integer,
  	"downloadable_assets_id" integer,
  	"iconography_guidelines_id" integer,
  	"imagery_guidelines_id" integer,
  	"layout_systems_id" integer
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "search_id" integer;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."search"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_color_palettes_fk" FOREIGN KEY ("color_palettes_id") REFERENCES "public"."color_palettes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_templates_fk" FOREIGN KEY ("templates_id") REFERENCES "public"."templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_logo_sets_fk" FOREIGN KEY ("logo_sets_id") REFERENCES "public"."logo_sets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_typography_specs_fk" FOREIGN KEY ("typography_specs_id") REFERENCES "public"."typography_specs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_guidelines_fk" FOREIGN KEY ("guidelines_id") REFERENCES "public"."guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_downloadable_assets_fk" FOREIGN KEY ("downloadable_assets_id") REFERENCES "public"."downloadable_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_iconography_guidelines_fk" FOREIGN KEY ("iconography_guidelines_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_imagery_guidelines_fk" FOREIGN KEY ("imagery_guidelines_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "search_rels" ADD CONSTRAINT "search_rels_layout_systems_fk" FOREIGN KEY ("layout_systems_id") REFERENCES "public"."layout_systems"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "search_slug_idx" ON "search" USING btree ("slug");
  CREATE INDEX "search_brand_slug_idx" ON "search" USING btree ("brand_slug");
  CREATE INDEX "search_updated_at_idx" ON "search" USING btree ("updated_at");
  CREATE INDEX "search_created_at_idx" ON "search" USING btree ("created_at");
  CREATE INDEX "search_rels_order_idx" ON "search_rels" USING btree ("order");
  CREATE INDEX "search_rels_parent_idx" ON "search_rels" USING btree ("parent_id");
  CREATE INDEX "search_rels_path_idx" ON "search_rels" USING btree ("path");
  CREATE INDEX "search_rels_color_palettes_id_idx" ON "search_rels" USING btree ("color_palettes_id");
  CREATE INDEX "search_rels_templates_id_idx" ON "search_rels" USING btree ("templates_id");
  CREATE INDEX "search_rels_logo_sets_id_idx" ON "search_rels" USING btree ("logo_sets_id");
  CREATE INDEX "search_rels_typography_specs_id_idx" ON "search_rels" USING btree ("typography_specs_id");
  CREATE INDEX "search_rels_guidelines_id_idx" ON "search_rels" USING btree ("guidelines_id");
  CREATE INDEX "search_rels_downloadable_assets_id_idx" ON "search_rels" USING btree ("downloadable_assets_id");
  CREATE INDEX "search_rels_iconography_guidelines_id_idx" ON "search_rels" USING btree ("iconography_guidelines_id");
  CREATE INDEX "search_rels_imagery_guidelines_id_idx" ON "search_rels" USING btree ("imagery_guidelines_id");
  CREATE INDEX "search_rels_layout_systems_id_idx" ON "search_rels" USING btree ("layout_systems_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_search_fk" FOREIGN KEY ("search_id") REFERENCES "public"."search"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_search_id_idx" ON "payload_locked_documents_rels" USING btree ("search_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "search" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "search_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "search" CASCADE;
  DROP TABLE "search_rels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_search_fk";
  
  DROP INDEX "payload_locked_documents_rels_search_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "search_id";`)
}
