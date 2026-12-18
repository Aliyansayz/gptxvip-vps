-- Migration 0002: MCP Bridge, SEO Suite, Interactive SVG Visuals, Hybrid Widgets, SOC 2 & GDPR EU Compliance

ALTER TABLE blog_posts ADD COLUMN scheduled_at TEXT;
ALTER TABLE blog_posts ADD COLUMN seo_focus_keyword TEXT NOT NULL DEFAULT '';
ALTER TABLE blog_posts ADD COLUMN seo_tags_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE blog_posts ADD COLUMN og_title TEXT;
ALTER TABLE blog_posts ADD COLUMN og_description TEXT;
ALTER TABLE blog_posts ADD COLUMN og_image_url TEXT;
ALTER TABLE blog_posts ADD COLUMN twitter_card TEXT NOT NULL DEFAULT 'summary_large_image';
ALTER TABLE blog_posts ADD COLUMN robots TEXT NOT NULL DEFAULT 'index, follow';
ALTER TABLE blog_posts ADD COLUMN schema_type TEXT NOT NULL DEFAULT 'TechArticle';
ALTER TABLE blog_posts ADD COLUMN seo_score INTEGER NOT NULL DEFAULT 0;
ALTER TABLE blog_posts ADD COLUMN embedded_svg_ids_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE blog_posts ADD COLUMN embedded_widget_ids_json TEXT NOT NULL DEFAULT '[]';

CREATE INDEX IF NOT EXISTS idx_blog_posts_status_scheduled ON blog_posts(status, scheduled_at);

CREATE TABLE IF NOT EXISTS cms_plugin_svg_resources (
  id TEXT PRIMARY KEY NOT NULL,
  plugin_name TEXT NOT NULL DEFAULT 'interactive-svg-visuals',
  component_id TEXT NOT NULL UNIQUE COLLATE NOCASE,
  resource_path TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'general',
  view_box TEXT NOT NULL DEFAULT '0 0 600 260',
  svg_template TEXT NOT NULL,
  controls_json TEXT NOT NULL DEFAULT '[]',
  caption TEXT NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL DEFAULT '[]',
  source_type TEXT NOT NULL DEFAULT 'admin_ui',
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cms_plugin_svg_plugin ON cms_plugin_svg_resources(plugin_name, component_id);

CREATE TABLE IF NOT EXISTS cms_hybrid_widgets (
  id TEXT PRIMARY KEY NOT NULL,
  widget_id TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'panel',
  html_markup TEXT NOT NULL,
  default_values_json TEXT NOT NULL DEFAULT '{}',
  usage_context TEXT NOT NULL DEFAULT '',
  tags_json TEXT NOT NULL DEFAULT '[]',
  source_type TEXT NOT NULL DEFAULT 'admin_ui',
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cms_hybrid_widgets_cat ON cms_hybrid_widgets(category, widget_id);

CREATE TABLE IF NOT EXISTS cms_plugin_settings (
  plugin_name TEXT PRIMARY KEY NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL DEFAULT '1.0.0',
  enabled INTEGER NOT NULL DEFAULT 1,
  settings_json TEXT NOT NULL DEFAULT '{}',
  schema_json TEXT NOT NULL DEFAULT '[]',
  updated_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cms_plugin_settings_updated_at ON cms_plugin_settings(updated_at DESC);

CREATE TABLE IF NOT EXISTS mcp_access_keys (
  id TEXT PRIMARY KEY NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  scopes_json TEXT NOT NULL DEFAULT '[]',
  is_active INTEGER NOT NULL DEFAULT 1,
  expires_at TEXT,
  last_used_at TEXT,
  request_count INTEGER NOT NULL DEFAULT 0,
  created_by_admin_id TEXT REFERENCES admin_users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_mcp_access_keys_active ON mcp_access_keys(is_active, expires_at);

CREATE TABLE IF NOT EXISTS cms_seo_redirects (
  id TEXT PRIMARY KEY NOT NULL,
  source_path TEXT NOT NULL UNIQUE COLLATE NOCASE,
  target_url TEXT NOT NULL DEFAULT '',
  status_code INTEGER NOT NULL DEFAULT 301,
  match_type TEXT NOT NULL DEFAULT 'exact',
  enabled INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  source_type TEXT NOT NULL DEFAULT 'admin_ui',
  hit_count INTEGER NOT NULL DEFAULT 0,
  last_hit_at TEXT,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cms_seo_redirects_enabled ON cms_seo_redirects(enabled, match_type, source_path);

CREATE TABLE IF NOT EXISTS cms_seo_404_logs (
  id TEXT PRIMARY KEY NOT NULL,
  path TEXT NOT NULL UNIQUE COLLATE NOCASE,
  referer TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  hit_count INTEGER NOT NULL DEFAULT 1,
  first_seen_at TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  resolved_redirect_id TEXT
);

CREATE INDEX IF NOT EXISTS idx_cms_seo_404_logs_hits ON cms_seo_404_logs(resolved_redirect_id, hit_count DESC, last_seen_at DESC);

CREATE TABLE IF NOT EXISTS cms_seo_indexnow_logs (
  id TEXT PRIMARY KEY NOT NULL,
  urls_json TEXT NOT NULL,
  url_count INTEGER NOT NULL DEFAULT 0,
  endpoint TEXT NOT NULL,
  http_status INTEGER NOT NULL DEFAULT 0,
  ok INTEGER NOT NULL DEFAULT 0,
  response_excerpt TEXT NOT NULL DEFAULT '',
  trigger_source TEXT NOT NULL DEFAULT 'manual',
  created_by TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cms_seo_indexnow_logs_created ON cms_seo_indexnow_logs(created_at DESC);

CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_expires ON rate_limit_buckets(expires_at);

CREATE TABLE IF NOT EXISTS security_audit_logs (
  id TEXT PRIMARY KEY NOT NULL,
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  actor_user_id TEXT,
  actor_role TEXT,
  actor_ip_hash TEXT,
  request_id TEXT,
  path TEXT NOT NULL,
  method TEXT NOT NULL,
  status_code INTEGER,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_security_audit_created ON security_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_event_type ON security_audit_logs(event_type, created_at DESC);

CREATE TABLE IF NOT EXISTS gdpr_consent_records (
  id TEXT PRIMARY KEY NOT NULL,
  subject_id TEXT NOT NULL UNIQUE,
  subject_type TEXT NOT NULL DEFAULT 'visitor',
  policy_version TEXT NOT NULL DEFAULT '2026-12-18',
  necessary INTEGER NOT NULL DEFAULT 1,
  functional INTEGER NOT NULL DEFAULT 1,
  analytics INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'banner',
  ip_hash TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gdpr_consent_subject ON gdpr_consent_records(subject_id);

CREATE TABLE IF NOT EXISTS gdpr_dsar_requests (
  id TEXT PRIMARY KEY NOT NULL,
  reference_code TEXT NOT NULL UNIQUE,
  request_type TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  full_name TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  resolution_notes TEXT NOT NULL DEFAULT '',
  requester_ip_hash TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_gdpr_dsar_status ON gdpr_dsar_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gdpr_dsar_email ON gdpr_dsar_requests(email);

CREATE TABLE IF NOT EXISTS compliance_nda_requests (
  id TEXT PRIMARY KEY NOT NULL,
  reference_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  work_email TEXT NOT NULL COLLATE NOCASE,
  organization TEXT NOT NULL,
  role_title TEXT NOT NULL DEFAULT '',
  organization_type TEXT NOT NULL DEFAULT 'enterprise',
  report_scope TEXT NOT NULL DEFAULT 'soc2_type2',
  notes TEXT NOT NULL DEFAULT '',
  nda_accepted INTEGER NOT NULL DEFAULT 1,
  nda_version TEXT NOT NULL DEFAULT '2026-12-18',
  status TEXT NOT NULL DEFAULT 'pending',
  requester_ip_hash TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_compliance_nda_status ON compliance_nda_requests(status, created_at DESC);
