import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // Recreate the enum instead of ADD VALUE: new enum values can't be used in the same transaction
  await db.execute(sql`
  ALTER TABLE "iconography_guidelines_examples" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "public"."enum_iconography_guidelines_examples_category";
  CREATE TYPE "public"."enum_iconography_guidelines_examples_category" AS ENUM('navigation', 'action', 'communication', 'status', 'social', 'other', 'local-group', 'event', 'campaign', 'partner');
  ALTER TABLE "iconography_guidelines_examples" ALTER COLUMN "category" SET DATA TYPE "public"."enum_iconography_guidelines_examples_category" USING "category"::"public"."enum_iconography_guidelines_examples_category";
  ALTER TABLE "iconography_guidelines_examples" ADD COLUMN "usage" varchar;

  INSERT INTO "iconography_guidelines_examples" ("_order", "_parent_id", "id", "name", "file_id", "category", "usage")
  SELECT
    s."_order" + COALESCE((SELECT MAX(e."_order") FROM "iconography_guidelines_examples" e WHERE e."_parent_id" = s."_parent_id"), 0),
    s."_parent_id",
    s."id",
    s."name",
    s."symbol_id",
    s."purpose"::text::"public"."enum_iconography_guidelines_examples_category",
    s."usage"
  FROM "iconography_guidelines_affiliation_symbols_symbols" s
  WHERE s."symbol_id" IS NOT NULL;

  DROP TABLE "iconography_guidelines_affiliation_symbols_symbols" CASCADE;
  DROP TYPE "public"."enum_iconography_guidelines_affiliation_symbols_symbols_purpose";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_iconography_guidelines_affiliation_symbols_symbols_purpose" AS ENUM('local-group', 'event', 'campaign', 'partner');
  CREATE TABLE "iconography_guidelines_affiliation_symbols_symbols" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"symbol_id" integer NOT NULL,
  	"purpose" "enum_iconography_guidelines_affiliation_symbols_symbols_purpose",
  	"usage" varchar
  );

  INSERT INTO "iconography_guidelines_affiliation_symbols_symbols" ("_order", "_parent_id", "id", "name", "symbol_id", "purpose", "usage")
  SELECT
    ROW_NUMBER() OVER (PARTITION BY e."_parent_id" ORDER BY e."_order"),
    e."_parent_id",
    e."id",
    e."name",
    e."file_id",
    e."category"::text::"public"."enum_iconography_guidelines_affiliation_symbols_symbols_purpose",
    e."usage"
  FROM "iconography_guidelines_examples" e
  WHERE e."category" IN ('local-group', 'event', 'campaign', 'partner') AND e."file_id" IS NOT NULL;
  DELETE FROM "iconography_guidelines_examples" WHERE "category" IN ('local-group', 'event', 'campaign', 'partner');

  ALTER TABLE "iconography_guidelines_examples" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "public"."enum_iconography_guidelines_examples_category";
  CREATE TYPE "public"."enum_iconography_guidelines_examples_category" AS ENUM('navigation', 'action', 'communication', 'status', 'social', 'other');
  ALTER TABLE "iconography_guidelines_examples" ALTER COLUMN "category" SET DATA TYPE "public"."enum_iconography_guidelines_examples_category" USING "category"::"public"."enum_iconography_guidelines_examples_category";
  ALTER TABLE "iconography_guidelines_affiliation_symbols_symbols" ADD CONSTRAINT "iconography_guidelines_affiliation_symbols_symbols_symbol_id_media_id_fk" FOREIGN KEY ("symbol_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "iconography_guidelines_affiliation_symbols_symbols" ADD CONSTRAINT "iconography_guidelines_affiliation_symbols_symbols_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "iconography_guidelines_affiliation_symbols_symbols_order_idx" ON "iconography_guidelines_affiliation_symbols_symbols" USING btree ("_order");
  CREATE INDEX "iconography_guidelines_affiliation_symbols_symbols_parent_id_idx" ON "iconography_guidelines_affiliation_symbols_symbols" USING btree ("_parent_id");
  CREATE INDEX "iconography_guidelines_affiliation_symbols_symbols_symbo_idx" ON "iconography_guidelines_affiliation_symbols_symbols" USING btree ("symbol_id");
  ALTER TABLE "iconography_guidelines_examples" DROP COLUMN "usage";`)
}
