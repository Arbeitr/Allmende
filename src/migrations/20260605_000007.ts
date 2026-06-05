import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "logo_sets_subdivision_variants" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"files_svg_id" integer,
  	"files_png_id" integer,
  	"files_jpg_id" integer,
  	"files_eps_id" integer,
  	"files_pdf_id" integer
  );
  
  ALTER TABLE "logo_sets_subdivision_variants" ADD CONSTRAINT "logo_sets_subdivision_variants_files_svg_id_media_id_fk" FOREIGN KEY ("files_svg_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_subdivision_variants" ADD CONSTRAINT "logo_sets_subdivision_variants_files_png_id_media_id_fk" FOREIGN KEY ("files_png_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_subdivision_variants" ADD CONSTRAINT "logo_sets_subdivision_variants_files_jpg_id_media_id_fk" FOREIGN KEY ("files_jpg_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_subdivision_variants" ADD CONSTRAINT "logo_sets_subdivision_variants_files_eps_id_media_id_fk" FOREIGN KEY ("files_eps_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_subdivision_variants" ADD CONSTRAINT "logo_sets_subdivision_variants_files_pdf_id_media_id_fk" FOREIGN KEY ("files_pdf_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_subdivision_variants" ADD CONSTRAINT "logo_sets_subdivision_variants_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."logo_sets"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "logo_sets_subdivision_variants_order_idx" ON "logo_sets_subdivision_variants" USING btree ("_order");
  CREATE INDEX "logo_sets_subdivision_variants_parent_id_idx" ON "logo_sets_subdivision_variants" USING btree ("_parent_id");
  CREATE INDEX "logo_sets_subdivision_variants_files_files_svg_idx" ON "logo_sets_subdivision_variants" USING btree ("files_svg_id");
  CREATE INDEX "logo_sets_subdivision_variants_files_files_png_idx" ON "logo_sets_subdivision_variants" USING btree ("files_png_id");
  CREATE INDEX "logo_sets_subdivision_variants_files_files_jpg_idx" ON "logo_sets_subdivision_variants" USING btree ("files_jpg_id");
  CREATE INDEX "logo_sets_subdivision_variants_files_files_eps_idx" ON "logo_sets_subdivision_variants" USING btree ("files_eps_id");
  CREATE INDEX "logo_sets_subdivision_variants_files_files_pdf_idx" ON "logo_sets_subdivision_variants" USING btree ("files_pdf_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "logo_sets_subdivision_variants" CASCADE;`)
}
