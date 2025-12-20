import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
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
  
  ALTER TABLE "iconography_guidelines" ADD COLUMN "affiliation_symbols_guidelines" jsonb;
  ALTER TABLE "iconography_guidelines" ADD COLUMN "affiliation_symbols_placement_rules" jsonb;
  ALTER TABLE "iconography_guidelines_affiliation_symbols_symbols" ADD CONSTRAINT "iconography_guidelines_affiliation_symbols_symbols_symbol_id_media_id_fk" FOREIGN KEY ("symbol_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "iconography_guidelines_affiliation_symbols_symbols" ADD CONSTRAINT "iconography_guidelines_affiliation_symbols_symbols_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "iconography_guidelines_affiliation_symbols_symbols_order_idx" ON "iconography_guidelines_affiliation_symbols_symbols" USING btree ("_order");
  CREATE INDEX "iconography_guidelines_affiliation_symbols_symbols_parent_id_idx" ON "iconography_guidelines_affiliation_symbols_symbols" USING btree ("_parent_id");
  CREATE INDEX "iconography_guidelines_affiliation_symbols_symbols_symbo_idx" ON "iconography_guidelines_affiliation_symbols_symbols" USING btree ("symbol_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "iconography_guidelines_affiliation_symbols_symbols" CASCADE;
  ALTER TABLE "iconography_guidelines" DROP COLUMN "affiliation_symbols_guidelines";
  ALTER TABLE "iconography_guidelines" DROP COLUMN "affiliation_symbols_placement_rules";
  DROP TYPE "public"."enum_iconography_guidelines_affiliation_symbols_symbols_purpose";`)
}
