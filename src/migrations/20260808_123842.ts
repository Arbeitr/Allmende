import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_invitations_role" ADD VALUE 'sub-admin' BEFORE 'creator';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "invitations" ALTER COLUMN "role" SET DATA TYPE text;
  ALTER TABLE "invitations" ALTER COLUMN "role" SET DEFAULT 'viewer'::text;
  DROP TYPE "public"."enum_invitations_role";
  CREATE TYPE "public"."enum_invitations_role" AS ENUM('creator', 'viewer');
  ALTER TABLE "invitations" ALTER COLUMN "role" SET DEFAULT 'viewer'::"public"."enum_invitations_role";
  ALTER TABLE "invitations" ALTER COLUMN "role" SET DATA TYPE "public"."enum_invitations_role" USING "role"::"public"."enum_invitations_role";`)
}
