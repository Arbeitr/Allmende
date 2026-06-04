import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  // 1. New enum types for moodboards (idempotent)
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE "public"."enum_moodboards_items_item_type" AS ENUM('image', 'colorPalette', 'logo', 'text');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN
      CREATE TYPE "public"."enum_moodboards_items_text_style" AS ENUM('heading', 'quote', 'body');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN
      CREATE TYPE "public"."enum_moodboards_items_size" AS ENUM('small', 'medium', 'large');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN
      CREATE TYPE "public"."enum_moodboards_status" AS ENUM('draft', 'published');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `)

  // 2. Create enum for sso_audit_log stage and convert column if not already done
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE "public"."enum_sso_audit_log_stage" AS ENUM('oidc_validated', 'totp_verified');
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `)
  await db.execute(sql`
    DO $$
    DECLARE col_type text;
    BEGIN
      SELECT data_type INTO col_type FROM information_schema.columns
        WHERE table_name = 'sso_audit_log' AND column_name = 'stage';
      IF col_type IS NOT NULL AND col_type != 'USER-DEFINED' THEN
        ALTER TABLE "sso_audit_log" ALTER COLUMN "stage"
          TYPE "public"."enum_sso_audit_log_stage"
          USING "stage"::"public"."enum_sso_audit_log_stage";
      END IF;
    END $$;
  `)

  // 3. Add new activity_log action enum values (IF NOT EXISTS requires PG 14+, use DO block)
  await db.execute(sql`
    DO $$ BEGIN ALTER TYPE "public"."enum_activity_log_action" ADD VALUE 'invitation_failed';
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN ALTER TYPE "public"."enum_activity_log_action" ADD VALUE 'invitation_retry_failed';
    EXCEPTION WHEN duplicate_object THEN null; END $$;
    DO $$ BEGIN ALTER TYPE "public"."enum_activity_log_action" ADD VALUE 'invitation_retry_success';
    EXCEPTION WHEN duplicate_object THEN null; END $$;
  `)

  // 4. Create moodboards tables
  await db.execute(sql`
    CREATE TABLE "moodboards_items" (
      "_order" integer NOT NULL,
      "_parent_id" integer NOT NULL,
      "id" varchar PRIMARY KEY NOT NULL,
      "item_type" "enum_moodboards_items_item_type" NOT NULL,
      "media_id" integer,
      "color_palette_id" integer,
      "color_index" numeric,
      "logo_id" integer,
      "text_content" varchar,
      "text_style" "enum_moodboards_items_text_style" DEFAULT 'body',
      "caption" varchar,
      "size" "enum_moodboards_items_size" DEFAULT 'medium'
    );

    CREATE TABLE "moodboards" (
      "id" serial PRIMARY KEY NOT NULL,
      "name" varchar NOT NULL,
      "description" varchar,
      "brand_id" integer NOT NULL,
      "status" "enum_moodboards_status" DEFAULT 'draft' NOT NULL,
      "updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
      "created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
    );
  `)

  // 5. Add relationship columns
  await db.execute(sql`
    ALTER TABLE "brands" ADD COLUMN "featured_moodboard_id" integer;
    ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "moodboards_id" integer;
  `)

  // 6. Foreign keys
  await db.execute(sql`
    ALTER TABLE "moodboards_items" ADD CONSTRAINT "moodboards_items_media_id_media_id_fk"
      FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "moodboards_items" ADD CONSTRAINT "moodboards_items_color_palette_id_color_palettes_id_fk"
      FOREIGN KEY ("color_palette_id") REFERENCES "public"."color_palettes"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "moodboards_items" ADD CONSTRAINT "moodboards_items_logo_id_logo_sets_id_fk"
      FOREIGN KEY ("logo_id") REFERENCES "public"."logo_sets"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "moodboards_items" ADD CONSTRAINT "moodboards_items_parent_id_fk"
      FOREIGN KEY ("_parent_id") REFERENCES "public"."moodboards"("id") ON DELETE cascade ON UPDATE no action;
    ALTER TABLE "moodboards" ADD CONSTRAINT "moodboards_brand_id_brands_id_fk"
      FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "brands" ADD CONSTRAINT "brands_featured_moodboard_id_moodboards_id_fk"
      FOREIGN KEY ("featured_moodboard_id") REFERENCES "public"."moodboards"("id") ON DELETE set null ON UPDATE no action;
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_moodboards_fk"
      FOREIGN KEY ("moodboards_id") REFERENCES "public"."moodboards"("id") ON DELETE cascade ON UPDATE no action;
  `)

  // 7. Indexes
  await db.execute(sql`
    CREATE INDEX "moodboards_items_order_idx" ON "moodboards_items" USING btree ("_order");
    CREATE INDEX "moodboards_items_parent_id_idx" ON "moodboards_items" USING btree ("_parent_id");
    CREATE INDEX "moodboards_items_media_idx" ON "moodboards_items" USING btree ("media_id");
    CREATE INDEX "moodboards_items_color_palette_idx" ON "moodboards_items" USING btree ("color_palette_id");
    CREATE INDEX "moodboards_items_logo_idx" ON "moodboards_items" USING btree ("logo_id");
    CREATE INDEX "moodboards_brand_idx" ON "moodboards" USING btree ("brand_id");
    CREATE INDEX "moodboards_updated_at_idx" ON "moodboards" USING btree ("updated_at");
    CREATE INDEX "moodboards_created_at_idx" ON "moodboards" USING btree ("created_at");
    CREATE INDEX "brands_featured_moodboard_idx" ON "brands" USING btree ("featured_moodboard_id");
    CREATE INDEX "payload_locked_documents_rels_moodboards_id_idx" ON "payload_locked_documents_rels" USING btree ("moodboards_id");
  `)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    DROP TABLE "moodboards_items" CASCADE;
    DROP TABLE "moodboards" CASCADE;
    ALTER TABLE "brands" DROP CONSTRAINT IF EXISTS "brands_featured_moodboard_id_moodboards_id_fk";
    ALTER TABLE "brands" DROP COLUMN IF EXISTS "featured_moodboard_id";
    ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_moodboards_fk";
    ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "moodboards_id";
    ALTER TABLE "sso_audit_log" ALTER COLUMN "stage" TYPE varchar;
    DROP TYPE IF EXISTS "public"."enum_moodboards_items_item_type";
    DROP TYPE IF EXISTS "public"."enum_moodboards_items_text_style";
    DROP TYPE IF EXISTS "public"."enum_moodboards_items_size";
    DROP TYPE IF EXISTS "public"."enum_moodboards_status";
    DROP TYPE IF EXISTS "public"."enum_sso_audit_log_stage";
  `)
}
