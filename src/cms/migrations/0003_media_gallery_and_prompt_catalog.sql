-- Migration 0003: Cloudflare R2 Media Gallery & Collections + PromptPlum-style Prompt Catalog (/catalog)

CREATE TABLE IF NOT EXISTS cms_media_collections (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#38bdf8',
  source_type TEXT NOT NULL DEFAULT 'admin_ui',
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cms_media_collections_name
  ON cms_media_collections (name);

CREATE TABLE IF NOT EXISTS cms_media_assets (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL UNIQUE,
  public_url TEXT NOT NULL,
  filename TEXT NOT NULL,
  original_filename TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/webp',
  original_mime_type TEXT NOT NULL DEFAULT 'image/webp',
  converted_to_webp INTEGER NOT NULL DEFAULT 1,
  byte_size INTEGER NOT NULL DEFAULT 0,
  original_byte_size INTEGER NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  alt_text TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL DEFAULT '[]',
  collection_id TEXT REFERENCES cms_media_collections(id) ON DELETE SET NULL,
  conversion_method TEXT NOT NULL DEFAULT 'browser_webp',
  source_type TEXT NOT NULL DEFAULT 'admin_ui',
  uploaded_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cms_media_assets_created
  ON cms_media_assets (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cms_media_assets_collection
  ON cms_media_assets (collection_id, created_at DESC);

CREATE TABLE IF NOT EXISTS prompt_categories (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  badge_text TEXT NOT NULL DEFAULT 'AI Photo Prompts',
  accent_color TEXT NOT NULL DEFAULT '#d8ff38',
  cover_image_url TEXT,
  cover_image_alt TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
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

CREATE INDEX IF NOT EXISTS idx_prompt_categories_status_order
  ON prompt_categories (status, sort_order, name);

CREATE TABLE IF NOT EXISTS prompt_catalog_items (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES prompt_categories(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  prompt_text TEXT NOT NULL,
  negative_prompt TEXT NOT NULL DEFAULT '',
  model_tags_json TEXT NOT NULL DEFAULT '[]',
  aspect_ratio TEXT NOT NULL DEFAULT '3:4',
  preview_image_url TEXT,
  preview_image_alt TEXT,
  before_image_url TEXT,
  usage_notes TEXT NOT NULL DEFAULT '',
  copy_count INTEGER NOT NULL DEFAULT 0,
  featured INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published',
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

CREATE INDEX IF NOT EXISTS idx_prompt_catalog_items_cat_status
  ON prompt_catalog_items (category_id, status, featured DESC, copy_count DESC);

CREATE INDEX IF NOT EXISTS idx_prompt_catalog_items_updated
  ON prompt_catalog_items (updated_at DESC);
