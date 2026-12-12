import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Replaces the plaintext invitation token with a SHA-256 hash (existing links stay valid)
// and drops the stored Pocket-ID setup token.
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "invitations" ADD COLUMN "token_hash" varchar;
  ALTER TABLE "invitations" ADD COLUMN "accepted_by" varchar;
  UPDATE "invitations" SET "token_hash" = encode(sha256(convert_to("token", 'UTF8')), 'hex');
  ALTER TABLE "invitations" ALTER COLUMN "token_hash" SET NOT NULL;
  DROP INDEX "invitations_token_idx";
  CREATE UNIQUE INDEX "invitations_token_hash_idx" ON "invitations" USING btree ("token_hash");
  ALTER TABLE "invitations" DROP COLUMN "token";
  ALTER TABLE "invitations" DROP COLUMN "pocket_id_setup_token";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "invitations" ADD COLUMN "token" varchar;
  ALTER TABLE "invitations" ADD COLUMN "pocket_id_setup_token" varchar;
  UPDATE "invitations" SET "token" = "token_hash";
  ALTER TABLE "invitations" ALTER COLUMN "token" SET NOT NULL;
  DROP INDEX "invitations_token_hash_idx";
  CREATE UNIQUE INDEX "invitations_token_idx" ON "invitations" USING btree ("token");
  ALTER TABLE "invitations" DROP COLUMN "token_hash";
  ALTER TABLE "invitations" DROP COLUMN "accepted_by";`)
}
