-- Prompt Catalog v2: typed facet fields, prompt detail v2 metadata and prompt packs.

ALTER TABLE prompt_catalog_items ADD COLUMN prompt_type TEXT NOT NULL DEFAULT 'identity-edit';
ALTER TABLE prompt_catalog_items ADD COLUMN difficulty TEXT NOT NULL DEFAULT 'intermediate';
ALTER TABLE prompt_catalog_items ADD COLUMN requires_upload INTEGER NOT NULL DEFAULT 1;
ALTER TABLE prompt_catalog_items ADD COLUMN tested_at TEXT;
ALTER TABLE prompt_catalog_items ADD COLUMN tested_model_version TEXT NOT NULL DEFAULT '';
ALTER TABLE prompt_catalog_items ADD COLUMN author_name TEXT NOT NULL DEFAULT 'GPTX Editorial Team';
ALTER TABLE prompt_catalog_items ADD COLUMN input_requirements TEXT NOT NULL DEFAULT '';
ALTER TABLE prompt_catalog_items ADD COLUMN faq_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE prompt_catalog_items ADD COLUMN model_variants_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE prompt_catalog_items ADD COLUMN use_case_tags_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE prompt_catalog_items ADD COLUMN style_tags_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE prompt_catalog_items ADD COLUMN subject_tags_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE prompt_catalog_items ADD COLUMN occasion_tags_json TEXT NOT NULL DEFAULT '[]';

CREATE INDEX IF NOT EXISTS idx_prompt_catalog_items_type
  ON prompt_catalog_items (prompt_type, status);

CREATE TABLE IF NOT EXISTS prompt_packs (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT,
  cover_image_alt TEXT,
  badge_text TEXT NOT NULL DEFAULT 'Prompt Pack',
  accent_color TEXT NOT NULL DEFAULT '#d8ff38',
  status TEXT NOT NULL DEFAULT 'published',
  featured INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  seo_title TEXT,
  seo_description TEXT,
  seo_keywords_json TEXT NOT NULL DEFAULT '[]',
  canonical_url TEXT,
  og_image_url TEXT,
  robots TEXT NOT NULL DEFAULT 'index, follow',
  source_type TEXT NOT NULL DEFAULT 'admin_ui',
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_prompt_packs_status_order
  ON prompt_packs (status, featured DESC, sort_order, title);

CREATE TABLE IF NOT EXISTS prompt_pack_items (
  id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL REFERENCES prompt_packs(id) ON DELETE CASCADE,
  prompt_id TEXT NOT NULL REFERENCES prompt_catalog_items(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE (pack_id, prompt_id)
);

CREATE INDEX IF NOT EXISTS idx_prompt_pack_items_pack
  ON prompt_pack_items (pack_id, sort_order);
