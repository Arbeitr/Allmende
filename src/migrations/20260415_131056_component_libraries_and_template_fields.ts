import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_component_libraries_overridable_fields_allowed_properties" AS ENUM('text', 'fill', 'fontFamily', 'fontSize', 'src');
  CREATE TYPE "public"."enum_component_libraries_category" AS ENUM('header', 'footer', 'card', 'button', 'social', 'custom');
  CREATE TABLE "component_libraries_overridable_fields_allowed_properties" (
  	"order" integer NOT NULL,
  	"parent_id" varchar NOT NULL,
  	"value" "enum_component_libraries_overridable_fields_allowed_properties",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "component_libraries_overridable_fields" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"object_id" varchar NOT NULL
  );
  
  CREATE TABLE "component_libraries" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"brand_id" integer NOT NULL,
  	"category" "enum_component_libraries_category" DEFAULT 'custom' NOT NULL,
  	"description" varchar,
  	"canvas_data" jsonb NOT NULL,
  	"thumbnail_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "component_libraries_id" integer;
  ALTER TABLE "component_libraries_overridable_fields_allowed_properties" ADD CONSTRAINT "component_libraries_overridable_fields_allowed_properties_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."component_libraries_overridable_fields"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "component_libraries_overridable_fields" ADD CONSTRAINT "component_libraries_overridable_fields_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."component_libraries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "component_libraries" ADD CONSTRAINT "component_libraries_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "component_libraries" ADD CONSTRAINT "component_libraries_thumbnail_id_media_id_fk" FOREIGN KEY ("thumbnail_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "component_libraries_overridable_fields_allowed_properties_order_idx" ON "component_libraries_overridable_fields_allowed_properties" USING btree ("order");
  CREATE INDEX "component_libraries_overridable_fields_allowed_properties_parent_idx" ON "component_libraries_overridable_fields_allowed_properties" USING btree ("parent_id");
  CREATE INDEX "component_libraries_overridable_fields_order_idx" ON "component_libraries_overridable_fields" USING btree ("_order");
  CREATE INDEX "component_libraries_overridable_fields_parent_id_idx" ON "component_libraries_overridable_fields" USING btree ("_parent_id");
  CREATE INDEX "component_libraries_brand_idx" ON "component_libraries" USING btree ("brand_id");
  CREATE INDEX "component_libraries_thumbnail_idx" ON "component_libraries" USING btree ("thumbnail_id");
  CREATE INDEX "component_libraries_updated_at_idx" ON "component_libraries" USING btree ("updated_at");
  CREATE INDEX "component_libraries_created_at_idx" ON "component_libraries" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_component_libraries_fk" FOREIGN KEY ("component_libraries_id") REFERENCES "public"."component_libraries"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_component_libraries_id_idx" ON "payload_locked_documents_rels" USING btree ("component_libraries_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "component_libraries_overridable_fields_allowed_properties" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "component_libraries_overridable_fields" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "component_libraries" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "component_libraries_overridable_fields_allowed_properties" CASCADE;
  DROP TABLE "component_libraries_overridable_fields" CASCADE;
  DROP TABLE "component_libraries" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_component_libraries_fk";
  
  DROP INDEX "payload_locked_documents_rels_component_libraries_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "component_libraries_id";
  DROP TYPE "public"."enum_component_libraries_overridable_fields_allowed_properties";
  DROP TYPE "public"."enum_component_libraries_category";`)
}
