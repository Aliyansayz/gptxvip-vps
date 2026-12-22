import { sqliteTable, text, integer, index, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const adminUsers = sqliteTable('admin_users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  role: text('role').notNull().default('admin'),
  createdAt: text('created_at').notNull(),
  lastLoginAt: text('last_login_at').notNull(),
});

export const adminSessions = sqliteTable(
  'admin_sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => adminUsers.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: text('expires_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('idx_admin_sessions_token_hash').on(table.tokenHash),
    index('idx_admin_sessions_expires_at').on(table.expiresAt),
  ]
);

export const blogPosts = sqliteTable(
  'blog_posts',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    subtitle: text('subtitle').notNull().default(''),
    excerpt: text('excerpt').notNull().default(''),
    contentHtml: text('content_html').notNull().default(''),
    contentJson: text('content_json'),
    coverImageUrl: text('cover_image_url'),
    coverImageAlt: text('cover_image_alt'),
    category: text('category').notNull().default('Engineering'),
    tagsJson: text('tags_json').notNull().default('[]'),
    authorName: text('author_name').notNull().default('GPTX.VIP Editorial'),
    authorAvatarUrl: text('author_avatar_url'),
    authorBio: text('author_bio'),
    status: text('status').notNull().default('draft'),
    featured: integer('featured').notNull().default(0),
    readingTimeMinutes: integer('reading_time_minutes').notNull().default(1),
    wordCount: integer('word_count').notNull().default(0),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    canonicalUrl: text('canonical_url'),
    scheduledAt: text('scheduled_at'),
    seoFocusKeyword: text('seo_focus_keyword').notNull().default(''),
    seoTagsJson: text('seo_tags_json').notNull().default('[]'),
    ogTitle: text('og_title'),
    ogDescription: text('og_description'),
    ogImageUrl: text('og_image_url'),
    twitterCard: text('twitter_card').notNull().default('summary_large_image'),
    robots: text('robots').notNull().default('index, follow'),
    schemaType: text('schema_type').notNull().default('TechArticle'),
    seoScore: integer('seo_score').notNull().default(0),
    embeddedSvgIdsJson: text('embedded_svg_ids_json').notNull().default('[]'),
    embeddedWidgetIdsJson: text('embedded_widget_ids_json').notNull().default('[]'),
    publishedAt: text('published_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_blog_posts_status_published').on(table.status, table.publishedAt),
    index('idx_blog_posts_status_scheduled').on(table.status, table.scheduledAt),
    index('idx_blog_posts_category_status').on(table.category, table.status),
    index('idx_blog_posts_updated').on(table.updatedAt),
  ]
);

export const contactLeads = sqliteTable(
  'contact_leads',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull().default('Website Visitor'),
    email: text('email').notNull(),
    subject: text('subject').notNull().default('General Inquiry'),
    message: text('message').notNull().default(''),
    industry: text('industry'),
    sourcePage: text('source_page'),
    sourceVariant: text('source_variant').notNull().default('full'),
    referrer: text('referrer'),
    status: text('status').notNull().default('new'),
    priority: text('priority').notNull().default('medium'),
    adminNotes: text('admin_notes').notNull().default(''),
    ipHash: text('ip_hash'),
    userAgent: text('user_agent'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    contactedAt: text('contacted_at'),
  },
  (table) => [
    index('idx_contact_leads_status_created').on(table.status, table.createdAt),
    index('idx_contact_leads_created').on(table.createdAt),
    index('idx_contact_leads_email').on(table.email),
  ]
);

export const adminAuditLogs = sqliteTable(
  'admin_audit_logs',
  {
    id: text('id').primaryKey(),
    adminEmail: text('admin_email').notNull(),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    detailsJson: text('details_json').notNull().default('{}'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_admin_audit_logs_created').on(table.createdAt)]
);

export const cmsPluginSvgResources = sqliteTable(
  'cms_plugin_svg_resources',
  {
    id: text('id').primaryKey(),
    pluginName: text('plugin_name').notNull().default('interactive-svg-visuals'),
    componentId: text('component_id').notNull().unique(),
    resourcePath: text('resource_path').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    category: text('category').notNull().default('general'),
    viewBox: text('view_box').notNull().default('0 0 600 260'),
    svgTemplate: text('svg_template').notNull(),
    controlsJson: text('controls_json').notNull().default('[]'),
    caption: text('caption').notNull().default(''),
    tagsJson: text('tags_json').notNull().default('[]'),
    sourceType: text('source_type').notNull().default('admin_ui'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_cms_plugin_svg_plugin').on(table.pluginName, table.componentId),
  ]
);

export const cmsHybridWidgets = sqliteTable(
  'cms_hybrid_widgets',
  {
    id: text('id').primaryKey(),
    widgetId: text('widget_id').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    category: text('category').notNull().default('panel'),
    htmlMarkup: text('html_markup').notNull(),
    defaultValuesJson: text('default_values_json').notNull().default('{}'),
    usageContext: text('usage_context').notNull().default(''),
    tagsJson: text('tags_json').notNull().default('[]'),
    sourceType: text('source_type').notNull().default('admin_ui'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_cms_hybrid_widgets_cat').on(table.category, table.widgetId),
  ]
);

export const cmsPluginSettings = sqliteTable(
  'cms_plugin_settings',
  {
    pluginName: text('plugin_name').primaryKey(),
    displayName: text('display_name').notNull().default(''),
    description: text('description').notNull().default(''),
    version: text('version').notNull().default('1.0.0'),
    enabled: integer('enabled').notNull().default(1),
    settingsJson: text('settings_json').notNull().default('{}'),
    schemaJson: text('schema_json').notNull().default('[]'),
    updatedBy: text('updated_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_cms_plugin_settings_updated_at').on(table.updatedAt),
  ]
);

export const mcpAccessKeys = sqliteTable(
  'mcp_access_keys',
  {
    id: text('id').primaryKey(),
    keyPrefix: text('key_prefix').notNull(),
    keyHash: text('key_hash').notNull().unique(),
    label: text('label').notNull(),
    scopesJson: text('scopes_json').notNull().default('[]'),
    isActive: integer('is_active').notNull().default(1),
    expiresAt: text('expires_at'),
    lastUsedAt: text('last_used_at'),
    requestCount: integer('request_count').notNull().default(0),
    createdByAdminId: text('created_by_admin_id').references(() => adminUsers.id, {
      onDelete: 'set null',
    }),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_mcp_access_keys_active').on(table.isActive, table.expiresAt),
  ]
);

export const cmsSeoRedirects = sqliteTable(
  'cms_seo_redirects',
  {
    id: text('id').primaryKey(),
    sourcePath: text('source_path').notNull().unique(),
    targetUrl: text('target_url').notNull().default(''),
    statusCode: integer('status_code').notNull().default(301),
    matchType: text('match_type').notNull().default('exact'),
    enabled: integer('enabled').notNull().default(1),
    note: text('note').notNull().default(''),
    sourceType: text('source_type').notNull().default('admin_ui'),
    hitCount: integer('hit_count').notNull().default(0),
    lastHitAt: text('last_hit_at'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_cms_seo_redirects_enabled').on(
      table.enabled,
      table.matchType,
      table.sourcePath
    ),
  ]
);

export const cmsSeo404Logs = sqliteTable(
  'cms_seo_404_logs',
  {
    id: text('id').primaryKey(),
    path: text('path').notNull().unique(),
    referer: text('referer').notNull().default(''),
    userAgent: text('user_agent').notNull().default(''),
    hitCount: integer('hit_count').notNull().default(1),
    firstSeenAt: text('first_seen_at').notNull(),
    lastSeenAt: text('last_seen_at').notNull(),
    resolvedRedirectId: text('resolved_redirect_id'),
  },
  (table) => [
    index('idx_cms_seo_404_logs_hits').on(
      table.resolvedRedirectId,
      table.hitCount,
      table.lastSeenAt
    ),
  ]
);

export const cmsSeoIndexnowLogs = sqliteTable(
  'cms_seo_indexnow_logs',
  {
    id: text('id').primaryKey(),
    urlsJson: text('urls_json').notNull(),
    urlCount: integer('url_count').notNull().default(0),
    endpoint: text('endpoint').notNull(),
    httpStatus: integer('http_status').notNull().default(0),
    ok: integer('ok').notNull().default(0),
    responseExcerpt: text('response_excerpt').notNull().default(''),
    triggerSource: text('trigger_source').notNull().default('manual'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [index('idx_cms_seo_indexnow_logs_created').on(table.createdAt)]
);

export const rateLimitBuckets = sqliteTable(
  'rate_limit_buckets',
  {
    bucketKey: text('bucket_key').primaryKey(),
    count: integer('count').notNull().default(0),
    windowStart: integer('window_start').notNull(),
    expiresAt: integer('expires_at').notNull(),
  },
  (table) => [index('idx_rate_limit_expires').on(table.expiresAt)]
);

export const securityAuditLogs = sqliteTable(
  'security_audit_logs',
  {
    id: text('id').primaryKey(),
    eventType: text('event_type').notNull(),
    severity: text('severity').notNull().default('info'),
    actorUserId: text('actor_user_id'),
    actorRole: text('actor_role'),
    actorIpHash: text('actor_ip_hash'),
    requestId: text('request_id'),
    path: text('path').notNull(),
    method: text('method').notNull(),
    statusCode: integer('status_code'),
    detailsJson: text('details_json').notNull().default('{}'),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    index('idx_security_audit_created').on(table.createdAt),
    index('idx_security_audit_event_type').on(table.eventType, table.createdAt),
  ]
);

export const gdprConsentRecords = sqliteTable(
  'gdpr_consent_records',
  {
    id: text('id').primaryKey(),
    subjectId: text('subject_id').notNull().unique(),
    subjectType: text('subject_type').notNull().default('visitor'),
    policyVersion: text('policy_version').notNull().default('2026-12-18'),
    necessary: integer('necessary').notNull().default(1),
    functional: integer('functional').notNull().default(1),
    analytics: integer('analytics').notNull().default(0),
    source: text('source').notNull().default('banner'),
    ipHash: text('ip_hash'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('idx_gdpr_consent_subject').on(table.subjectId)]
);

export const gdprDsarRequests = sqliteTable(
  'gdpr_dsar_requests',
  {
    id: text('id').primaryKey(),
    referenceCode: text('reference_code').notNull().unique(),
    requestType: text('request_type').notNull(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull().default(''),
    details: text('details').notNull().default(''),
    status: text('status').notNull().default('pending'),
    resolutionNotes: text('resolution_notes').notNull().default(''),
    requesterIpHash: text('requester_ip_hash'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
    completedAt: text('completed_at'),
  },
  (table) => [
    index('idx_gdpr_dsar_status').on(table.status, table.createdAt),
    index('idx_gdpr_dsar_email').on(table.email),
  ]
);

export const complianceNdaRequests = sqliteTable(
  'compliance_nda_requests',
  {
    id: text('id').primaryKey(),
    referenceCode: text('reference_code').notNull().unique(),
    fullName: text('full_name').notNull(),
    workEmail: text('work_email').notNull(),
    organization: text('organization').notNull(),
    roleTitle: text('role_title').notNull().default(''),
    organizationType: text('organization_type').notNull().default('enterprise'),
    reportScope: text('report_scope').notNull().default('soc2_type2'),
    notes: text('notes').notNull().default(''),
    ndaAccepted: integer('nda_accepted').notNull().default(1),
    ndaVersion: text('nda_version').notNull().default('2026-12-18'),
    status: text('status').notNull().default('pending'),
    requesterIpHash: text('requester_ip_hash'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_compliance_nda_status').on(table.status, table.createdAt),
  ]
);

export const cmsMediaCollections = sqliteTable(
  'cms_media_collections',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    color: text('color').notNull().default('#38bdf8'),
    sourceType: text('source_type').notNull().default('admin_ui'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [index('idx_cms_media_collections_name').on(table.name)]
);

export const cmsMediaAssets = sqliteTable(
  'cms_media_assets',
  {
    id: text('id').primaryKey(),
    objectKey: text('object_key').notNull().unique(),
    publicUrl: text('public_url').notNull(),
    filename: text('filename').notNull(),
    originalFilename: text('original_filename').notNull(),
    mimeType: text('mime_type').notNull().default('image/webp'),
    originalMimeType: text('original_mime_type').notNull().default('image/webp'),
    convertedToWebp: integer('converted_to_webp').notNull().default(1),
    byteSize: integer('byte_size').notNull().default(0),
    originalByteSize: integer('original_byte_size').notNull().default(0),
    width: integer('width'),
    height: integer('height'),
    altText: text('alt_text').notNull().default(''),
    caption: text('caption').notNull().default(''),
    tagsJson: text('tags_json').notNull().default('[]'),
    collectionId: text('collection_id').references(() => cmsMediaCollections.id, {
      onDelete: 'set null',
    }),
    conversionMethod: text('conversion_method')
      .notNull()
      .default('browser_webp'),
    sourceType: text('source_type').notNull().default('admin_ui'),
    uploadedBy: text('uploaded_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_cms_media_assets_created').on(table.createdAt),
    index('idx_cms_media_assets_collection').on(table.collectionId, table.createdAt),
  ]
);

export const promptCategories = sqliteTable(
  'prompt_categories',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    badgeText: text('badge_text').notNull().default('AI Photo Prompts'),
    accentColor: text('accent_color').notNull().default('#d8ff38'),
    coverImageUrl: text('cover_image_url'),
    coverImageAlt: text('cover_image_alt'),
    sortOrder: integer('sort_order').notNull().default(0),
    featured: integer('featured').notNull().default(0),
    status: text('status').notNull().default('published'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    seoKeywordsJson: text('seo_keywords_json').notNull().default('[]'),
    canonicalUrl: text('canonical_url'),
    ogImageUrl: text('og_image_url'),
    robots: text('robots').notNull().default('index, follow'),
    sourceType: text('source_type').notNull().default('admin_ui'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_prompt_categories_status_order').on(
      table.status,
      table.sortOrder,
      table.name
    ),
  ]
);

export const promptCatalogItems = sqliteTable(
  'prompt_catalog_items',
  {
    id: text('id').primaryKey(),
    categoryId: text('category_id')
      .notNull()
      .references(() => promptCategories.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    promptText: text('prompt_text').notNull(),
    negativePrompt: text('negative_prompt').notNull().default(''),
    modelTagsJson: text('model_tags_json').notNull().default('[]'),
    aspectRatio: text('aspect_ratio').notNull().default('3:4'),
    previewImageUrl: text('preview_image_url'),
    previewImageAlt: text('preview_image_alt'),
    beforeImageUrl: text('before_image_url'),
    usageNotes: text('usage_notes').notNull().default(''),
    promptType: text('prompt_type').notNull().default('identity-edit'),
    difficulty: text('difficulty').notNull().default('intermediate'),
    requiresUpload: integer('requires_upload').notNull().default(1),
    testedAt: text('tested_at'),
    testedModelVersion: text('tested_model_version').notNull().default(''),
    authorName: text('author_name').notNull().default('GPTX Editorial Team'),
    inputRequirements: text('input_requirements').notNull().default(''),
    faqJson: text('faq_json').notNull().default('[]'),
    modelVariantsJson: text('model_variants_json').notNull().default('[]'),
    useCaseTagsJson: text('use_case_tags_json').notNull().default('[]'),
    styleTagsJson: text('style_tags_json').notNull().default('[]'),
    subjectTagsJson: text('subject_tags_json').notNull().default('[]'),
    occasionTagsJson: text('occasion_tags_json').notNull().default('[]'),
    copyCount: integer('copy_count').notNull().default(0),
    featured: integer('featured').notNull().default(0),
    status: text('status').notNull().default('published'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    seoKeywordsJson: text('seo_keywords_json').notNull().default('[]'),
    canonicalUrl: text('canonical_url'),
    ogImageUrl: text('og_image_url'),
    robots: text('robots').notNull().default('index, follow'),
    sourceType: text('source_type').notNull().default('admin_ui'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_prompt_catalog_items_cat_status').on(
      table.categoryId,
      table.status,
      table.featured,
      table.copyCount
    ),
    index('idx_prompt_catalog_items_updated').on(table.updatedAt),
  ]
);

export const promptPacks = sqliteTable(
  'prompt_packs',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    description: text('description').notNull().default(''),
    coverImageUrl: text('cover_image_url'),
    coverImageAlt: text('cover_image_alt'),
    badgeText: text('badge_text').notNull().default('Prompt Pack'),
    accentColor: text('accent_color').notNull().default('#d8ff38'),
    status: text('status').notNull().default('published'),
    featured: integer('featured').notNull().default(0),
    sortOrder: integer('sort_order').notNull().default(0),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    seoKeywordsJson: text('seo_keywords_json').notNull().default('[]'),
    canonicalUrl: text('canonical_url'),
    ogImageUrl: text('og_image_url'),
    robots: text('robots').notNull().default('index, follow'),
    sourceType: text('source_type').notNull().default('admin_ui'),
    createdBy: text('created_by'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (table) => [
    index('idx_prompt_packs_status_order').on(
      table.status,
      table.featured,
      table.sortOrder,
      table.title
    ),
  ]
);

export const promptPackItems = sqliteTable(
  'prompt_pack_items',
  {
    id: text('id').primaryKey(),
    packId: text('pack_id')
      .notNull()
      .references(() => promptPacks.id, { onDelete: 'cascade' }),
    promptId: text('prompt_id')
      .notNull()
      .references(() => promptCatalogItems.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('idx_prompt_pack_items_unique').on(table.packId, table.promptId),
    index('idx_prompt_pack_items_pack').on(table.packId, table.sortOrder),
  ]
);
