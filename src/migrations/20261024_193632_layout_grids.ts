import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_layout_systems_grids_medium" AS ENUM('screen', 'print', 'social', 'presentation', 'signage', 'packaging', 'other');
  CREATE TYPE "public"."enum_layout_systems_grids_unit" AS ENUM('px', 'mm', 'pt', 'in');
  CREATE TYPE "public"."enum_layout_systems_spacing_scale_unit" AS ENUM('px', 'mm', 'pt', 'rem');
  ALTER TYPE "public"."enum_layout_systems_examples_context" ADD VALUE 'print-other';
  ALTER TYPE "public"."enum_layout_systems_examples_context" ADD VALUE 'signage';
  ALTER TYPE "public"."enum_layout_systems_examples_context" ADD VALUE 'packaging';
  CREATE TABLE "layout_systems_grids_breakpoints" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"min_width" numeric,
  	"max_width" numeric,
  	"columns" numeric,
  	"gutter" numeric,
  	"margin" numeric
  );
  
  CREATE TABLE "layout_systems_grids_zones" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"color" varchar,
  	"col_start" numeric DEFAULT 1,
  	"col_span" numeric DEFAULT 1,
  	"row_start" numeric,
  	"row_span" numeric,
  	"note" varchar
  );
  
  CREATE TABLE "layout_systems_grids" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"medium" "enum_layout_systems_grids_medium" DEFAULT 'screen' NOT NULL,
  	"width" numeric NOT NULL,
  	"height" numeric NOT NULL,
  	"unit" "enum_layout_systems_grids_unit" DEFAULT 'px' NOT NULL,
  	"columns_count" numeric,
  	"columns_gutter" numeric,
  	"columns_ratio" varchar,
  	"rows_count" numeric,
  	"rows_gutter" numeric,
  	"margins_top" numeric,
  	"margins_right" numeric,
  	"margins_bottom" numeric,
  	"margins_left" numeric,
  	"bleed_top" numeric,
  	"bleed_right" numeric,
  	"bleed_bottom" numeric,
  	"bleed_left" numeric,
  	"safe_zone_top" numeric,
  	"safe_zone_right" numeric,
  	"safe_zone_bottom" numeric,
  	"safe_zone_left" numeric,
  	"baseline_increment" numeric,
  	"baseline_offset" numeric,
  	"max_content_width" numeric,
  	"notes" varchar
  );
  
  -- Free-text lengths ("24px", "1.5rem") become numbers; %, calc() etc. cannot be mapped and become NULL
  CREATE FUNCTION "layout_grids_parse_px"(v text) RETURNS numeric AS $$
    SELECT CASE
      WHEN v ~* '^[[:space:]]*-?[0-9]*[.]?[0-9]+[[:space:]]*(px)?[[:space:]]*$'
        THEN substring(v from '-?[0-9]*[.]?[0-9]+')::numeric
      WHEN v ~* '^[[:space:]]*-?[0-9]*[.]?[0-9]+[[:space:]]*r?em[[:space:]]*$'
        THEN substring(v from '-?[0-9]*[.]?[0-9]+')::numeric * 16
      ELSE NULL
    END
  $$ LANGUAGE sql IMMUTABLE;

  -- The single legacy web grid and its breakpoints become the first grid of each layout system
  INSERT INTO "layout_systems_grids" ("_order", "_parent_id", "id", "name", "medium", "width", "height", "unit", "columns_count", "columns_gutter", "margins_left", "margins_right", "max_content_width")
  SELECT 1, ls."id", 'legacy-grid-' || ls."id", 'Web Grid', 'screen', 1440, 900, 'px',
    ls."grid_specifications_columns",
    "layout_grids_parse_px"(ls."grid_specifications_gutter_size"),
    "layout_grids_parse_px"(ls."grid_specifications_margin_size"),
    "layout_grids_parse_px"(ls."grid_specifications_margin_size"),
    "layout_grids_parse_px"(ls."grid_specifications_max_width")
  FROM "layout_systems" ls
  WHERE ls."grid_specifications_columns" IS NOT NULL
    OR ls."grid_specifications_gutter_size" IS NOT NULL
    OR ls."grid_specifications_margin_size" IS NOT NULL
    OR ls."grid_specifications_max_width" IS NOT NULL
    OR EXISTS (SELECT 1 FROM "layout_systems_breakpoints" b WHERE b."_parent_id" = ls."id");

  INSERT INTO "layout_systems_grids_breakpoints" ("_order", "_parent_id", "id", "name", "min_width", "max_width", "columns", "gutter", "margin")
  SELECT b."_order", 'legacy-grid-' || b."_parent_id", b."id", b."name", b."min_width", b."max_width", b."columns",
    "layout_grids_parse_px"(b."gutter_size"), "layout_grids_parse_px"(b."margin_size")
  FROM "layout_systems_breakpoints" b;

  ALTER TABLE "layout_systems_breakpoints" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "layout_systems_breakpoints" CASCADE;
  ALTER TABLE "layout_systems" DROP CONSTRAINT "layout_systems_grid_specifications_grid_image_id_media_id_fk";
  
  DROP INDEX "layout_systems_grid_specifications_grid_specifications_g_idx";
  ALTER TABLE "layout_systems_spacing_scale" ADD COLUMN "unit" "enum_layout_systems_spacing_scale_unit" DEFAULT 'px' NOT NULL;
  UPDATE "layout_systems_spacing_scale" SET "unit" = CASE
    WHEN "value" ~* '^[[:space:]]*-?[0-9]*[.]?[0-9]+[[:space:]]*mm[[:space:]]*$' THEN 'mm'::"enum_layout_systems_spacing_scale_unit"
    WHEN "value" ~* '^[[:space:]]*-?[0-9]*[.]?[0-9]+[[:space:]]*pt[[:space:]]*$' THEN 'pt'::"enum_layout_systems_spacing_scale_unit"
    WHEN "value" ~* '^[[:space:]]*-?[0-9]*[.]?[0-9]+[[:space:]]*r?em[[:space:]]*$' THEN 'rem'::"enum_layout_systems_spacing_scale_unit"
    ELSE 'px'::"enum_layout_systems_spacing_scale_unit"
  END;
  ALTER TABLE "layout_systems_spacing_scale" ALTER COLUMN "value" SET DATA TYPE numeric USING (
    CASE WHEN "value" ~* '^[[:space:]]*-?[0-9]*[.]?[0-9]+[[:space:]]*(px|mm|pt|r?em)?[[:space:]]*$'
      THEN substring("value" from '-?[0-9]*[.]?[0-9]+')::numeric
      ELSE 0 END
  );
  ALTER TABLE "layout_systems_grids_breakpoints" ADD CONSTRAINT "layout_systems_grids_breakpoints_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."layout_systems_grids"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "layout_systems_grids_zones" ADD CONSTRAINT "layout_systems_grids_zones_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."layout_systems_grids"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "layout_systems_grids" ADD CONSTRAINT "layout_systems_grids_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."layout_systems"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "layout_systems_grids_breakpoints_order_idx" ON "layout_systems_grids_breakpoints" USING btree ("_order");
  CREATE INDEX "layout_systems_grids_breakpoints_parent_id_idx" ON "layout_systems_grids_breakpoints" USING btree ("_parent_id");
  CREATE INDEX "layout_systems_grids_zones_order_idx" ON "layout_systems_grids_zones" USING btree ("_order");
  CREATE INDEX "layout_systems_grids_zones_parent_id_idx" ON "layout_systems_grids_zones" USING btree ("_parent_id");
  CREATE INDEX "layout_systems_grids_order_idx" ON "layout_systems_grids" USING btree ("_order");
  CREATE INDEX "layout_systems_grids_parent_id_idx" ON "layout_systems_grids" USING btree ("_parent_id");
  ALTER TABLE "layout_systems" DROP COLUMN "grid_specifications_columns";
  ALTER TABLE "layout_systems" DROP COLUMN "grid_specifications_gutter_size";
  ALTER TABLE "layout_systems" DROP COLUMN "grid_specifications_margin_size";
  ALTER TABLE "layout_systems" DROP COLUMN "grid_specifications_max_width";
  ALTER TABLE "layout_systems" DROP COLUMN "grid_specifications_grid_image_id";
  DROP FUNCTION "layout_grids_parse_px"(text);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "layout_systems_breakpoints" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"min_width" numeric,
  	"max_width" numeric,
  	"columns" numeric,
  	"gutter_size" varchar,
  	"margin_size" varchar
  );
  
  ALTER TABLE "layout_systems" ADD COLUMN "grid_specifications_columns" numeric;
  ALTER TABLE "layout_systems" ADD COLUMN "grid_specifications_gutter_size" varchar;
  ALTER TABLE "layout_systems" ADD COLUMN "grid_specifications_margin_size" varchar;
  ALTER TABLE "layout_systems" ADD COLUMN "grid_specifications_max_width" varchar;
  ALTER TABLE "layout_systems" ADD COLUMN "grid_specifications_grid_image_id" integer;

  -- Best effort: only the first grid of each layout system maps back to the old single-grid fields
  UPDATE "layout_systems" ls SET
    "grid_specifications_columns" = g."columns_count",
    "grid_specifications_gutter_size" = CASE WHEN g."columns_gutter" IS NOT NULL THEN g."columns_gutter"::text || g."unit"::text END,
    "grid_specifications_margin_size" = CASE WHEN g."margins_left" IS NOT NULL THEN g."margins_left"::text || g."unit"::text END,
    "grid_specifications_max_width" = CASE WHEN g."max_content_width" IS NOT NULL THEN g."max_content_width"::text || g."unit"::text END
  FROM (SELECT DISTINCT ON ("_parent_id") * FROM "layout_systems_grids" ORDER BY "_parent_id", "_order") g
  WHERE g."_parent_id" = ls."id";

  INSERT INTO "layout_systems_breakpoints" ("_order", "_parent_id", "id", "name", "min_width", "max_width", "columns", "gutter_size", "margin_size")
  SELECT b."_order", g."_parent_id", b."id", COALESCE(b."name", ''), b."min_width", b."max_width", b."columns",
    CASE WHEN b."gutter" IS NOT NULL THEN b."gutter"::text || 'px' END,
    CASE WHEN b."margin" IS NOT NULL THEN b."margin"::text || 'px' END
  FROM "layout_systems_grids_breakpoints" b
  JOIN (SELECT DISTINCT ON ("_parent_id") * FROM "layout_systems_grids" ORDER BY "_parent_id", "_order") g ON g."id" = b."_parent_id";

  ALTER TABLE "layout_systems_grids_breakpoints" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "layout_systems_grids_zones" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "layout_systems_grids" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "layout_systems_grids_breakpoints" CASCADE;
  DROP TABLE "layout_systems_grids_zones" CASCADE;
  DROP TABLE "layout_systems_grids" CASCADE;
  UPDATE "layout_systems_examples" SET "context" = NULL WHERE "context" IN ('print-other', 'signage', 'packaging');
  ALTER TABLE "layout_systems_examples" ALTER COLUMN "context" SET DATA TYPE text;
  DROP TYPE "public"."enum_layout_systems_examples_context";
  CREATE TYPE "public"."enum_layout_systems_examples_context" AS ENUM('website', 'mobile', 'print-a4', 'print-a5', 'presentation', 'social', 'email');
  ALTER TABLE "layout_systems_examples" ALTER COLUMN "context" SET DATA TYPE "public"."enum_layout_systems_examples_context" USING "context"::"public"."enum_layout_systems_examples_context";
  ALTER TABLE "layout_systems_spacing_scale" ALTER COLUMN "value" SET DATA TYPE varchar USING ("value"::text || "unit"::text);
  ALTER TABLE "layout_systems_breakpoints" ADD CONSTRAINT "layout_systems_breakpoints_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."layout_systems"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "layout_systems_breakpoints_order_idx" ON "layout_systems_breakpoints" USING btree ("_order");
  CREATE INDEX "layout_systems_breakpoints_parent_id_idx" ON "layout_systems_breakpoints" USING btree ("_parent_id");
  ALTER TABLE "layout_systems" ADD CONSTRAINT "layout_systems_grid_specifications_grid_image_id_media_id_fk" FOREIGN KEY ("grid_specifications_grid_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "layout_systems_grid_specifications_grid_specifications_g_idx" ON "layout_systems" USING btree ("grid_specifications_grid_image_id");
  ALTER TABLE "layout_systems_spacing_scale" DROP COLUMN "unit";
  DROP TYPE "public"."enum_layout_systems_grids_medium";
  DROP TYPE "public"."enum_layout_systems_grids_unit";
  DROP TYPE "public"."enum_layout_systems_spacing_scale_unit";`)
}
