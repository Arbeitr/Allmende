import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_typography_specs_category" ADD VALUE 'subheading' BEFORE 'body';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "typography_specs" ALTER COLUMN "category" SET DATA TYPE text;
  DROP TYPE "public"."enum_typography_specs_category";
  CREATE TYPE "public"."enum_typography_specs_category" AS ENUM('heading', 'body', 'display', 'ui', 'caption');
  ALTER TABLE "typography_specs" ALTER COLUMN "category" SET DATA TYPE "public"."enum_typography_specs_category" USING "category"::"public"."enum_typography_specs_category";`)
}
