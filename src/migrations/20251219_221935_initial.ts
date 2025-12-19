import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_users_role" AS ENUM('admin', 'creator', 'viewer');
  CREATE TYPE "public"."enum_media_visibility" AS ENUM('public', 'authenticated', 'admin');
  CREATE TYPE "public"."enum_brands_taglines_context" AS ENUM('primary', 'secondary', 'campaign');
  CREATE TYPE "public"."enum_brands_tonality_matrix_context" AS ENUM('behoerdlich', 'intern', 'public-outreach');
  CREATE TYPE "public"."enum_brands_tonality_matrix_address_form" AS ENUM('sie', 'du', 'hybrid');
  CREATE TYPE "public"."enum_brands_tonality_matrix_gendering_approach" AS ENUM('gender-star', 'gender-colon', 'neutral', 'avoid');
  CREATE TYPE "public"."enum_color_palettes_colors_shade" AS ENUM('100', '200', '300', '400', '500', '600', '700', '800', '900');
  CREATE TYPE "public"."enum_color_palettes_accessible_pairs_wcag_level" AS ENUM('AA', 'AA-large', 'AAA');
  CREATE TYPE "public"."enum_color_palettes_type" AS ENUM('primary', 'secondary', 'accent', 'neutral', 'semantic');
  CREATE TYPE "public"."enum_typography_specs_weights_weight" AS ENUM('100', '200', '300', '400', '500', '600', '700', '800', '900');
  CREATE TYPE "public"."enum_typography_specs_category" AS ENUM('heading', 'body', 'display', 'ui', 'caption');
  CREATE TYPE "public"."enum_typography_specs_styles_text_transform" AS ENUM('none', 'uppercase', 'lowercase', 'capitalize');
  CREATE TYPE "public"."enum_logo_sets_responsive_versions_context" AS ENUM('web-desktop', 'web-mobile', 'app-icon', 'social', 'print-small', 'print-large', 'signage');
  CREATE TYPE "public"."enum_logo_sets_variant" AS ENUM('primary', 'secondary', 'icon', 'wordmark', 'horizontal', 'vertical', 'monochrome', 'reversed');
  CREATE TYPE "public"."enum_logo_sets_format" AS ENUM('full-color', 'black', 'white', 'single-color');
  CREATE TYPE "public"."enum_logo_sets_dimensions_minimum_size_unit" AS ENUM('px', 'mm', 'in');
  CREATE TYPE "public"."enum_iconography_guidelines_examples_category" AS ENUM('navigation', 'action', 'communication', 'status', 'social', 'other');
  CREATE TYPE "public"."enum_iconography_guidelines_style" AS ENUM('outline', 'filled', 'duotone', 'mixed');
  CREATE TYPE "public"."enum_layout_systems_examples_context" AS ENUM('website', 'mobile', 'print-a4', 'print-a5', 'presentation', 'social', 'email');
  CREATE TYPE "public"."enum_imagery_guidelines_data_visualization_examples_chart_type" AS ENUM('bar', 'line', 'pie', 'donut', 'area', 'scatter', 'table', 'infographic');
  CREATE TYPE "public"."enum_downloadable_assets_output_type" AS ENUM('print-professional', 'print-office', 'digital-screen', 'web', 'video');
  CREATE TYPE "public"."font_src" AS ENUM('embedded', 'google', 'adobe', 'system', 'custom');
  CREATE TYPE "public"."enum_dl_files_format" AS ENUM('indesign', 'illustrator', 'photoshop', 'pdf', 'word', 'powerpoint', 'excel', 'google-docs', 'google-slides', 'figma', 'canva', 'sketch', 'html', 'png', 'svg', 'zip');
  CREATE TYPE "public"."linked_ast" AS ENUM('embedded', 'linked-included', 'linked-separate');
  CREATE TYPE "public"."enum_downloadable_assets_social_media_specs_platform" AS ENUM('instagram-post', 'instagram-story', 'instagram-reel', 'facebook-post', 'facebook-cover', 'linkedin-post', 'linkedin-banner', 'twitter-post', 'twitter-header', 'youtube-thumbnail', 'tiktok');
  CREATE TYPE "public"."enum_downloadable_assets_license_territories" AS ENUM('global', 'dach', 'eu', 'na', 'apac', 'latam');
  CREATE TYPE "public"."enum_downloadable_assets_type" AS ENUM('business-card', 'letterhead', 'envelope', 'email-signature', 'presentation', 'social-media', 'document', 'poster', 'flyer', 'banner', 'name-badge', 'other');
  CREATE TYPE "public"."enum_downloadable_assets_specifications_dimensions_unit" AS ENUM('mm', 'cm', 'px', 'in');
  CREATE TYPE "public"."enum_downloadable_assets_specifications_color_mode" AS ENUM('cmyk', 'rgb', 'both');
  CREATE TYPE "public"."enum_downloadable_assets_license_usage_scope" AS ENUM('internal-only', 'partners', 'public', 'restricted');
  CREATE TYPE "public"."enum_templates_editable_elements_element_type" AS ENUM('text', 'image', 'shape', 'group');
  CREATE TYPE "public"."enum_templates_category" AS ENUM('social-media', 'print', 'presentation', 'email', 'web-banner', 'document', 'signage', 'other');
  CREATE TYPE "public"."enum_templates_format_preset" AS ENUM('instagram-post', 'instagram-story', 'facebook-post', 'linkedin-post', 'linkedin-banner', 'twitter-post', 'youtube-thumbnail', 'a4-portrait', 'a4-landscape', 'us-letter', 'business-card', 'custom');
  CREATE TYPE "public"."enum_templates_status" AS ENUM('draft', 'published', 'archived');
  CREATE TYPE "public"."enum_guidelines_sections_do_dont_items_type" AS ENUM('do', 'dont');
  CREATE TYPE "public"."enum_guidelines_sections_section_type" AS ENUM('text', 'color-palette', 'typography', 'logo-gallery', 'downloads', 'do-dont', 'personality-traits', 'tonality-matrix', 'imagery-reference', 'iconography-reference', 'layout-reference', 'template-gallery', 'accessibility-info');
  CREATE TYPE "public"."enum_guidelines_category" AS ENUM('overview', 'logo', 'colors', 'typography', 'imagery', 'voice-tone', 'templates', 'resources', 'contact');
  CREATE TYPE "public"."enum_guidelines_visibility" AS ENUM('public', 'authenticated', 'internal');
  CREATE TYPE "public"."enum_user_creations_exports_format" AS ENUM('png', 'jpg', 'pdf', 'svg');
  CREATE TYPE "public"."enum_user_creations_status" AS ENUM('draft', 'final', 'exported');
  CREATE TABLE "users_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "users" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"role" "enum_users_role" DEFAULT 'viewer' NOT NULL,
  	"avatar_id" integer,
  	"better_auth_id" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "media_tags" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"tag" varchar
  );
  
  CREATE TABLE "media" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"alt" varchar NOT NULL,
  	"folder" varchar,
  	"visibility" "enum_media_visibility" DEFAULT 'authenticated',
  	"description" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric,
  	"sizes_thumbnail_url" varchar,
  	"sizes_thumbnail_width" numeric,
  	"sizes_thumbnail_height" numeric,
  	"sizes_thumbnail_mime_type" varchar,
  	"sizes_thumbnail_filesize" numeric,
  	"sizes_thumbnail_filename" varchar,
  	"sizes_card_url" varchar,
  	"sizes_card_width" numeric,
  	"sizes_card_height" numeric,
  	"sizes_card_mime_type" varchar,
  	"sizes_card_filesize" numeric,
  	"sizes_card_filename" varchar,
  	"sizes_hero_url" varchar,
  	"sizes_hero_width" numeric,
  	"sizes_hero_height" numeric,
  	"sizes_hero_mime_type" varchar,
  	"sizes_hero_filesize" numeric,
  	"sizes_hero_filename" varchar
  );
  
  CREATE TABLE "brands_values" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"icon" varchar
  );
  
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
  
  CREATE TABLE "brands" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar,
  	"tagline" varchar,
  	"description" varchar,
  	"logo_primary_id" integer,
  	"logo_secondary_id" integer,
  	"logo_icon_id" integer,
  	"logo_logomark_id" integer,
  	"mission" jsonb,
  	"vision" jsonb,
  	"self_understanding" jsonb,
  	"target_audience" jsonb,
  	"brand_promise" jsonb,
  	"positioning_statement" jsonb,
  	"unique_value_proposition" jsonb,
  	"brand_story" jsonb,
  	"brand_essence" varchar,
  	"language_guidelines" jsonb,
  	"internal_communication" jsonb,
  	"external_communication" jsonb,
  	"name_usage" jsonb,
  	"boilerplate_copy" jsonb,
  	"color_contrast_notes" jsonb,
  	"font_accessibility" jsonb,
  	"alt_text_guidelines" jsonb,
  	"inclusive_imagery_notes" jsonb,
  	"brand_contact_name" varchar,
  	"brand_contact_email" varchar,
  	"brand_contact_department" varchar,
  	"usage_rights" jsonb,
  	"last_reviewed" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "color_palettes_colors" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"shade" "enum_color_palettes_colors_shade",
  	"hex" varchar NOT NULL,
  	"rgb" varchar,
  	"cmyk" varchar,
  	"pantone" varchar,
  	"color_ratio" numeric,
  	"usage" varchar,
  	"contrast_color" varchar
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
  
  CREATE TABLE "color_palettes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"type" "enum_color_palettes_type" NOT NULL,
  	"description" varchar,
  	"color_ratio_guidelines" jsonb,
  	"color_on_photography" jsonb,
  	"brand_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "typography_specs_fallback_fonts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"font_name" varchar NOT NULL
  );
  
  CREATE TABLE "typography_specs_weights" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"weight" "enum_typography_specs_weights_weight" NOT NULL,
  	"font_file_id" integer
  );
  
  CREATE TABLE "typography_specs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"category" "enum_typography_specs_category" NOT NULL,
  	"font_family" varchar NOT NULL,
  	"font_file_id" integer,
  	"google_font_url" varchar,
  	"styles_font_size" varchar,
  	"styles_line_height" varchar,
  	"styles_letter_spacing" varchar,
  	"styles_text_transform" "enum_typography_specs_styles_text_transform",
  	"pairing_rules" jsonb,
  	"accessibility_notes" jsonb,
  	"usage" jsonb,
  	"brand_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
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
  
  CREATE TABLE "logo_sets_usage_donts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"rule" varchar NOT NULL,
  	"example_id" integer
  );
  
  CREATE TABLE "logo_sets_usage_background_colors" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"color" varchar NOT NULL,
  	"name" varchar
  );
  
  CREATE TABLE "logo_sets" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"variant" "enum_logo_sets_variant" NOT NULL,
  	"format" "enum_logo_sets_format" NOT NULL,
  	"files_svg_id" integer,
  	"files_png_id" integer,
  	"files_jpg_id" integer,
  	"files_eps_id" integer,
  	"files_pdf_id" integer,
  	"construction_construction_image_id" integer,
  	"construction_clear_space_ratio" numeric,
  	"construction_clear_space_image_id" integer,
  	"dimensions_minimum_size_width" numeric,
  	"dimensions_minimum_size_height" numeric,
  	"dimensions_minimum_size_unit" "enum_logo_sets_dimensions_minimum_size_unit" DEFAULT 'px',
  	"dimensions_clear_space" varchar,
  	"dimensions_aspect_ratio" varchar,
  	"usage_description" jsonb,
  	"cobranding_guidelines" jsonb,
  	"brand_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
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
  
  CREATE TABLE "downloadable_assets_output_type" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_downloadable_assets_output_type",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "dl_fonts" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"font_name" varchar NOT NULL,
  	"font_source" "font_src",
  	"download_url" varchar
  );
  
  CREATE TABLE "dl_files" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"file_id" integer NOT NULL,
  	"format" "enum_dl_files_format" NOT NULL,
  	"description" varchar,
  	"file_metadata_software_version" varchar,
  	"file_metadata_linked_assets" "linked_ast"
  );
  
  CREATE TABLE "downloadable_assets_social_media_specs_platform" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_downloadable_assets_social_media_specs_platform",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "downloadable_assets_license_territories" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_downloadable_assets_license_territories",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "downloadable_assets" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"type" "enum_downloadable_assets_type" NOT NULL,
  	"description" jsonb,
  	"preview_image_id" integer,
  	"brand_id" integer,
  	"specifications_dimensions_width" numeric,
  	"specifications_dimensions_height" numeric,
  	"specifications_dimensions_unit" "enum_downloadable_assets_specifications_dimensions_unit" DEFAULT 'mm',
  	"specifications_bleed" varchar,
  	"specifications_safe_zone" varchar,
  	"specifications_color_mode" "enum_downloadable_assets_specifications_color_mode",
  	"specifications_resolution" varchar,
  	"social_media_specs_aspect_ratio" varchar,
  	"usage_guidelines" jsonb,
  	"versioning_version" varchar,
  	"versioning_last_updated" timestamp(3) with time zone,
  	"versioning_changelog" varchar,
  	"license_usage_scope" "enum_downloadable_assets_license_usage_scope" DEFAULT 'internal-only',
  	"license_approval_required" boolean DEFAULT false,
  	"license_approver_id" integer,
  	"license_expiration_date" timestamp(3) with time zone,
  	"license_restrictions" varchar,
  	"license_legal_notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "downloadable_assets_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"downloadable_assets_id" integer
  );
  
  CREATE TABLE "templates_tags" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"tag" varchar NOT NULL
  );
  
  CREATE TABLE "templates_editable_elements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"element_id" varchar NOT NULL,
  	"element_type" "enum_templates_editable_elements_element_type" NOT NULL,
  	"label" varchar,
  	"permissions_can_edit_content" boolean DEFAULT true,
  	"permissions_can_move" boolean DEFAULT false,
  	"permissions_can_resize" boolean DEFAULT false,
  	"permissions_can_rotate" boolean DEFAULT false,
  	"permissions_can_change_color" boolean DEFAULT false,
  	"permissions_can_change_font" boolean DEFAULT false,
  	"constraints_max_characters" numeric,
  	"constraints_min_font_size" numeric,
  	"constraints_max_font_size" numeric,
  	"constraints_aspect_ratio_locked" boolean DEFAULT true
  );
  
  CREATE TABLE "templates_locked_elements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"element_id" varchar NOT NULL,
  	"reason" varchar
  );
  
  CREATE TABLE "templates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"thumbnail_id" integer,
  	"category" "enum_templates_category" NOT NULL,
  	"subcategory" varchar,
  	"format_width" numeric NOT NULL,
  	"format_height" numeric NOT NULL,
  	"format_preset" "enum_templates_format_preset",
  	"format_dpi" numeric DEFAULT 72,
  	"canvas_data" jsonb NOT NULL,
  	"status" "enum_templates_status" DEFAULT 'draft' NOT NULL,
  	"brand_id" integer,
  	"created_by_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "templates_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"color_palettes_id" integer,
  	"typography_specs_id" integer
  );
  
  CREATE TABLE "guidelines_sections_downloads" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"file_id" integer,
  	"description" varchar
  );
  
  CREATE TABLE "guidelines_sections_do_dont_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"type" "enum_guidelines_sections_do_dont_items_type",
  	"description" varchar,
  	"image_id" integer
  );
  
  CREATE TABLE "guidelines_sections" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"section_title" varchar NOT NULL,
  	"section_id" varchar,
  	"section_content" jsonb,
  	"section_type" "enum_guidelines_sections_section_type" DEFAULT 'text',
  	"imagery_ref_id" integer,
  	"iconography_ref_id" integer,
  	"layout_ref_id" integer,
  	"brand_ref_id" integer
  );
  
  CREATE TABLE "guidelines" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"category" "enum_guidelines_category" NOT NULL,
  	"visibility" "enum_guidelines_visibility" DEFAULT 'authenticated' NOT NULL,
  	"excerpt" varchar,
  	"featured_image_id" integer,
  	"content" jsonb NOT NULL,
  	"order" numeric DEFAULT 0,
  	"show_in_nav" boolean DEFAULT true,
  	"brand_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "guidelines_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"color_palettes_id" integer,
  	"typography_specs_id" integer,
  	"logo_sets_id" integer,
  	"downloadable_assets_id" integer,
  	"guidelines_id" integer
  );
  
  CREATE TABLE "user_creations_exports" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"format" "enum_user_creations_exports_format",
  	"file_id" integer,
  	"exported_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "user_creations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"template_id" integer NOT NULL,
  	"canvas_data" jsonb NOT NULL,
  	"thumbnail_id" integer,
  	"status" "enum_user_creations_status" DEFAULT 'draft',
  	"created_by_id" integer NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_kv" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"data" jsonb NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"global_slug" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_locked_documents_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer,
  	"media_id" integer,
  	"brands_id" integer,
  	"color_palettes_id" integer,
  	"typography_specs_id" integer,
  	"logo_sets_id" integer,
  	"iconography_guidelines_id" integer,
  	"layout_systems_id" integer,
  	"imagery_guidelines_id" integer,
  	"downloadable_assets_id" integer,
  	"templates_id" integer,
  	"guidelines_id" integer,
  	"user_creations_id" integer
  );
  
  CREATE TABLE "payload_preferences" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar,
  	"value" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payload_preferences_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"users_id" integer
  );
  
  CREATE TABLE "payload_migrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"batch" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "users_sessions" ADD CONSTRAINT "users_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "users" ADD CONSTRAINT "users_avatar_id_media_id_fk" FOREIGN KEY ("avatar_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "media_tags" ADD CONSTRAINT "media_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_values" ADD CONSTRAINT "brands_values_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_goals" ADD CONSTRAINT "brands_goals_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_taglines" ADD CONSTRAINT "brands_taglines_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_tonality_matrix" ADD CONSTRAINT "brands_tonality_matrix_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_personality" ADD CONSTRAINT "brands_personality_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_voice_attributes" ADD CONSTRAINT "brands_voice_attributes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands_terminology_glossary" ADD CONSTRAINT "brands_terminology_glossary_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "brands" ADD CONSTRAINT "brands_logo_primary_id_media_id_fk" FOREIGN KEY ("logo_primary_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "brands" ADD CONSTRAINT "brands_logo_secondary_id_media_id_fk" FOREIGN KEY ("logo_secondary_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "brands" ADD CONSTRAINT "brands_logo_icon_id_media_id_fk" FOREIGN KEY ("logo_icon_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "brands" ADD CONSTRAINT "brands_logo_logomark_id_media_id_fk" FOREIGN KEY ("logo_logomark_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "color_palettes_colors" ADD CONSTRAINT "color_palettes_colors_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."color_palettes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "color_palettes_accessible_pairs" ADD CONSTRAINT "color_palettes_accessible_pairs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."color_palettes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "color_palettes" ADD CONSTRAINT "color_palettes_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "typography_specs_fallback_fonts" ADD CONSTRAINT "typography_specs_fallback_fonts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."typography_specs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "typography_specs_weights" ADD CONSTRAINT "typography_specs_weights_font_file_id_media_id_fk" FOREIGN KEY ("font_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "typography_specs_weights" ADD CONSTRAINT "typography_specs_weights_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."typography_specs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "typography_specs" ADD CONSTRAINT "typography_specs_font_file_id_media_id_fk" FOREIGN KEY ("font_file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "typography_specs" ADD CONSTRAINT "typography_specs_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_responsive_versions" ADD CONSTRAINT "logo_sets_responsive_versions_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_responsive_versions" ADD CONSTRAINT "logo_sets_responsive_versions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."logo_sets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "logo_sets_usage_dos" ADD CONSTRAINT "logo_sets_usage_dos_example_id_media_id_fk" FOREIGN KEY ("example_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_usage_dos" ADD CONSTRAINT "logo_sets_usage_dos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."logo_sets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "logo_sets_usage_donts" ADD CONSTRAINT "logo_sets_usage_donts_example_id_media_id_fk" FOREIGN KEY ("example_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets_usage_donts" ADD CONSTRAINT "logo_sets_usage_donts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."logo_sets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "logo_sets_usage_background_colors" ADD CONSTRAINT "logo_sets_usage_background_colors_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."logo_sets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_files_svg_id_media_id_fk" FOREIGN KEY ("files_svg_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_files_png_id_media_id_fk" FOREIGN KEY ("files_png_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_files_jpg_id_media_id_fk" FOREIGN KEY ("files_jpg_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_files_eps_id_media_id_fk" FOREIGN KEY ("files_eps_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_files_pdf_id_media_id_fk" FOREIGN KEY ("files_pdf_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_construction_construction_image_id_media_id_fk" FOREIGN KEY ("construction_construction_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_construction_clear_space_image_id_media_id_fk" FOREIGN KEY ("construction_clear_space_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "logo_sets" ADD CONSTRAINT "logo_sets_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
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
  ALTER TABLE "downloadable_assets_output_type" ADD CONSTRAINT "downloadable_assets_output_type_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."downloadable_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dl_fonts" ADD CONSTRAINT "dl_fonts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."dl_files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "dl_files" ADD CONSTRAINT "dl_files_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "dl_files" ADD CONSTRAINT "dl_files_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."downloadable_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "downloadable_assets_social_media_specs_platform" ADD CONSTRAINT "downloadable_assets_social_media_specs_platform_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."downloadable_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "downloadable_assets_license_territories" ADD CONSTRAINT "downloadable_assets_license_territories_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."downloadable_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "downloadable_assets" ADD CONSTRAINT "downloadable_assets_preview_image_id_media_id_fk" FOREIGN KEY ("preview_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "downloadable_assets" ADD CONSTRAINT "downloadable_assets_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "downloadable_assets" ADD CONSTRAINT "downloadable_assets_license_approver_id_users_id_fk" FOREIGN KEY ("license_approver_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "downloadable_assets_rels" ADD CONSTRAINT "downloadable_assets_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."downloadable_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "downloadable_assets_rels" ADD CONSTRAINT "downloadable_assets_rels_downloadable_assets_fk" FOREIGN KEY ("downloadable_assets_id") REFERENCES "public"."downloadable_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "templates_tags" ADD CONSTRAINT "templates_tags_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "templates_editable_elements" ADD CONSTRAINT "templates_editable_elements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "templates_locked_elements" ADD CONSTRAINT "templates_locked_elements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "templates" ADD CONSTRAINT "templates_thumbnail_id_media_id_fk" FOREIGN KEY ("thumbnail_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "templates" ADD CONSTRAINT "templates_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "templates" ADD CONSTRAINT "templates_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "templates_rels" ADD CONSTRAINT "templates_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "templates_rels" ADD CONSTRAINT "templates_rels_color_palettes_fk" FOREIGN KEY ("color_palettes_id") REFERENCES "public"."color_palettes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "templates_rels" ADD CONSTRAINT "templates_rels_typography_specs_fk" FOREIGN KEY ("typography_specs_id") REFERENCES "public"."typography_specs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "guidelines_sections_downloads" ADD CONSTRAINT "guidelines_sections_downloads_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections_downloads" ADD CONSTRAINT "guidelines_sections_downloads_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."guidelines_sections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "guidelines_sections_do_dont_items" ADD CONSTRAINT "guidelines_sections_do_dont_items_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections_do_dont_items" ADD CONSTRAINT "guidelines_sections_do_dont_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."guidelines_sections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "guidelines_sections" ADD CONSTRAINT "guidelines_sections_imagery_ref_id_imagery_guidelines_id_fk" FOREIGN KEY ("imagery_ref_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections" ADD CONSTRAINT "guidelines_sections_iconography_ref_id_iconography_guidelines_id_fk" FOREIGN KEY ("iconography_ref_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections" ADD CONSTRAINT "guidelines_sections_layout_ref_id_layout_systems_id_fk" FOREIGN KEY ("layout_ref_id") REFERENCES "public"."layout_systems"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections" ADD CONSTRAINT "guidelines_sections_brand_ref_id_brands_id_fk" FOREIGN KEY ("brand_ref_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_sections" ADD CONSTRAINT "guidelines_sections_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "guidelines" ADD CONSTRAINT "guidelines_featured_image_id_media_id_fk" FOREIGN KEY ("featured_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines" ADD CONSTRAINT "guidelines_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "guidelines_rels" ADD CONSTRAINT "guidelines_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "guidelines_rels" ADD CONSTRAINT "guidelines_rels_color_palettes_fk" FOREIGN KEY ("color_palettes_id") REFERENCES "public"."color_palettes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "guidelines_rels" ADD CONSTRAINT "guidelines_rels_typography_specs_fk" FOREIGN KEY ("typography_specs_id") REFERENCES "public"."typography_specs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "guidelines_rels" ADD CONSTRAINT "guidelines_rels_logo_sets_fk" FOREIGN KEY ("logo_sets_id") REFERENCES "public"."logo_sets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "guidelines_rels" ADD CONSTRAINT "guidelines_rels_downloadable_assets_fk" FOREIGN KEY ("downloadable_assets_id") REFERENCES "public"."downloadable_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "guidelines_rels" ADD CONSTRAINT "guidelines_rels_guidelines_fk" FOREIGN KEY ("guidelines_id") REFERENCES "public"."guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "user_creations_exports" ADD CONSTRAINT "user_creations_exports_file_id_media_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_creations_exports" ADD CONSTRAINT "user_creations_exports_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."user_creations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "user_creations" ADD CONSTRAINT "user_creations_template_id_templates_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."templates"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_creations" ADD CONSTRAINT "user_creations_thumbnail_id_media_id_fk" FOREIGN KEY ("thumbnail_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "user_creations" ADD CONSTRAINT "user_creations_created_by_id_users_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_locked_documents"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_brands_fk" FOREIGN KEY ("brands_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_color_palettes_fk" FOREIGN KEY ("color_palettes_id") REFERENCES "public"."color_palettes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_typography_specs_fk" FOREIGN KEY ("typography_specs_id") REFERENCES "public"."typography_specs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_logo_sets_fk" FOREIGN KEY ("logo_sets_id") REFERENCES "public"."logo_sets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_iconography_guidelines_fk" FOREIGN KEY ("iconography_guidelines_id") REFERENCES "public"."iconography_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_layout_systems_fk" FOREIGN KEY ("layout_systems_id") REFERENCES "public"."layout_systems"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_imagery_guidelines_fk" FOREIGN KEY ("imagery_guidelines_id") REFERENCES "public"."imagery_guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_downloadable_assets_fk" FOREIGN KEY ("downloadable_assets_id") REFERENCES "public"."downloadable_assets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_templates_fk" FOREIGN KEY ("templates_id") REFERENCES "public"."templates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_guidelines_fk" FOREIGN KEY ("guidelines_id") REFERENCES "public"."guidelines"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_user_creations_fk" FOREIGN KEY ("user_creations_id") REFERENCES "public"."user_creations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."payload_preferences"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "users_sessions_order_idx" ON "users_sessions" USING btree ("_order");
  CREATE INDEX "users_sessions_parent_id_idx" ON "users_sessions" USING btree ("_parent_id");
  CREATE INDEX "users_avatar_idx" ON "users" USING btree ("avatar_id");
  CREATE INDEX "users_better_auth_id_idx" ON "users" USING btree ("better_auth_id");
  CREATE INDEX "users_updated_at_idx" ON "users" USING btree ("updated_at");
  CREATE INDEX "users_created_at_idx" ON "users" USING btree ("created_at");
  CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");
  CREATE INDEX "media_tags_order_idx" ON "media_tags" USING btree ("_order");
  CREATE INDEX "media_tags_parent_id_idx" ON "media_tags" USING btree ("_parent_id");
  CREATE INDEX "media_updated_at_idx" ON "media" USING btree ("updated_at");
  CREATE INDEX "media_created_at_idx" ON "media" USING btree ("created_at");
  CREATE UNIQUE INDEX "media_filename_idx" ON "media" USING btree ("filename");
  CREATE INDEX "media_sizes_thumbnail_sizes_thumbnail_filename_idx" ON "media" USING btree ("sizes_thumbnail_filename");
  CREATE INDEX "media_sizes_card_sizes_card_filename_idx" ON "media" USING btree ("sizes_card_filename");
  CREATE INDEX "media_sizes_hero_sizes_hero_filename_idx" ON "media" USING btree ("sizes_hero_filename");
  CREATE INDEX "brands_values_order_idx" ON "brands_values" USING btree ("_order");
  CREATE INDEX "brands_values_parent_id_idx" ON "brands_values" USING btree ("_parent_id");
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
  CREATE UNIQUE INDEX "brands_slug_idx" ON "brands" USING btree ("slug");
  CREATE INDEX "brands_logo_logo_primary_idx" ON "brands" USING btree ("logo_primary_id");
  CREATE INDEX "brands_logo_logo_secondary_idx" ON "brands" USING btree ("logo_secondary_id");
  CREATE INDEX "brands_logo_logo_icon_idx" ON "brands" USING btree ("logo_icon_id");
  CREATE INDEX "brands_logo_logo_logomark_idx" ON "brands" USING btree ("logo_logomark_id");
  CREATE INDEX "brands_updated_at_idx" ON "brands" USING btree ("updated_at");
  CREATE INDEX "brands_created_at_idx" ON "brands" USING btree ("created_at");
  CREATE INDEX "color_palettes_colors_order_idx" ON "color_palettes_colors" USING btree ("_order");
  CREATE INDEX "color_palettes_colors_parent_id_idx" ON "color_palettes_colors" USING btree ("_parent_id");
  CREATE INDEX "color_palettes_accessible_pairs_order_idx" ON "color_palettes_accessible_pairs" USING btree ("_order");
  CREATE INDEX "color_palettes_accessible_pairs_parent_id_idx" ON "color_palettes_accessible_pairs" USING btree ("_parent_id");
  CREATE INDEX "color_palettes_brand_idx" ON "color_palettes" USING btree ("brand_id");
  CREATE INDEX "color_palettes_updated_at_idx" ON "color_palettes" USING btree ("updated_at");
  CREATE INDEX "color_palettes_created_at_idx" ON "color_palettes" USING btree ("created_at");
  CREATE INDEX "typography_specs_fallback_fonts_order_idx" ON "typography_specs_fallback_fonts" USING btree ("_order");
  CREATE INDEX "typography_specs_fallback_fonts_parent_id_idx" ON "typography_specs_fallback_fonts" USING btree ("_parent_id");
  CREATE INDEX "typography_specs_weights_order_idx" ON "typography_specs_weights" USING btree ("_order");
  CREATE INDEX "typography_specs_weights_parent_id_idx" ON "typography_specs_weights" USING btree ("_parent_id");
  CREATE INDEX "typography_specs_weights_font_file_idx" ON "typography_specs_weights" USING btree ("font_file_id");
  CREATE INDEX "typography_specs_font_file_idx" ON "typography_specs" USING btree ("font_file_id");
  CREATE INDEX "typography_specs_brand_idx" ON "typography_specs" USING btree ("brand_id");
  CREATE INDEX "typography_specs_updated_at_idx" ON "typography_specs" USING btree ("updated_at");
  CREATE INDEX "typography_specs_created_at_idx" ON "typography_specs" USING btree ("created_at");
  CREATE INDEX "logo_sets_responsive_versions_order_idx" ON "logo_sets_responsive_versions" USING btree ("_order");
  CREATE INDEX "logo_sets_responsive_versions_parent_id_idx" ON "logo_sets_responsive_versions" USING btree ("_parent_id");
  CREATE INDEX "logo_sets_responsive_versions_file_idx" ON "logo_sets_responsive_versions" USING btree ("file_id");
  CREATE INDEX "logo_sets_usage_dos_order_idx" ON "logo_sets_usage_dos" USING btree ("_order");
  CREATE INDEX "logo_sets_usage_dos_parent_id_idx" ON "logo_sets_usage_dos" USING btree ("_parent_id");
  CREATE INDEX "logo_sets_usage_dos_example_idx" ON "logo_sets_usage_dos" USING btree ("example_id");
  CREATE INDEX "logo_sets_usage_donts_order_idx" ON "logo_sets_usage_donts" USING btree ("_order");
  CREATE INDEX "logo_sets_usage_donts_parent_id_idx" ON "logo_sets_usage_donts" USING btree ("_parent_id");
  CREATE INDEX "logo_sets_usage_donts_example_idx" ON "logo_sets_usage_donts" USING btree ("example_id");
  CREATE INDEX "logo_sets_usage_background_colors_order_idx" ON "logo_sets_usage_background_colors" USING btree ("_order");
  CREATE INDEX "logo_sets_usage_background_colors_parent_id_idx" ON "logo_sets_usage_background_colors" USING btree ("_parent_id");
  CREATE INDEX "logo_sets_files_files_svg_idx" ON "logo_sets" USING btree ("files_svg_id");
  CREATE INDEX "logo_sets_files_files_png_idx" ON "logo_sets" USING btree ("files_png_id");
  CREATE INDEX "logo_sets_files_files_jpg_idx" ON "logo_sets" USING btree ("files_jpg_id");
  CREATE INDEX "logo_sets_files_files_eps_idx" ON "logo_sets" USING btree ("files_eps_id");
  CREATE INDEX "logo_sets_files_files_pdf_idx" ON "logo_sets" USING btree ("files_pdf_id");
  CREATE INDEX "logo_sets_construction_construction_construction_image_idx" ON "logo_sets" USING btree ("construction_construction_image_id");
  CREATE INDEX "logo_sets_construction_construction_clear_space_image_idx" ON "logo_sets" USING btree ("construction_clear_space_image_id");
  CREATE INDEX "logo_sets_brand_idx" ON "logo_sets" USING btree ("brand_id");
  CREATE INDEX "logo_sets_updated_at_idx" ON "logo_sets" USING btree ("updated_at");
  CREATE INDEX "logo_sets_created_at_idx" ON "logo_sets" USING btree ("created_at");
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
  CREATE INDEX "downloadable_assets_output_type_order_idx" ON "downloadable_assets_output_type" USING btree ("order");
  CREATE INDEX "downloadable_assets_output_type_parent_idx" ON "downloadable_assets_output_type" USING btree ("parent_id");
  CREATE INDEX "dl_fonts_order_idx" ON "dl_fonts" USING btree ("_order");
  CREATE INDEX "dl_fonts_parent_id_idx" ON "dl_fonts" USING btree ("_parent_id");
  CREATE INDEX "dl_files_order_idx" ON "dl_files" USING btree ("_order");
  CREATE INDEX "dl_files_parent_id_idx" ON "dl_files" USING btree ("_parent_id");
  CREATE INDEX "dl_files_file_idx" ON "dl_files" USING btree ("file_id");
  CREATE INDEX "downloadable_assets_social_media_specs_platform_order_idx" ON "downloadable_assets_social_media_specs_platform" USING btree ("order");
  CREATE INDEX "downloadable_assets_social_media_specs_platform_parent_idx" ON "downloadable_assets_social_media_specs_platform" USING btree ("parent_id");
  CREATE INDEX "downloadable_assets_license_territories_order_idx" ON "downloadable_assets_license_territories" USING btree ("order");
  CREATE INDEX "downloadable_assets_license_territories_parent_idx" ON "downloadable_assets_license_territories" USING btree ("parent_id");
  CREATE INDEX "downloadable_assets_preview_image_idx" ON "downloadable_assets" USING btree ("preview_image_id");
  CREATE INDEX "downloadable_assets_brand_idx" ON "downloadable_assets" USING btree ("brand_id");
  CREATE INDEX "downloadable_assets_license_license_approver_idx" ON "downloadable_assets" USING btree ("license_approver_id");
  CREATE INDEX "downloadable_assets_updated_at_idx" ON "downloadable_assets" USING btree ("updated_at");
  CREATE INDEX "downloadable_assets_created_at_idx" ON "downloadable_assets" USING btree ("created_at");
  CREATE INDEX "downloadable_assets_rels_order_idx" ON "downloadable_assets_rels" USING btree ("order");
  CREATE INDEX "downloadable_assets_rels_parent_idx" ON "downloadable_assets_rels" USING btree ("parent_id");
  CREATE INDEX "downloadable_assets_rels_path_idx" ON "downloadable_assets_rels" USING btree ("path");
  CREATE INDEX "downloadable_assets_rels_downloadable_assets_id_idx" ON "downloadable_assets_rels" USING btree ("downloadable_assets_id");
  CREATE INDEX "templates_tags_order_idx" ON "templates_tags" USING btree ("_order");
  CREATE INDEX "templates_tags_parent_id_idx" ON "templates_tags" USING btree ("_parent_id");
  CREATE INDEX "templates_editable_elements_order_idx" ON "templates_editable_elements" USING btree ("_order");
  CREATE INDEX "templates_editable_elements_parent_id_idx" ON "templates_editable_elements" USING btree ("_parent_id");
  CREATE INDEX "templates_locked_elements_order_idx" ON "templates_locked_elements" USING btree ("_order");
  CREATE INDEX "templates_locked_elements_parent_id_idx" ON "templates_locked_elements" USING btree ("_parent_id");
  CREATE INDEX "templates_thumbnail_idx" ON "templates" USING btree ("thumbnail_id");
  CREATE INDEX "templates_brand_idx" ON "templates" USING btree ("brand_id");
  CREATE INDEX "templates_created_by_idx" ON "templates" USING btree ("created_by_id");
  CREATE INDEX "templates_updated_at_idx" ON "templates" USING btree ("updated_at");
  CREATE INDEX "templates_created_at_idx" ON "templates" USING btree ("created_at");
  CREATE INDEX "templates_rels_order_idx" ON "templates_rels" USING btree ("order");
  CREATE INDEX "templates_rels_parent_idx" ON "templates_rels" USING btree ("parent_id");
  CREATE INDEX "templates_rels_path_idx" ON "templates_rels" USING btree ("path");
  CREATE INDEX "templates_rels_color_palettes_id_idx" ON "templates_rels" USING btree ("color_palettes_id");
  CREATE INDEX "templates_rels_typography_specs_id_idx" ON "templates_rels" USING btree ("typography_specs_id");
  CREATE INDEX "guidelines_sections_downloads_order_idx" ON "guidelines_sections_downloads" USING btree ("_order");
  CREATE INDEX "guidelines_sections_downloads_parent_id_idx" ON "guidelines_sections_downloads" USING btree ("_parent_id");
  CREATE INDEX "guidelines_sections_downloads_file_idx" ON "guidelines_sections_downloads" USING btree ("file_id");
  CREATE INDEX "guidelines_sections_do_dont_items_order_idx" ON "guidelines_sections_do_dont_items" USING btree ("_order");
  CREATE INDEX "guidelines_sections_do_dont_items_parent_id_idx" ON "guidelines_sections_do_dont_items" USING btree ("_parent_id");
  CREATE INDEX "guidelines_sections_do_dont_items_image_idx" ON "guidelines_sections_do_dont_items" USING btree ("image_id");
  CREATE INDEX "guidelines_sections_order_idx" ON "guidelines_sections" USING btree ("_order");
  CREATE INDEX "guidelines_sections_parent_id_idx" ON "guidelines_sections" USING btree ("_parent_id");
  CREATE INDEX "guidelines_sections_imagery_ref_idx" ON "guidelines_sections" USING btree ("imagery_ref_id");
  CREATE INDEX "guidelines_sections_iconography_ref_idx" ON "guidelines_sections" USING btree ("iconography_ref_id");
  CREATE INDEX "guidelines_sections_layout_ref_idx" ON "guidelines_sections" USING btree ("layout_ref_id");
  CREATE INDEX "guidelines_sections_brand_ref_idx" ON "guidelines_sections" USING btree ("brand_ref_id");
  CREATE UNIQUE INDEX "guidelines_slug_idx" ON "guidelines" USING btree ("slug");
  CREATE INDEX "guidelines_featured_image_idx" ON "guidelines" USING btree ("featured_image_id");
  CREATE INDEX "guidelines_brand_idx" ON "guidelines" USING btree ("brand_id");
  CREATE INDEX "guidelines_updated_at_idx" ON "guidelines" USING btree ("updated_at");
  CREATE INDEX "guidelines_created_at_idx" ON "guidelines" USING btree ("created_at");
  CREATE INDEX "guidelines_rels_order_idx" ON "guidelines_rels" USING btree ("order");
  CREATE INDEX "guidelines_rels_parent_idx" ON "guidelines_rels" USING btree ("parent_id");
  CREATE INDEX "guidelines_rels_path_idx" ON "guidelines_rels" USING btree ("path");
  CREATE INDEX "guidelines_rels_color_palettes_id_idx" ON "guidelines_rels" USING btree ("color_palettes_id");
  CREATE INDEX "guidelines_rels_typography_specs_id_idx" ON "guidelines_rels" USING btree ("typography_specs_id");
  CREATE INDEX "guidelines_rels_logo_sets_id_idx" ON "guidelines_rels" USING btree ("logo_sets_id");
  CREATE INDEX "guidelines_rels_downloadable_assets_id_idx" ON "guidelines_rels" USING btree ("downloadable_assets_id");
  CREATE INDEX "guidelines_rels_guidelines_id_idx" ON "guidelines_rels" USING btree ("guidelines_id");
  CREATE INDEX "user_creations_exports_order_idx" ON "user_creations_exports" USING btree ("_order");
  CREATE INDEX "user_creations_exports_parent_id_idx" ON "user_creations_exports" USING btree ("_parent_id");
  CREATE INDEX "user_creations_exports_file_idx" ON "user_creations_exports" USING btree ("file_id");
  CREATE INDEX "user_creations_template_idx" ON "user_creations" USING btree ("template_id");
  CREATE INDEX "user_creations_thumbnail_idx" ON "user_creations" USING btree ("thumbnail_id");
  CREATE INDEX "user_creations_created_by_idx" ON "user_creations" USING btree ("created_by_id");
  CREATE INDEX "user_creations_updated_at_idx" ON "user_creations" USING btree ("updated_at");
  CREATE INDEX "user_creations_created_at_idx" ON "user_creations" USING btree ("created_at");
  CREATE UNIQUE INDEX "payload_kv_key_idx" ON "payload_kv" USING btree ("key");
  CREATE INDEX "payload_locked_documents_global_slug_idx" ON "payload_locked_documents" USING btree ("global_slug");
  CREATE INDEX "payload_locked_documents_updated_at_idx" ON "payload_locked_documents" USING btree ("updated_at");
  CREATE INDEX "payload_locked_documents_created_at_idx" ON "payload_locked_documents" USING btree ("created_at");
  CREATE INDEX "payload_locked_documents_rels_order_idx" ON "payload_locked_documents_rels" USING btree ("order");
  CREATE INDEX "payload_locked_documents_rels_parent_idx" ON "payload_locked_documents_rels" USING btree ("parent_id");
  CREATE INDEX "payload_locked_documents_rels_path_idx" ON "payload_locked_documents_rels" USING btree ("path");
  CREATE INDEX "payload_locked_documents_rels_users_id_idx" ON "payload_locked_documents_rels" USING btree ("users_id");
  CREATE INDEX "payload_locked_documents_rels_media_id_idx" ON "payload_locked_documents_rels" USING btree ("media_id");
  CREATE INDEX "payload_locked_documents_rels_brands_id_idx" ON "payload_locked_documents_rels" USING btree ("brands_id");
  CREATE INDEX "payload_locked_documents_rels_color_palettes_id_idx" ON "payload_locked_documents_rels" USING btree ("color_palettes_id");
  CREATE INDEX "payload_locked_documents_rels_typography_specs_id_idx" ON "payload_locked_documents_rels" USING btree ("typography_specs_id");
  CREATE INDEX "payload_locked_documents_rels_logo_sets_id_idx" ON "payload_locked_documents_rels" USING btree ("logo_sets_id");
  CREATE INDEX "payload_locked_documents_rels_iconography_guidelines_id_idx" ON "payload_locked_documents_rels" USING btree ("iconography_guidelines_id");
  CREATE INDEX "payload_locked_documents_rels_layout_systems_id_idx" ON "payload_locked_documents_rels" USING btree ("layout_systems_id");
  CREATE INDEX "payload_locked_documents_rels_imagery_guidelines_id_idx" ON "payload_locked_documents_rels" USING btree ("imagery_guidelines_id");
  CREATE INDEX "payload_locked_documents_rels_downloadable_assets_id_idx" ON "payload_locked_documents_rels" USING btree ("downloadable_assets_id");
  CREATE INDEX "payload_locked_documents_rels_templates_id_idx" ON "payload_locked_documents_rels" USING btree ("templates_id");
  CREATE INDEX "payload_locked_documents_rels_guidelines_id_idx" ON "payload_locked_documents_rels" USING btree ("guidelines_id");
  CREATE INDEX "payload_locked_documents_rels_user_creations_id_idx" ON "payload_locked_documents_rels" USING btree ("user_creations_id");
  CREATE INDEX "payload_preferences_key_idx" ON "payload_preferences" USING btree ("key");
  CREATE INDEX "payload_preferences_updated_at_idx" ON "payload_preferences" USING btree ("updated_at");
  CREATE INDEX "payload_preferences_created_at_idx" ON "payload_preferences" USING btree ("created_at");
  CREATE INDEX "payload_preferences_rels_order_idx" ON "payload_preferences_rels" USING btree ("order");
  CREATE INDEX "payload_preferences_rels_parent_idx" ON "payload_preferences_rels" USING btree ("parent_id");
  CREATE INDEX "payload_preferences_rels_path_idx" ON "payload_preferences_rels" USING btree ("path");
  CREATE INDEX "payload_preferences_rels_users_id_idx" ON "payload_preferences_rels" USING btree ("users_id");
  CREATE INDEX "payload_migrations_updated_at_idx" ON "payload_migrations" USING btree ("updated_at");
  CREATE INDEX "payload_migrations_created_at_idx" ON "payload_migrations" USING btree ("created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "users_sessions" CASCADE;
  DROP TABLE "users" CASCADE;
  DROP TABLE "media_tags" CASCADE;
  DROP TABLE "media" CASCADE;
  DROP TABLE "brands_values" CASCADE;
  DROP TABLE "brands_goals" CASCADE;
  DROP TABLE "brands_taglines" CASCADE;
  DROP TABLE "brands_tonality_matrix" CASCADE;
  DROP TABLE "brands_personality" CASCADE;
  DROP TABLE "brands_voice_attributes" CASCADE;
  DROP TABLE "brands_terminology_glossary" CASCADE;
  DROP TABLE "brands" CASCADE;
  DROP TABLE "color_palettes_colors" CASCADE;
  DROP TABLE "color_palettes_accessible_pairs" CASCADE;
  DROP TABLE "color_palettes" CASCADE;
  DROP TABLE "typography_specs_fallback_fonts" CASCADE;
  DROP TABLE "typography_specs_weights" CASCADE;
  DROP TABLE "typography_specs" CASCADE;
  DROP TABLE "logo_sets_responsive_versions" CASCADE;
  DROP TABLE "logo_sets_usage_dos" CASCADE;
  DROP TABLE "logo_sets_usage_donts" CASCADE;
  DROP TABLE "logo_sets_usage_background_colors" CASCADE;
  DROP TABLE "logo_sets" CASCADE;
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
  DROP TABLE "downloadable_assets_output_type" CASCADE;
  DROP TABLE "dl_fonts" CASCADE;
  DROP TABLE "dl_files" CASCADE;
  DROP TABLE "downloadable_assets_social_media_specs_platform" CASCADE;
  DROP TABLE "downloadable_assets_license_territories" CASCADE;
  DROP TABLE "downloadable_assets" CASCADE;
  DROP TABLE "downloadable_assets_rels" CASCADE;
  DROP TABLE "templates_tags" CASCADE;
  DROP TABLE "templates_editable_elements" CASCADE;
  DROP TABLE "templates_locked_elements" CASCADE;
  DROP TABLE "templates" CASCADE;
  DROP TABLE "templates_rels" CASCADE;
  DROP TABLE "guidelines_sections_downloads" CASCADE;
  DROP TABLE "guidelines_sections_do_dont_items" CASCADE;
  DROP TABLE "guidelines_sections" CASCADE;
  DROP TABLE "guidelines" CASCADE;
  DROP TABLE "guidelines_rels" CASCADE;
  DROP TABLE "user_creations_exports" CASCADE;
  DROP TABLE "user_creations" CASCADE;
  DROP TABLE "payload_kv" CASCADE;
  DROP TABLE "payload_locked_documents" CASCADE;
  DROP TABLE "payload_locked_documents_rels" CASCADE;
  DROP TABLE "payload_preferences" CASCADE;
  DROP TABLE "payload_preferences_rels" CASCADE;
  DROP TABLE "payload_migrations" CASCADE;
  DROP TYPE "public"."enum_users_role";
  DROP TYPE "public"."enum_media_visibility";
  DROP TYPE "public"."enum_brands_taglines_context";
  DROP TYPE "public"."enum_brands_tonality_matrix_context";
  DROP TYPE "public"."enum_brands_tonality_matrix_address_form";
  DROP TYPE "public"."enum_brands_tonality_matrix_gendering_approach";
  DROP TYPE "public"."enum_color_palettes_colors_shade";
  DROP TYPE "public"."enum_color_palettes_accessible_pairs_wcag_level";
  DROP TYPE "public"."enum_color_palettes_type";
  DROP TYPE "public"."enum_typography_specs_weights_weight";
  DROP TYPE "public"."enum_typography_specs_category";
  DROP TYPE "public"."enum_typography_specs_styles_text_transform";
  DROP TYPE "public"."enum_logo_sets_responsive_versions_context";
  DROP TYPE "public"."enum_logo_sets_variant";
  DROP TYPE "public"."enum_logo_sets_format";
  DROP TYPE "public"."enum_logo_sets_dimensions_minimum_size_unit";
  DROP TYPE "public"."enum_iconography_guidelines_examples_category";
  DROP TYPE "public"."enum_iconography_guidelines_style";
  DROP TYPE "public"."enum_layout_systems_examples_context";
  DROP TYPE "public"."enum_imagery_guidelines_data_visualization_examples_chart_type";
  DROP TYPE "public"."enum_downloadable_assets_output_type";
  DROP TYPE "public"."font_src";
  DROP TYPE "public"."enum_dl_files_format";
  DROP TYPE "public"."linked_ast";
  DROP TYPE "public"."enum_downloadable_assets_social_media_specs_platform";
  DROP TYPE "public"."enum_downloadable_assets_license_territories";
  DROP TYPE "public"."enum_downloadable_assets_type";
  DROP TYPE "public"."enum_downloadable_assets_specifications_dimensions_unit";
  DROP TYPE "public"."enum_downloadable_assets_specifications_color_mode";
  DROP TYPE "public"."enum_downloadable_assets_license_usage_scope";
  DROP TYPE "public"."enum_templates_editable_elements_element_type";
  DROP TYPE "public"."enum_templates_category";
  DROP TYPE "public"."enum_templates_format_preset";
  DROP TYPE "public"."enum_templates_status";
  DROP TYPE "public"."enum_guidelines_sections_do_dont_items_type";
  DROP TYPE "public"."enum_guidelines_sections_section_type";
  DROP TYPE "public"."enum_guidelines_category";
  DROP TYPE "public"."enum_guidelines_visibility";
  DROP TYPE "public"."enum_user_creations_exports_format";
  DROP TYPE "public"."enum_user_creations_status";`)
}
