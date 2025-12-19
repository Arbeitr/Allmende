import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_brands_taglines_context" AS ENUM('primary', 'secondary', 'campaign');
  CREATE TYPE "public"."enum_brands_tonality_matrix_context" AS ENUM('behoerdlich', 'intern', 'public-outreach');
  CREATE TYPE "public"."enum_brands_tonality_matrix_address_form" AS ENUM('sie', 'du', 'hybrid');
  CREATE TYPE "public"."enum_brands_tonality_matrix_gendering_approach" AS ENUM('gender-star', 'gender-colon', 'neutral', 'avoid');
  CREATE TYPE "public"."enum_color_palettes_colors_shade" AS ENUM('100', '200', '300', '400', '500', '600', '700', '800', '900');
  CREATE TYPE "public"."enum_color_palettes_accessible_pairs_wcag_level" AS ENUM('AA', 'AA-large', 'AAA');
  CREATE TYPE "public"."enum_logo_sets_responsive_versions_context" AS ENUM('web-desktop', 'web-mobile', 'app-icon', 'social', 'print-small', 'print-large', 'signage');
  CREATE TYPE "public"."enum_logo_sets_dimensions_minimum_size_unit" AS ENUM('px', 'mm', 'in');
  CREATE TYPE "public"."enum_iconography_guidelines_examples_category" AS ENUM('navigation', 'action', 'communication', 'status', 'social', 'other');
  CREATE TYPE "public"."enum_iconography_guidelines_style" AS ENUM('outline', 'filled', 'duotone', 'mixed');
  CREATE TYPE "public"."enum_layout_systems_examples_context" AS ENUM('website', 'mobile', 'print-a4', 'print-a5', 'presentation', 'social', 'email');
  CREATE TYPE "public"."enum_imagery_guidelines_data_visualization_examples_chart_type" AS ENUM('bar', 'line', 'pie', 'donut', 'area', 'scatter', 'table', 'infographic');
  CREATE TYPE "public"."enum_application_templates_template_files_format" AS ENUM('indesign', 'illustrator', 'photoshop', 'pdf', 'word', 'powerpoint', 'google-docs', 'google-slides', 'figma', 'canva', 'html', 'png', 'svg');
  CREATE TYPE "public"."enum_application_templates_social_media_specs_platform" AS ENUM('instagram-post', 'instagram-story', 'instagram-reel', 'facebook-post', 'facebook-cover', 'linkedin-post', 'linkedin-banner', 'twitter-post', 'twitter-header', 'youtube-thumbnail', 'tiktok');
  CREATE TYPE "public"."enum_application_templates_type" AS ENUM('business-card', 'letterhead', 'envelope', 'email-signature', 'presentation', 'social-media', 'document', 'poster', 'flyer', 'banner', 'name-badge', 'other');
  CREATE TYPE "public"."enum_application_templates_specifications_dimensions_unit" AS ENUM('mm', 'cm', 'px', 'in');
  CREATE TYPE "public"."enum_application_templates_specifications_color_mode" AS ENUM('cmyk', 'rgb', 'both');
  ALTER TYPE "public"."enum_guidelines_sections_section_type" ADD VALUE 'personality-traits';
  ALTER TYPE "public"."enum_guidelines_sections_section_type" ADD VALUE 'tonality-matrix';
  ALTER TYPE "public"."enum_guidelines_sections_section_type" ADD VALUE 'imagery-reference';
  ALTER TYPE "public"."enum_guidelines_sections_section_type" ADD VALUE 'iconography-reference';
  ALTER TYPE "public"."enum_guidelines_sections_section_type" ADD VALUE 'layout-reference';
  ALTER TYPE "public"."enum_guidelines_sections_section_type" ADD VALUE 'template-gallery';
  ALTER TYPE "public"."enum_guidelines_sections_section_type" ADD VALUE 'accessibility-info';
  CREATE TABLE "brands_goals" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"description" varchar
  );
  
  CREATE TABLE "brands_taglines" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"tagline" varchar NOT NULL,
  	"context" "enum_brands_taglines_context",
  	"usage" varchar
  );
  
  CREATE TABLE "brands_tonality_matrix" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"context" "enum_brands_tonality_matrix_context" NOT NULL,
  	"address_form" "enum_brands_tonality_matrix_address_form" NOT NULL,
  	"gendering_approach" "enum_brands_tonality_matrix_gendering_approach" NOT NULL,
  	"rules" jsonb
  );
  
  CREATE TABLE "brands_personality" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"trait" varchar NOT NULL,
  	"description" varchar,
  	"is_not" boolean DEFAULT false
  );
  
  CREATE TABLE "brands_voice_attributes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"attribute" varchar NOT NULL
  );
  
  CREATE TABLE "brands_terminology_glossary" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"term" varchar NOT NULL,
  	"definition" varchar NOT NULL
  );
  
  CREATE TABLE "color_palettes_accessible_pairs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"foreground_color" varchar NOT NULL,
  	"background_color" varchar NOT NULL,
  	"contrast_ratio" numeric,
  	"wcag_level" "enum_color_palettes_accessible_pairs_wcag_level",
  	"use_case" varchar
  );
  
  CREATE TABLE "typography_specs_fallback_fonts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"font_name" varchar NOT NULL
  );
  
  CREATE TABLE "logo_sets_responsive_versions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"file_id" integer NOT NULL,
  	"min_width" numeric,
  	"max_width" numeric,
  	"context" "enum_logo_sets_responsive_versions_context"
  );
  
  CREATE TABLE "logo_sets_usage_dos" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"rule" varchar NOT NULL,
  	"example_id" integer
  );
  
  CREATE TABLE "iconography_guidelines_sizing_scale" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"size" numeric NOT NULL,
  	"stroke_width" numeric,
  	"use_case" varchar
  );
  
  CREATE TABLE "iconography_guidelines_examples" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"file_id" integer NOT NULL,
  	"category" "enum_iconography_guidelines_examples_category"
  );
  
  CREATE TABLE "iconography_guidelines_dos" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"rule" varchar NOT NULL,
  	"example_id" integer
  );
  
  CREATE TABLE "iconography_guidelines_donts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"rule" varchar NOT NULL,
  	"example_id" integer
  );
  
  CREATE TABLE "iconography_guidelines" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"style" "enum_iconography_guidelines_style" NOT NULL,
  	"description" jsonb,
  	"specifications_stroke_width" numeric,
  	"specifications_corner_radius" numeric,
  	"specifications_grid_size" numeric,
  	"specifications_padding" numeric,
  	"specifications_optical_alignment" jsonb,
  	"color_guidelines" jsonb,
  	"icon_library_name" varchar,
  	"icon_library_url" varchar,
  	"icon_library_version" varchar,
  	"icon_library_license" varchar,
  	"brand_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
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
  
  CREATE TABLE "layout_systems_spacing_scale" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"use_case" varchar
  );
  
  CREATE TABLE "layout_systems_examples" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"image_id" integer NOT NULL,
  	"description" varchar,
  	"context" "enum_layout_systems_examples_context"
  );
  
  CREATE TABLE "layout_systems" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" jsonb,
  	"grid_specifications_columns" numeric,
  	"grid_specifications_gutter_size" varchar,
  	"grid_specifications_margin_size" varchar,
  	"grid_specifications_max_width" varchar,
  	"grid_specifications_grid_image_id" integer,
  	"composition_rules" jsonb,
  	"white_space_guidelines" jsonb,
  	"alignment_rules" jsonb,
  	"brand_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "imagery_guidelines_diversity_guidelines_principles" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"description" varchar
  );
  
  CREATE TABLE "imagery_guidelines_diversity_guidelines_avoid_list" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"item" varchar NOT NULL,
  	"reason" varchar
  );
  
  CREATE TABLE "imagery_guidelines_illustration_style_examples" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer NOT NULL,
  	"caption" varchar
  );
  
  CREATE TABLE "imagery_guidelines_data_visualization_examples" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer NOT NULL,
  	"chart_type" "enum_imagery_guidelines_data_visualization_examples_chart_type",
  	"caption" varchar
  );
  
  CREATE TABLE "imagery_guidelines_patterns_textures_library" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"file_id" integer NOT NULL,
  	"usage" varchar
  );
  
  CREATE TABLE "imagery_guidelines_good_examples" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer NOT NULL,
  	"caption" varchar,
  	"why_good" varchar
  );
  
  CREATE TABLE "imagery_guidelines_bad_examples" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"image_id" integer NOT NULL,
  	"caption" varchar,
  	"why_bad" varchar
  );
  
  CREATE TABLE "imagery_guidelines_image_search_keywords" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"keyword" varchar NOT NULL,
  	"notes" varchar
  );
  
  CREATE TABLE "imagery_guidelines" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"overview" jsonb,
  	"photography_direction_style" jsonb,
  	"photography_direction_lighting" jsonb,
  	"photography_direction_color_grading" jsonb,
  	"photography_direction_composition" jsonb,
  	"photography_direction_subject_guidelines" jsonb,
  	"diversity_guidelines_guidelines" jsonb,
  	"illustration_style_style" jsonb,
  	"illustration_style_color_usage" jsonb,
  	"illustration_style_line_weight" varchar,
  	"data_visualization_chart_styles" jsonb,
  	"data_visualization_color_usage" jsonb,
  	"data_visualization_accessibility_notes" jsonb,
  	"patterns_textures_guidelines" jsonb,
  	"practical_tips" jsonb,
  	"brand_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "application_templates_template_files" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"file_id" integer NOT NULL,
  	"format" "enum_application_templates_template_files_format" NOT NULL,
  	"description" varchar
  );
  
  CREATE TABLE "application_templates_editable_elements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"element" varchar NOT NULL,
  	"notes" varchar
  );
  
  CREATE TABLE "application_templates_locked_elements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"element" varchar NOT NULL,
  	"reason" varchar
  );
  
  CREATE TABLE "application_templates_social_media_specs_platform" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_application_templates_social_media_specs_platform",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "application_templates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"type" "enum_application_templates_type" NOT NULL,
  	"description" jsonb,
  	"preview_image_id" integer,
  	"specifications_dimensions_width" numeric,
  	"specifications_dimensions_height" numeric,
  	"specifications_dimensions_unit" "enum_application_templates_specifications_dimensions_unit" DEFAULT 'mm',
  	"specifications_bleed" varchar,
  	"specifications_safe_zone" varchar,
  	"specifications_color_mode" "enum_application_templates_specifications_color_mode",
  	"specifications_resolution" varchar,
  	"usage_guidelines" jsonb,
  	"social_media_specs_aspect_ratio" varchar,
  	"brand_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "brands" ADD COLUMN "vision" jsonb;
  ALTER TABLE "brands" ADD COLUMN "self_understanding" jsonb;
  ALTER TABLE "brands" ADD COLUMN "target_audience" jsonb;
  ALTER TABLE "brands" ADD COLUMN "brand_promise" jsonb;
  ALTER TABLE "brands" ADD COLUMN "positioning_statement" jsonb;
  ALTER TABLE "brands" ADD COLUMN "unique_value_proposition" jsonb;
  ALTER TABLE "brands" ADD COLUMN "brand_story" jsonb;
  ALTER TABLE "brands" ADD COLUMN "brand_essence" varchar;
  ALTER TABLE "brands" ADD COLUMN "language_guidelines" jsonb;
  ALTER TABLE "brands" ADD COLUMN "internal_communication" jsonb;
  ALTER TABLE "brands" ADD COLUMN "external_communication" jsonb;
  ALTER TABLE "brands" ADD COLUMN "name_usage" jsonb;
  ALTER TABLE "brands" ADD COLUMN "boilerplate_copy" jsonb;
  ALTER TABLE "brands" ADD COLUMN "color_contrast_notes" jsonb;
  ALTER TABLE "brands" ADD COLUMN "font_accessibility" jsonb;
  ALTER TABLE "brands" ADD COLUMN "alt_text_guidelines" jsonb;
  ALTER TABLE "brands" ADD COLUMN "inclusive_imagery_notes" jsonb;
  ALTER TABLE "brands" ADD COLUMN "brand_contact_name" varchar;
  ALTER TABLE "brands" ADD COLUMN "brand_contact_email" varchar;
  ALTER TABLE "brands" ADD COLUMN "brand_contact_department" varchar;
  ALTER TABLE "brands" ADD COLUMN "usage_rights" jsonb;
  ALTER TABLE "brands" ADD COLUMN "last_reviewed" timestamp(3) with time zone;
  ALTER TABLE "color_palettes_colors" ADD COLUMN "shade" "enum_color_palettes_colors_shade";
  ALTER TABLE "color_palettes_colors" ADD COLUMN "cmyk" varchar;
  ALTER TABLE "color_palettes_colors" ADD COLUMN "pantone" varchar;
  ALTER TABLE "color_palettes_colors" ADD COLUMN "color_ratio" numeric;
  ALTER TABLE "color_palettes" ADD COLUMN "color_ratio_guidelines" jsonb;
  ALTER TABLE "color_palettes" ADD COLUMN "color_on_photography" jsonb;
  ALTER TABLE "typography_specs" ADD COLUMN "pairing_rules" jsonb;
  ALTER TABLE "typography_specs" ADD COLUMN "accessibility_notes" jsonb;
  ALTER TABLE "logo_sets" ADD COLUMN "construction_construction_image_id" integer;
  ALTER TABLE "logo_sets" ADD COLUMN "construction_clear_space_ratio" numeric;
  ALTER TABLE "logo_sets" ADD COLUMN "construction_clear_space_image_id" integer;
  ALTER TABLE "logo_sets" ADD COLUMN "dimensions_minimum_size_width" numeric;
  ALTER TABLE "logo_sets" ADD COLUMN "dimensions_minimum_size_height" numeric;
  ALTER TABLE "logo_sets" ADD COLUMN "dimensions_minimum_size_unit" "enum_logo_sets_dimensions_minimum_size_unit" DEFAULT 'px';
  ALTER TABLE "logo_sets" ADD COLUMN "cobranding_guidelines" jsonb;
  ALTER TABLE "guidelines_sections" ADD COLUMN "imagery_ref_id" integer;
  ALTER TABLE "guidelines_sections" ADD COLUMN "iconography_ref_id" integer;
  ALTER TABLE "guidelines_sections" ADD COLUMN "layout_ref_id" integer;
  ALTER TABLE "guidelines_sections" ADD COLUMN "brand_ref_id" integer;
  ALTER TABLE "guidelines_rels" ADD COLUMN "application_templates_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "iconography_guidelines_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "layout_systems_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "imagery_guidelines_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "application_templates_id" integer;
  ALTER TABLE "brands_goals" ADD CONSTRAINT "brands_goals_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_taglines" ADD CONSTRAINT "brands_taglines_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_tonality_matrix" ADD CONSTRAINT "brands_tonality_matrix_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_personality" ADD CONSTRAINT "brands_personality_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_voice_attributes" ADD CONSTRAINT "brands_voice_attributes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_terminology_glossary" ADD CONSTRAINT "brands_terminology_glossary_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "color_palettes_accessible_pairs" ADD CONSTRAINT "color_palettes_accessible_pairs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."color_palettes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "typography_specs_fallback_fonts" ADD CONSTRAINT "typography_specs_fallback_fonts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."typography_specs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "logo_sets_responsive_versions" ADD CONSTRAINT "logo_sets_responsive_versions_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_responsive_versions" ADD CONSTRAINT "logo_sets_responsive_versions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."logo_sets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "logo_sets_usage_dos" ADD CONSTRAINT "logo_sets_usage_dos_example_id_media_id_fk" FOREIGN KEY ("example_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_usage_dos" ADD CONSTRAINT "logo_sets_usage_dos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."logo_sets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "iconography_guidelines_sizing_scale" ADD CONSTRAINT "iconography_guidelines_sizing_scale_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "iconography_guidelines_examples" ADD CONSTRAINT "iconography_guidelines_examples_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "iconography_guidelines_examples" ADD CONSTRAINT "iconography_guidelines_examples_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "iconography_guidelines_dos" ADD CONSTRAINT "iconography_guidelines_dos_example_id_media_id_fk" FOREIGN KEY ("example_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "iconography_guidelines_dos" ADD CONSTRAINT "iconography_guidelines_dos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "iconography_guidelines_donts" ADD CONSTRAINT "iconography_guidelines_donts_example_id_media_id_fk" FOREIGN KEY ("example_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "iconography_guidelines_donts" ADD CONSTRAINT "iconography_guidelines_donts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "iconography_guidelines" ADD CONSTRAINT "iconography_guidelines_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "layout_systems_breakpoints" ADD CONSTRAINT "layout_systems_breakpoints_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."layout_systems"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "layout_systems_spacing_scale" ADD CONSTRAINT "layout_systems_spacing_scale_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."layout_systems"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "layout_systems_examples" ADD CONSTRAINT "layout_systems_examples_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "layout_systems_examples" ADD CONSTRAINT "layout_systems_examples_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."layout_systems"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "layout_systems" ADD CONSTRAINT "layout_systems_grid_specifications_grid_image_id_media_id_fk" FOREIGN KEY ("grid_specifications_grid_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "layout_systems" ADD CONSTRAINT "layout_systems_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_diversity_guidelines_principles" ADD CONSTRAINT "imagery_guidelines_diversity_guidelines_principles_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_diversity_guidelines_avoid_list" ADD CONSTRAINT "imagery_guidelines_diversity_guidelines_avoid_list_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_illustration_style_examples" ADD CONSTRAINT "imagery_guidelines_illustration_style_examples_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_illustration_style_examples" ADD CONSTRAINT "imagery_guidelines_illustration_style_examples_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_data_visualization_examples" ADD CONSTRAINT "imagery_guidelines_data_visualization_examples_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_data_visualization_examples" ADD CONSTRAINT "imagery_guidelines_data_visualization_examples_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_patterns_textures_library" ADD CONSTRAINT "imagery_guidelines_patterns_textures_library_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_patterns_textures_library" ADD CONSTRAINT "imagery_guidelines_patterns_textures_library_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_good_examples" ADD CONSTRAINT "imagery_guidelines_good_examples_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_good_examples" ADD CONSTRAINT "imagery_guidelines_good_examples_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_bad_examples" ADD CONSTRAINT "imagery_guidelines_bad_examples_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_bad_examples" ADD CONSTRAINT "imagery_guidelines_bad_examples_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagery_guidelines_image_search_keywords" ADD CONSTRAINT "imagery_guidelines_image_search_keywords_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "imagery_guidelines" ADD CONSTRAINT "imagery_guidelines_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "application_templates_template_files" ADD CONSTRAINT "application_templates_template_files_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "application_templates_template_files" ADD CONSTRAINT "application_templates_template_files_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."application_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "application_templates_editable_elements" ADD CONSTRAINT "application_templates_editable_elements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."application_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "application_templates_locked_elements" ADD CONSTRAINT "application_templates_locked_elements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."application_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "application_templates_social_media_specs_platform" ADD CONSTRAINT "application_templates_social_media_specs_platform_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."application_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "application_templates" ADD CONSTRAINT "application_templates_preview_image_id_media_id_fk" FOREIGN KEY ("preview_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "application_templates" ADD CONSTRAINT "application_templates_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "brands_goals_order_idx" ON "brands_goals" USING btree ("_order");
  CREATE INDEX "brands_goals_parent_id_idx" ON "brands_goals" USING btree ("_parent_id");
  CREATE INDEX "brands_taglines_order_idx" ON "brands_taglines" USING btree ("_order");
  CREATE INDEX "brands_taglines_parent_id_idx" ON "brands_taglines" USING btree ("_parent_id");
  CREATE INDEX "brands_tonality_matrix_order_idx" ON "brands_tonality_matrix" USING btree ("_order");
  CREATE INDEX "brands_tonality_matrix_parent_id_idx" ON "brands_tonality_matrix" USING btree ("_parent_id");
  CREATE INDEX "brands_personality_order_idx" ON "brands_personality" USING btree ("_order");
  CREATE INDEX "brands_personality_parent_id_idx" ON "brands_personality" USING btree ("_parent_id");
  CREATE INDEX "brands_voice_attributes_order_idx" ON "brands_voice_attributes" USING btree ("_order");
  CREATE INDEX "brands_voice_attributes_parent_id_idx" ON "brands_voice_attributes" USING btree ("_parent_id");
  CREATE INDEX "brands_terminology_glossary_order_idx" ON "brands_terminology_glossary" USING btree ("_order");
  CREATE INDEX "brands_terminology_glossary_parent_id_idx" ON "brands_terminology_glossary" USING btree ("_parent_id");
  CREATE INDEX "color_palettes_accessible_pairs_order_idx" ON "color_palettes_accessible_pairs" USING btree ("_order");
  CREATE INDEX "color_palettes_accessible_pairs_parent_id_idx" ON "color_palettes_accessible_pairs" USING btree ("_parent_id");
  CREATE INDEX "typography_specs_fallback_fonts_order_idx" ON "typography_specs_fallback_fonts" USING btree ("_order");
  CREATE INDEX "typography_specs_fallback_fonts_parent_id_idx" ON "typography_specs_fallback_fonts" USING btree ("_parent_id");
  CREATE INDEX "logo_sets_responsive_versions_order_idx" ON "logo_sets_responsive_versions" USING btree ("_order");
  CREATE INDEX "logo_sets_responsive_versions_parent_id_idx" ON "logo_sets_responsive_versions" USING btree ("_parent_id");
  CREATE INDEX "logo_sets_responsive_versions_file_idx" ON "logo_sets_responsive_versions" USING btree ("file_id");
  CREATE INDEX "logo_sets_usage_dos_order_idx" ON "logo_sets_usage_dos" USING btree ("_order");
  CREATE INDEX "logo_sets_usage_dos_parent_id_idx" ON "logo_sets_usage_dos" USING btree ("_parent_id");
  CREATE INDEX "logo_sets_usage_dos_example_idx" ON "logo_sets_usage_dos" USING btree ("example_id");
  CREATE INDEX "iconography_guidelines_sizing_scale_order_idx" ON "iconography_guidelines_sizing_scale" USING btree ("_order");
  CREATE INDEX "iconography_guidelines_sizing_scale_parent_id_idx" ON "iconography_guidelines_sizing_scale" USING btree ("_parent_id");
  CREATE INDEX "iconography_guidelines_examples_order_idx" ON "iconography_guidelines_examples" USING btree ("_order");
  CREATE INDEX "iconography_guidelines_examples_parent_id_idx" ON "iconography_guidelines_examples" USING btree ("_parent_id");
  CREATE INDEX "iconography_guidelines_examples_file_idx" ON "iconography_guidelines_examples" USING btree ("file_id");
  CREATE INDEX "iconography_guidelines_dos_order_idx" ON "iconography_guidelines_dos" USING btree ("_order");
  CREATE INDEX "iconography_guidelines_dos_parent_id_idx" ON "iconography_guidelines_dos" USING btree ("_parent_id");
  CREATE INDEX "iconography_guidelines_dos_example_idx" ON "iconography_guidelines_dos" USING btree ("example_id");
  CREATE INDEX "iconography_guidelines_donts_order_idx" ON "iconography_guidelines_donts" USING btree ("_order");
  CREATE INDEX "iconography_guidelines_donts_parent_id_idx" ON "iconography_guidelines_donts" USING btree ("_parent_id");
  CREATE INDEX "iconography_guidelines_donts_example_idx" ON "iconography_guidelines_donts" USING btree ("example_id");
  CREATE INDEX "iconography_guidelines_brand_idx" ON "iconography_guidelines" USING btree ("brand_id");
  CREATE INDEX "iconography_guidelines_updated_at_idx" ON "iconography_guidelines" USING btree ("updated_at");
  CREATE INDEX "iconography_guidelines_created_at_idx" ON "iconography_guidelines" USING btree ("created_at");
  CREATE INDEX "layout_systems_breakpoints_order_idx" ON "layout_systems_breakpoints" USING btree ("_order");
  CREATE INDEX "layout_systems_breakpoints_parent_id_idx" ON "layout_systems_breakpoints" USING btree ("_parent_id");
  CREATE INDEX "layout_systems_spacing_scale_order_idx" ON "layout_systems_spacing_scale" USING btree ("_order");
  CREATE INDEX "layout_systems_spacing_scale_parent_id_idx" ON "layout_systems_spacing_scale" USING btree ("_parent_id");
  CREATE INDEX "layout_systems_examples_order_idx" ON "layout_systems_examples" USING btree ("_order");
  CREATE INDEX "layout_systems_examples_parent_id_idx" ON "layout_systems_examples" USING btree ("_parent_id");
  CREATE INDEX "layout_systems_examples_image_idx" ON "layout_systems_examples" USING btree ("image_id");
  CREATE INDEX "layout_systems_grid_specifications_grid_specifications_g_idx" ON "layout_systems" USING btree ("grid_specifications_grid_image_id");
  CREATE INDEX "layout_systems_brand_idx" ON "layout_systems" USING btree ("brand_id");
  CREATE INDEX "layout_systems_updated_at_idx" ON "layout_systems" USING btree ("updated_at");
  CREATE INDEX "layout_systems_created_at_idx" ON "layout_systems" USING btree ("created_at");
  CREATE INDEX "imagery_guidelines_diversity_guidelines_principles_order_idx" ON "imagery_guidelines_diversity_guidelines_principles" USING btree ("_order");
  CREATE INDEX "imagery_guidelines_diversity_guidelines_principles_parent_id_idx" ON "imagery_guidelines_diversity_guidelines_principles" USING btree ("_parent_id");
  CREATE INDEX "imagery_guidelines_diversity_guidelines_avoid_list_order_idx" ON "imagery_guidelines_diversity_guidelines_avoid_list" USING btree ("_order");
  CREATE INDEX "imagery_guidelines_diversity_guidelines_avoid_list_parent_id_idx" ON "imagery_guidelines_diversity_guidelines_avoid_list" USING btree ("_parent_id");
  CREATE INDEX "imagery_guidelines_illustration_style_examples_order_idx" ON "imagery_guidelines_illustration_style_examples" USING btree ("_order");
  CREATE INDEX "imagery_guidelines_illustration_style_examples_parent_id_idx" ON "imagery_guidelines_illustration_style_examples" USING btree ("_parent_id");
  CREATE INDEX "imagery_guidelines_illustration_style_examples_image_idx" ON "imagery_guidelines_illustration_style_examples" USING btree ("image_id");
  CREATE INDEX "imagery_guidelines_data_visualization_examples_order_idx" ON "imagery_guidelines_data_visualization_examples" USING btree ("_order");
  CREATE INDEX "imagery_guidelines_data_visualization_examples_parent_id_idx" ON "imagery_guidelines_data_visualization_examples" USING btree ("_parent_id");
  CREATE INDEX "imagery_guidelines_data_visualization_examples_image_idx" ON "imagery_guidelines_data_visualization_examples" USING btree ("image_id");
  CREATE INDEX "imagery_guidelines_patterns_textures_library_order_idx" ON "imagery_guidelines_patterns_textures_library" USING btree ("_order");
  CREATE INDEX "imagery_guidelines_patterns_textures_library_parent_id_idx" ON "imagery_guidelines_patterns_textures_library" USING btree ("_parent_id");
  CREATE INDEX "imagery_guidelines_patterns_textures_library_file_idx" ON "imagery_guidelines_patterns_textures_library" USING btree ("file_id");
  CREATE INDEX "imagery_guidelines_good_examples_order_idx" ON "imagery_guidelines_good_examples" USING btree ("_order");
  CREATE INDEX "imagery_guidelines_good_examples_parent_id_idx" ON "imagery_guidelines_good_examples" USING btree ("_parent_id");
  CREATE INDEX "imagery_guidelines_good_examples_image_idx" ON "imagery_guidelines_good_examples" USING btree ("image_id");
  CREATE INDEX "imagery_guidelines_bad_examples_order_idx" ON "imagery_guidelines_bad_examples" USING btree ("_order");
  CREATE INDEX "imagery_guidelines_bad_examples_parent_id_idx" ON "imagery_guidelines_bad_examples" USING btree ("_parent_id");
  CREATE INDEX "imagery_guidelines_bad_examples_image_idx" ON "imagery_guidelines_bad_examples" USING btree ("image_id");
  CREATE INDEX "imagery_guidelines_image_search_keywords_order_idx" ON "imagery_guidelines_image_search_keywords" USING btree ("_order");
  CREATE INDEX "imagery_guidelines_image_search_keywords_parent_id_idx" ON "imagery_guidelines_image_search_keywords" USING btree ("_parent_id");
  CREATE INDEX "imagery_guidelines_brand_idx" ON "imagery_guidelines" USING btree ("brand_id");
  CREATE INDEX "imagery_guidelines_updated_at_idx" ON "imagery_guidelines" USING btree ("updated_at");
  CREATE INDEX "imagery_guidelines_created_at_idx" ON "imagery_guidelines" USING btree ("created_at");
  CREATE INDEX "application_templates_template_files_order_idx" ON "application_templates_template_files" USING btree ("_order");
  CREATE INDEX "application_templates_template_files_parent_id_idx" ON "application_templates_template_files" USING btree ("_parent_id");
  CREATE INDEX "application_templates_template_files_file_idx" ON "application_templates_template_files" USING btree ("file_id");
  CREATE INDEX "application_templates_editable_elements_order_idx" ON "application_templates_editable_elements" USING btree ("_order");
  CREATE INDEX "application_templates_editable_elements_parent_id_idx" ON "application_templates_editable_elements" USING btree ("_parent_id");
  CREATE INDEX "application_templates_locked_elements_order_idx" ON "application_templates_locked_elements" USING btree ("_order");
  CREATE INDEX "application_templates_locked_elements_parent_id_idx" ON "application_templates_locked_elements" USING btree ("_parent_id");
  CREATE INDEX "application_templates_social_media_specs_platform_order_idx" ON "application_templates_social_media_specs_platform" USING btree ("order");
  CREATE INDEX "application_templates_social_media_specs_platform_parent_idx" ON "application_templates_social_media_specs_platform" USING btree ("parent_id");
  CREATE INDEX "application_templates_preview_image_idx" ON "application_templates" USING btree ("preview_image_id");
  CREATE INDEX "application_templates_brand_idx" ON "application_templates" USING btree ("brand_id");
  CREATE INDEX "application_templates_updated_at_idx" ON "application_templates" USING btree ("updated_at");
  CREATE INDEX "application_templates_created_at_idx" ON "application_templates" USING btree ("created_at");
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_construction_construction_image_id_media_id_fk" FOREIGN KEY ("construction_construction_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_construction_clear_space_image_id_media_id_fk" FOREIGN KEY ("construction_clear_space_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections" ADD CONSTRAINT "guidelines_sections_imagery_ref_id_imagery_guidelines_id_fk" FOREIGN KEY ("imagery_ref_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections" ADD CONSTRAINT "guidelines_sections_iconography_ref_id_iconography_guidelines_id_fk" FOREIGN KEY ("iconography_ref_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections" ADD CONSTRAINT "guidelines_sections_layout_ref_id_layout_systems_id_fk" FOREIGN KEY ("layout_ref_id") REFERENCES "public"."layout_systems"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections" ADD CONSTRAINT "guidelines_sections_brand_ref_id_brands_id_fk" FOREIGN KEY ("brand_ref_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_rels" ADD CONSTRAINT "guidelines_rels_application_templates_fk" FOREIGN KEY ("application_templates_id") REFERENCES "public"."application_templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_iconography_guidelines_fk" FOREIGN KEY ("iconography_guidelines_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_layout_systems_fk" FOREIGN KEY ("layout_systems_id") REFERENCES "public"."layout_systems"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_imagery_guidelines_fk" FOREIGN KEY ("imagery_guidelines_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_application_templates_fk" FOREIGN KEY ("application_templates_id") REFERENCES "public"."application_templates"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "logo_sets_construction_construction_construction_image_idx" ON "logo_sets" USING btree ("construction_construction_image_id");
  CREATE INDEX "logo_sets_construction_construction_clear_space_image_idx" ON "logo_sets" USING btree ("construction_clear_space_image_id");
  CREATE INDEX "guidelines_sections_imagery_ref_idx" ON "guidelines_sections" USING btree ("imagery_ref_id");
  CREATE INDEX "guidelines_sections_iconography_ref_idx" ON "guidelines_sections" USING btree ("iconography_ref_id");
  CREATE INDEX "guidelines_sections_layout_ref_idx" ON "guidelines_sections" USING btree ("layout_ref_id");
  CREATE INDEX "guidelines_sections_brand_ref_idx" ON "guidelines_sections" USING btree ("brand_ref_id");
  CREATE INDEX "guidelines_rels_application_templates_id_idx" ON "guidelines_rels" USING btree ("application_templates_id");
  CREATE INDEX "payload_locked_documents_rels_iconography_guidelines_id_idx" ON "payload_locked_documents_rels" USING btree ("iconography_guidelines_id");
  CREATE INDEX "payload_locked_documents_rels_layout_systems_id_idx" ON "payload_locked_documents_rels" USING btree ("layout_systems_id");
  CREATE INDEX "payload_locked_documents_rels_imagery_guidelines_id_idx" ON "payload_locked_documents_rels" USING btree ("imagery_guidelines_id");
  CREATE INDEX "payload_locked_documents_rels_application_templates_id_idx" ON "payload_locked_documents_rels" USING btree ("application_templates_id");
  ALTER TABLE "logo_sets" DROP COLUMN "dimensions_min_width";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "brands_goals" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "brands_taglines" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "brands_tonality_matrix" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "brands_personality" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "brands_voice_attributes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "brands_terminology_glossary" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "color_palettes_accessible_pairs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "typography_specs_fallback_fonts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "logo_sets_responsive_versions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "logo_sets_usage_dos" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "iconography_guidelines_sizing_scale" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "iconography_guidelines_examples" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "iconography_guidelines_dos" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "iconography_guidelines_donts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "iconography_guidelines" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "layout_systems_breakpoints" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "layout_systems_spacing_scale" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "layout_systems_examples" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "layout_systems" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imagery_guidelines_diversity_guidelines_principles" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imagery_guidelines_diversity_guidelines_avoid_list" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imagery_guidelines_illustration_style_examples" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imagery_guidelines_data_visualization_examples" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imagery_guidelines_patterns_textures_library" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imagery_guidelines_good_examples" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imagery_guidelines_bad_examples" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imagery_guidelines_image_search_keywords" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "imagery_guidelines" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_templates_template_files" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_templates_editable_elements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_templates_locked_elements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_templates_social_media_specs_platform" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "application_templates" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "brands_goals" CASCADE;
  DROP TABLE "brands_taglines" CASCADE;
  DROP TABLE "brands_tonality_matrix" CASCADE;
  DROP TABLE "brands_personality" CASCADE;
  DROP TABLE "brands_voice_attributes" CASCADE;
  DROP TABLE "brands_terminology_glossary" CASCADE;
  DROP TABLE "color_palettes_accessible_pairs" CASCADE;
  DROP TABLE "typography_specs_fallback_fonts" CASCADE;
  DROP TABLE "logo_sets_responsive_versions" CASCADE;
  DROP TABLE "logo_sets_usage_dos" CASCADE;
  DROP TABLE "iconography_guidelines_sizing_scale" CASCADE;
  DROP TABLE "iconography_guidelines_examples" CASCADE;
  DROP TABLE "iconography_guidelines_dos" CASCADE;
  DROP TABLE "iconography_guidelines_donts" CASCADE;
  DROP TABLE "iconography_guidelines" CASCADE;
  DROP TABLE "layout_systems_breakpoints" CASCADE;
  DROP TABLE "layout_systems_spacing_scale" CASCADE;
  DROP TABLE "layout_systems_examples" CASCADE;
  DROP TABLE "layout_systems" CASCADE;
  DROP TABLE "imagery_guidelines_diversity_guidelines_principles" CASCADE;
  DROP TABLE "imagery_guidelines_diversity_guidelines_avoid_list" CASCADE;
  DROP TABLE "imagery_guidelines_illustration_style_examples" CASCADE;
  DROP TABLE "imagery_guidelines_data_visualization_examples" CASCADE;
  DROP TABLE "imagery_guidelines_patterns_textures_library" CASCADE;
  DROP TABLE "imagery_guidelines_good_examples" CASCADE;
  DROP TABLE "imagery_guidelines_bad_examples" CASCADE;
  DROP TABLE "imagery_guidelines_image_search_keywords" CASCADE;
  DROP TABLE "imagery_guidelines" CASCADE;
  DROP TABLE "application_templates_template_files" CASCADE;
  DROP TABLE "application_templates_editable_elements" CASCADE;
  DROP TABLE "application_templates_locked_elements" CASCADE;
  DROP TABLE "application_templates_social_media_specs_platform" CASCADE;
  DROP TABLE "application_templates" CASCADE;
  ALTER TABLE "logo_sets" DROP CONSTRAINT "logo_sets_construction_construction_image_id_media_id_fk";
  
  ALTER TABLE "logo_sets" DROP CONSTRAINT "logo_sets_construction_clear_space_image_id_media_id_fk";
  
  ALTER TABLE "guidelines_sections" DROP CONSTRAINT "guidelines_sections_imagery_ref_id_imagery_guidelines_id_fk";
  
  ALTER TABLE "guidelines_sections" DROP CONSTRAINT "guidelines_sections_iconography_ref_id_iconography_guidelines_id_fk";
  
  ALTER TABLE "guidelines_sections" DROP CONSTRAINT "guidelines_sections_layout_ref_id_layout_systems_id_fk";
  
  ALTER TABLE "guidelines_sections" DROP CONSTRAINT "guidelines_sections_brand_ref_id_brands_id_fk";
  
  ALTER TABLE "guidelines_rels" DROP CONSTRAINT "guidelines_rels_application_templates_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_iconography_guidelines_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_layout_systems_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_imagery_guidelines_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_application_templates_fk";
  
  ALTER TABLE "guidelines_sections" ALTER COLUMN "section_type" SET DATA TYPE text;
  ALTER TABLE "guidelines_sections" ALTER COLUMN "section_type" SET DEFAULT 'text'::text;
  DROP TYPE "public"."enum_guidelines_sections_section_type";
  CREATE TYPE "public"."enum_guidelines_sections_section_type" AS ENUM('text', 'color-palette', 'typography', 'logo-gallery', 'downloads', 'do-dont');
  ALTER TABLE "guidelines_sections" ALTER COLUMN "section_type" SET DEFAULT 'text'::"public"."enum_guidelines_sections_section_type";
  ALTER TABLE "guidelines_sections" ALTER COLUMN "section_type" SET DATA TYPE "public"."enum_guidelines_sections_section_type" USING "section_type"::"public"."enum_guidelines_sections_section_type";
  DROP INDEX "logo_sets_construction_construction_construction_image_idx";
  DROP INDEX "logo_sets_construction_construction_clear_space_image_idx";
  DROP INDEX "guidelines_sections_imagery_ref_idx";
  DROP INDEX "guidelines_sections_iconography_ref_idx";
  DROP INDEX "guidelines_sections_layout_ref_idx";
  DROP INDEX "guidelines_sections_brand_ref_idx";
  DROP INDEX "guidelines_rels_application_templates_id_idx";
  DROP INDEX "payload_locked_documents_rels_iconography_guidelines_id_idx";
  DROP INDEX "payload_locked_documents_rels_layout_systems_id_idx";
  DROP INDEX "payload_locked_documents_rels_imagery_guidelines_id_idx";
  DROP INDEX "payload_locked_documents_rels_application_templates_id_idx";
  ALTER TABLE "logo_sets" ADD COLUMN "dimensions_min_width" varchar;
  ALTER TABLE "brands" DROP COLUMN "vision";
  ALTER TABLE "brands" DROP COLUMN "self_understanding";
  ALTER TABLE "brands" DROP COLUMN "target_audience";
  ALTER TABLE "brands" DROP COLUMN "brand_promise";
  ALTER TABLE "brands" DROP COLUMN "positioning_statement";
  ALTER TABLE "brands" DROP COLUMN "unique_value_proposition";
  ALTER TABLE "brands" DROP COLUMN "brand_story";
  ALTER TABLE "brands" DROP COLUMN "brand_essence";
  ALTER TABLE "brands" DROP COLUMN "language_guidelines";
  ALTER TABLE "brands" DROP COLUMN "internal_communication";
  ALTER TABLE "brands" DROP COLUMN "external_communication";
  ALTER TABLE "brands" DROP COLUMN "name_usage";
  ALTER TABLE "brands" DROP COLUMN "boilerplate_copy";
  ALTER TABLE "brands" DROP COLUMN "color_contrast_notes";
  ALTER TABLE "brands" DROP COLUMN "font_accessibility";
  ALTER TABLE "brands" DROP COLUMN "alt_text_guidelines";
  ALTER TABLE "brands" DROP COLUMN "inclusive_imagery_notes";
  ALTER TABLE "brands" DROP COLUMN "brand_contact_name";
  ALTER TABLE "brands" DROP COLUMN "brand_contact_email";
  ALTER TABLE "brands" DROP COLUMN "brand_contact_department";
  ALTER TABLE "brands" DROP COLUMN "usage_rights";
  ALTER TABLE "brands" DROP COLUMN "last_reviewed";
  ALTER TABLE "color_palettes_colors" DROP COLUMN "shade";
  ALTER TABLE "color_palettes_colors" DROP COLUMN "cmyk";
  ALTER TABLE "color_palettes_colors" DROP COLUMN "pantone";
  ALTER TABLE "color_palettes_colors" DROP COLUMN "color_ratio";
  ALTER TABLE "color_palettes" DROP COLUMN "color_ratio_guidelines";
  ALTER TABLE "color_palettes" DROP COLUMN "color_on_photography";
  ALTER TABLE "typography_specs" DROP COLUMN "pairing_rules";
  ALTER TABLE "typography_specs" DROP COLUMN "accessibility_notes";
  ALTER TABLE "logo_sets" DROP COLUMN "construction_construction_image_id";
  ALTER TABLE "logo_sets" DROP COLUMN "construction_clear_space_ratio";
  ALTER TABLE "logo_sets" DROP COLUMN "construction_clear_space_image_id";
  ALTER TABLE "logo_sets" DROP COLUMN "dimensions_minimum_size_width";
  ALTER TABLE "logo_sets" DROP COLUMN "dimensions_minimum_size_height";
  ALTER TABLE "logo_sets" DROP COLUMN "dimensions_minimum_size_unit";
  ALTER TABLE "logo_sets" DROP COLUMN "cobranding_guidelines";
  ALTER TABLE "guidelines_sections" DROP COLUMN "imagery_ref_id";
  ALTER TABLE "guidelines_sections" DROP COLUMN "iconography_ref_id";
  ALTER TABLE "guidelines_sections" DROP COLUMN "layout_ref_id";
  ALTER TABLE "guidelines_sections" DROP COLUMN "brand_ref_id";
  ALTER TABLE "guidelines_rels" DROP COLUMN "application_templates_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "iconography_guidelines_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "layout_systems_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "imagery_guidelines_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "application_templates_id";
  DROP TYPE "public"."enum_brands_taglines_context";
  DROP TYPE "public"."enum_brands_tonality_matrix_context";
  DROP TYPE "public"."enum_brands_tonality_matrix_address_form";
  DROP TYPE "public"."enum_brands_tonality_matrix_gendering_approach";
  DROP TYPE "public"."enum_color_palettes_colors_shade";
  DROP TYPE "public"."enum_color_palettes_accessible_pairs_wcag_level";
  DROP TYPE "public"."enum_logo_sets_responsive_versions_context";
  DROP TYPE "public"."enum_logo_sets_dimensions_minimum_size_unit";
  DROP TYPE "public"."enum_iconography_guidelines_examples_category";
  DROP TYPE "public"."enum_iconography_guidelines_style";
  DROP TYPE "public"."enum_layout_systems_examples_context";
  DROP TYPE "public"."enum_imagery_guidelines_data_visualization_examples_chart_type";
  DROP TYPE "public"."enum_application_templates_template_files_format";
  DROP TYPE "public"."enum_application_templates_social_media_specs_platform";
  DROP TYPE "public"."enum_application_templates_type";
  DROP TYPE "public"."enum_application_templates_specifications_dimensions_unit";
  DROP TYPE "public"."enum_application_templates_specifications_color_mode";`)
}
