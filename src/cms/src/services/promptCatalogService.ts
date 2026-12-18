import { asc, desc, eq, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { promptCatalogItems, promptCategories } from '../db/schema';
import {
  normalizeCatalogSlug,
  type CatalogSeoAuditSummaryDto,
  type PromptCatalogItemDto,
  type PromptCatalogItemInput,
  type PromptCategoryDto,
  type PromptCategoryInput,
  type PromptStatus,
} from '../../../shared/mediaAndCatalogContracts';

function safeJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function normalizeStatus(raw: unknown): PromptStatus {
  if (raw === 'draft' || raw === 'archived') return raw;
  return 'published';
}

function rowToCategoryDto(
  row: typeof promptCategories.$inferSelect,
  promptCount?: number
): PromptCategoryDto {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description || '',
    badgeText: row.badgeText || 'AI Photo Prompts',
    accentColor: row.accentColor || '#d8ff38',
    coverImageUrl: row.coverImageUrl ?? null,
    coverImageAlt: row.coverImageAlt ?? null,
    sortOrder: Number(row.sortOrder || 0),
    featured: Boolean(row.featured),
    status: normalizeStatus(row.status),
    promptCount,
    seoTitle: row.seoTitle ?? null,
    seoDescription: row.seoDescription ?? null,
    seoKeywords: safeJsonStringArray(row.seoKeywordsJson),
    canonicalUrl: row.canonicalUrl ?? null,
    ogImageUrl: row.ogImageUrl ?? null,
    robots: row.robots || 'index, follow',
    sourceType:
      row.sourceType === 'mcp_agent'
        ? 'mcp_agent'
        : row.sourceType === 'app_builtin'
          ? 'app_builtin'
          : 'admin_ui',
    createdBy: row.createdBy ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function rowToPromptDto(
  row: typeof promptCatalogItems.$inferSelect,
  catMeta?: { slug: string; name: string }
): PromptCatalogItemDto {
  return {
    id: row.id,
    categoryId: row.categoryId,
    categorySlug: catMeta?.slug,
    categoryName: catMeta?.name,
    slug: row.slug,
    title: row.title,
    summary: row.summary || '',
    promptText: row.promptText,
    negativePrompt: row.negativePrompt || '',
    modelTags: safeJsonStringArray(row.modelTagsJson),
    aspectRatio: row.aspectRatio || '3:4',
    previewImageUrl: row.previewImageUrl ?? null,
    previewImageAlt: row.previewImageAlt ?? null,
    beforeImageUrl: row.beforeImageUrl ?? null,
    usageNotes: row.usageNotes || '',
    copyCount: Number(row.copyCount || 0),
    featured: Boolean(row.featured),
    status: normalizeStatus(row.status),
    seoTitle: row.seoTitle ?? null,
    seoDescription: row.seoDescription ?? null,
    seoKeywords: safeJsonStringArray(row.seoKeywordsJson),
    canonicalUrl: row.canonicalUrl ?? null,
    ogImageUrl: row.ogImageUrl ?? null,
    robots: row.robots || 'index, follow',
    sourceType:
      row.sourceType === 'mcp_agent'
        ? 'mcp_agent'
        : row.sourceType === 'app_builtin'
          ? 'app_builtin'
          : 'admin_ui',
    createdBy: row.createdBy ?? null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const STARTER_CATEGORIES: Array<{
  slug: string;
  name: string;
  description: string;
  badgeText: string;
  accentColor: string;
  sortOrder: number;
  featured: boolean;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string[];
  prompts: Array<{
    slug: string;
    title: string;
    summary: string;
    promptText: string;
    negativePrompt: string;
    modelTags: string[];
    aspectRatio: string;
    usageNotes: string;
    featured: boolean;
    seoTitle: string;
    seoDescription: string;
  }>;
}> = [
  {
    slug: 'cinematic-portraits',
    name: 'Cinematic Film Portraits',
    description:
      'Dramatic 35mm movie stills, teal-and-amber grading, anamorphic bokeh, and identity-preserving portrait prompts.',
    badgeText: 'Cinema & Lighting',
    accentColor: '#d8ff38',
    sortOrder: 1,
    featured: true,
    seoTitle: 'Cinematic AI Photo Editing Prompts — Film Looks | GPTX.VIP',
    seoDescription:
      'Copy battle-tested cinematic 35mm film portrait prompts with identity preservation for ChatGPT, Gemini, and Midjourney.',
    seoKeywords: ['cinematic ai portrait prompt', '35mm film edit prompt', 'chatgpt photo prompt'],
    prompts: [
      {
        slug: 'anamorphic-rain-neon-portrait',
        title: 'Anamorphic Neon Rain Close-Up',
        summary: 'Moody wet-street cyberpunk reflections with strict facial identity lock.',
        promptText:
          'Preserve the exact facial features, skin tone, hairstyle, and expression from the reference photo. Reimagine the scene outdoors at night on a rain-slicked neon street, captured on a 50mm anamorphic lens f/1.8. Subtle magenta and teal rim lighting hits one cheek while distant bokeh city signs reflect softly in wet pavement. Natural skin texture, 35mm Kodak Vision3 film grain, zero plastic smoothing.',
        negativePrompt: 'cartoon, wax skin, distorted eyes, extra limbs, over-sharpened HDR, watermark',
        modelTags: ['ChatGPT', 'Gemini', 'Midjourney', 'Nano Banana'],
        aspectRatio: '3:4',
        usageNotes: 'Upload a clear front-facing portrait and paste as-is; keep identity sentence intact.',
        featured: true,
        seoTitle: 'Anamorphic Neon Rain AI Portrait Prompt',
        seoDescription: 'Convert any portrait into a moody 35mm rain-lit cinema frame while locking facial identity.',
      },
      {
        slug: 'golden-hour-coastal-35mm',
        title: 'Golden Hour Coastal 35mm Film Still',
        summary: 'Warm sunset flare, windblown editorial grain, and soft coastal depth.',
        promptText:
          'Keep the exact face and likeness from the uploaded photo unchanged. Place the subject on an overlooked limestone cliff overlooking the ocean twenty minutes before sunset. Warm backlit golden rim light catches stray hair, soft Kodak Portra 400 color palette, gentle halation around highlights, shallow depth of field, candid editorial portrait aesthetic.',
        negativePrompt: 'artificial studio backdrop, oversaturated orange skin, plastic skin',
        modelTags: ['ChatGPT', 'Gemini', 'Nano Banana'],
        aspectRatio: '4:5',
        usageNotes: 'Works best with daytime casual portraits; crop 4:5 for Instagram.',
        featured: false,
        seoTitle: 'Golden Hour Coastal 35mm Film Prompt',
        seoDescription: 'Portra 400 coastal golden hour portrait prompt for Gemini & ChatGPT image editing.',
      },
    ],
  },
  {
    slug: 'editorial-fashion-luxury',
    name: 'Quiet Luxury & Editorial Fashion',
    description:
      'High-fashion magazine covers, minimalist architectural tailoring, sunlit Milan courtyards, and crisp magazine typography framing.',
    badgeText: 'Editorial Lookbook',
    accentColor: '#2dd4bf',
    sortOrder: 2,
    featured: true,
    seoTitle: 'Quiet Luxury & Fashion AI Photo Editing Prompts | GPTX.VIP',
    seoDescription:
      'Curated luxury magazine editorial prompts engineered for ChatGPT, Gemini, and Flux lookbook shoots.',
    seoKeywords: ['quiet luxury ai prompt', 'editorial fashion photo prompt', 'magazine shoot prompt'],
    prompts: [
      {
        slug: 'minimalist-milan-courtyard-trench',
        title: 'Milan Travertine Courtyard Tailoring',
        summary: 'Neutral camel trench coat, harsh architectural shadow geometry, Vogue-grade editorial.',
        promptText:
          'Maintain strict 1:1 facial likeness with the uploaded subject. Style them in an oversized camel wool trench coat over a crisp ivory knit inside a sunlit travertine stone courtyard in Milan. Crisp midday diagonal architectural shadows across cream limestone, shot on medium-format Hasselblad 80mm lens, refined muted warm tones, authentic fabric weave texture.',
        negativePrompt: 'logos, cheap sheen, cluttered tourists, blurry hands',
        modelTags: ['ChatGPT', 'Gemini', 'Flux', 'Midjourney'],
        aspectRatio: '3:4',
        usageNotes: 'Pair with neutral or minimalist portrait uploads for realistic garment drape.',
        featured: true,
        seoTitle: 'Milan Courtyard Quiet Luxury AI Prompt',
        seoDescription: 'Medium-format travertine architectural lookbook prompt preserving subject likeness.',
      },
      {
        slug: 'monochrome-paris-cafe-grain',
        title: 'Tri-X Monochrome Paris Espresso Table',
        summary: 'Timeless black-and-white contrast at a marble bistro table with candid framing.',
        promptText:
          'Preserve exact identity, facial bone structure, and eyes from the reference photo. Re-stage the subject seated at a small marble sidewalk café table in Paris beside a ceramic espresso cup. Kodak Tri-X 400 black and white film aesthetic, rich silver-gelatin contrast, soft window reflections, relaxed three-quarter candid posture.',
        negativePrompt: 'color tint, sepia wash, muddy blacks, AI airbrushing',
        modelTags: ['ChatGPT', 'Gemini', 'Midjourney'],
        aspectRatio: '4:5',
        usageNotes: 'Ideal for timeless profile portraits and creative director bios.',
        featured: false,
        seoTitle: 'Monochrome Paris Bistro AI Portrait Prompt',
        seoDescription: 'Classic Kodak Tri-X 400 black-and-white café portrait editing prompt.',
      },
    ],
  },
  {
    slug: 'studio-headshots-lighting',
    name: 'Executive Studio Headshots',
    description:
      'Clean key-light studio portraits, matte dark slate backdrops, founder LinkedIn upgrades, and crisp catchlights.',
    badgeText: 'Founders & Teams',
    accentColor: '#38bdf8',
    sortOrder: 3,
    featured: true,
    seoTitle: 'Executive Studio Headshot AI Prompts | GPTX.VIP',
    seoDescription:
      'Upgrade selfies into crisp studio headshots with realistic catchlights and zero plastic skin smoothing.',
    seoKeywords: ['linkedin headshot ai prompt', 'studio portrait lighting prompt', 'founder headshot'],
    prompts: [
      {
        slug: 'rembrandt-charcoal-founder-portrait',
        title: 'Charcoal Studio Rembrandt Key Light',
        summary: 'Sculpted Octabox key light, dark matte backdrop, sharp iris catchlights.',
        promptText:
          'Retain exact facial likeness, eyebrows, hairline, and natural micro-imperfections from the input photo. Dress in an unstructured charcoal merino crewneck over a crisp white collar against a seamless dark slate backdrop (#14161a). Single 45-degree diffused Octabox Rembrandt key light with subtle hair rim separation, Leica 90mm APO portrait rendering.',
        negativePrompt: 'teeth whitening glow, overly smooth porcelain skin, skewed glasses',
        modelTags: ['ChatGPT', 'Gemini', 'Nano Banana'],
        aspectRatio: '1:1',
        usageNotes: 'Great for company About pages, speaker bios, and X/LinkedIn avatars.',
        featured: true,
        seoTitle: 'Charcoal Studio Founder Headshot Prompt',
        seoDescription: 'Rembrandt studio key-light headshot prompt with natural skin detail.',
      },
      {
        slug: 'sunlit-loft-architect-portrait',
        title: 'Daylight Concrete Loft Executive Portrait',
        summary: 'Natural north-facing loft window light with soft architectural depth behind.',
        promptText:
          'Keep subject face completely faithful to reference photo. Environmental portrait inside a minimalist concrete and oak design studio with soft diffused north window light from frame left. Shallow f/2.0 depth softening distant bookshelves and indoor greenery. Clean true-to-life color balance.',
        negativePrompt: 'harsh flash shadow, green cast, warped furniture lines',
        modelTags: ['ChatGPT', 'Gemini', 'Flux'],
        aspectRatio: '3:4',
        usageNotes: 'Balanced, approachable alternative to dark-backdrop studio headshots.',
        featured: false,
        seoTitle: 'Daylight Loft Executive Portrait Prompt',
        seoDescription: 'Natural north-window environmental headshot prompt for founders and creatives.',
      },
    ],
  },
  {
    slug: 'digital-art-stylized-edits',
    name: 'Illustrated, 3D & Analog Art',
    description:
      'Graphite sketches, hand-painted watercolor spreads, matte clay figurines, and editorial ink illustration transforms.',
    badgeText: 'Creative Transforms',
    accentColor: '#a78bfa',
    sortOrder: 4,
    featured: false,
    seoTitle: 'Illustration, Watercolor & 3D AI Art Prompts | GPTX.VIP',
    seoDescription:
      'Transform portraits and photos into expressive graphite sketches, watercolors, and matte 3D characters.',
    seoKeywords: ['graphite sketch ai prompt', 'watercolor portrait prompt', '3d figurine prompt'],
    prompts: [
      {
        slug: 'archival-graphite-crosshatch-sketch',
        title: 'Moleskine Graphite Crosshatch Study',
        summary: 'Expressive fine pencil hatching on textured cotton rag sketchbook paper.',
        promptText:
          'Translate the exact likeness and expression of the reference subject into a finely observed graphite pencil study on cold-pressed ivory cotton sketchbook paper. Crisp anatomical contour lines, diagonal tonal crosshatching along cheekbones and collar, delicate smudged shadows, subtle eraser highlights in the eyes.',
        negativePrompt: 'photorealistic skin, bright digital gradients, messy scribbles',
        modelTags: ['ChatGPT', 'Gemini', 'Midjourney'],
        aspectRatio: '3:4',
        usageNotes: 'Prints cleanly on matte stock or works as a distinctive newsletter avatar.',
        featured: false,
        seoTitle: 'Graphite Crosshatch Sketch AI Prompt',
        seoDescription: 'Convert portraits into museum-grade graphite crosshatch sketchbook studies.',
      },
      {
        slug: 'botanical-gouache-watercolor-spread',
        title: 'Architectural Watercolor & Ink Wash',
        summary: 'Loose wet-on-wet pigment blooms paired with delicate fountain-pen linework.',
        promptText:
          'Preserve recognizable silhouette and facial likeness while transforming the photograph into a hand-painted watercolor and fine sepia fountain-pen illustration on textured Arches 300gsm paper. Expressive wet-on-wet pigment blooms around edges, warm ochre and indigo washes, authentic paper tooth and dry-brush texture.',
        negativePrompt: 'plastic 3D render, heavy black outlines, neon glow',
        modelTags: ['ChatGPT', 'Gemini', 'Nano Banana'],
        aspectRatio: '4:5',
        usageNotes: 'Ideal for editorial hero artwork, prints, and gift portraits.',
        featured: true,
        seoTitle: 'Watercolor & Fountain Ink AI Edit Prompt',
        seoDescription: 'Transform any portrait into a textured Arches paper watercolor and ink illustration.',
      },
    ],
  },
];

export async function seedInitialPromptCatalogMockup(
  d1: D1Database,
  actorId: string | null = null,
  options: { onlyIfEmpty?: boolean } = {}
): Promise<{
  seeded: boolean;
  categoriesCreated: number;
  promptsCreated: number;
}> {
  const db = drizzle(d1);
  if (options.onlyIfEmpty) {
    const existing = await db
      .select({ id: promptCategories.id })
      .from(promptCategories)
      .limit(1);
    if (existing[0]) {
      return { seeded: false, categoriesCreated: 0, promptsCreated: 0 };
    }
  }

  let categoriesCreated = 0;
  let promptsCreated = 0;
  const nowIso = new Date().toISOString();

  for (const catSpec of STARTER_CATEGORIES) {
    let categoryId: string;
    const existingCat = await db
      .select({ id: promptCategories.id })
      .from(promptCategories)
      .where(eq(promptCategories.slug, catSpec.slug))
      .limit(1);

    if (existingCat[0]) {
      categoryId = existingCat[0].id;
    } else {
      categoryId = crypto.randomUUID();
      await db.insert(promptCategories).values({
        id: categoryId,
        slug: catSpec.slug,
        name: catSpec.name,
        description: catSpec.description,
        badgeText: catSpec.badgeText,
        accentColor: catSpec.accentColor,
        coverImageUrl: null,
        coverImageAlt: catSpec.name,
        sortOrder: catSpec.sortOrder,
        featured: catSpec.featured ? 1 : 0,
        status: 'published',
        seoTitle: catSpec.seoTitle,
        seoDescription: catSpec.seoDescription,
        seoKeywordsJson: JSON.stringify(catSpec.seoKeywords),
        canonicalUrl: null,
        ogImageUrl: null,
        robots: 'index, follow',
        sourceType: 'app_builtin',
        createdBy: actorId,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      categoriesCreated += 1;
    }

    for (const pSpec of catSpec.prompts) {
      const existingPrompt = await db
        .select({ id: promptCatalogItems.id })
        .from(promptCatalogItems)
        .where(eq(promptCatalogItems.slug, pSpec.slug))
        .limit(1);
      if (existingPrompt[0]) continue;

      await db.insert(promptCatalogItems).values({
        id: crypto.randomUUID(),
        categoryId,
        slug: pSpec.slug,
        title: pSpec.title,
        summary: pSpec.summary,
        promptText: pSpec.promptText,
        negativePrompt: pSpec.negativePrompt,
        modelTagsJson: JSON.stringify(pSpec.modelTags),
        aspectRatio: pSpec.aspectRatio,
        previewImageUrl: null,
        previewImageAlt: pSpec.title,
        beforeImageUrl: null,
        usageNotes: pSpec.usageNotes,
        copyCount: 0,
        featured: pSpec.featured ? 1 : 0,
        status: 'published',
        seoTitle: pSpec.seoTitle,
        seoDescription: pSpec.seoDescription,
        seoKeywordsJson: JSON.stringify(catSpec.seoKeywords),
        canonicalUrl: null,
        ogImageUrl: null,
        robots: 'index, follow',
        sourceType: 'app_builtin',
        createdBy: actorId,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      promptsCreated += 1;
    }
  }

  return {
    seeded: categoriesCreated > 0 || promptsCreated > 0,
    categoriesCreated,
    promptsCreated,
  };
}

export async function listPromptCategories(
  d1: D1Database | undefined,
  opts: { publicOnly?: boolean; status?: string; search?: string } = {}
): Promise<PromptCategoryDto[]> {
  if (!d1) return [];
  try {
    const db = drizzle(d1);
    const [catRows, promptRows] = await Promise.all([
      db
        .select()
        .from(promptCategories)
        .orderBy(asc(promptCategories.sortOrder), asc(promptCategories.name)),
      db
        .select({
          categoryId: promptCatalogItems.categoryId,
          status: promptCatalogItems.status,
        })
        .from(promptCatalogItems),
    ]);

    const countMap = new Map<string, number>();
    for (const p of promptRows) {
      if (opts.publicOnly && p.status !== 'published') continue;
      countMap.set(p.categoryId, (countMap.get(p.categoryId) ?? 0) + 1);
    }

    const q = (opts.search || '').trim().toLowerCase();
    const statusFilter =
      opts.status && opts.status !== 'all' ? opts.status.toLowerCase() : null;
    return catRows
      .filter((row) => !opts.publicOnly || row.status === 'published')
      .filter((row) => !statusFilter || row.status === statusFilter)
      .filter((row) => {
        if (!q) return true;
        return (
          row.name.toLowerCase().includes(q) ||
          row.description.toLowerCase().includes(q) ||
          row.slug.toLowerCase().includes(q)
        );
      })
      .map((row) => rowToCategoryDto(row, countMap.get(row.id) ?? 0));
  } catch {
    return [];
  }
}

export async function getPromptCategoryByIdOrSlug(
  d1: D1Database | undefined,
  idOrSlug: string,
  opts: { publicOnly?: boolean } = {}
): Promise<PromptCategoryDto | null> {
  if (!d1) return null;
  const rows = await drizzle(d1)
    .select()
    .from(promptCategories)
    .where(
      or(
        eq(promptCategories.id, idOrSlug),
        eq(promptCategories.slug, idOrSlug.toLowerCase())
      )
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (opts.publicOnly && row.status !== 'published') return null;
  return rowToCategoryDto(row);
}

export async function createPromptCategory(
  d1: D1Database,
  input: PromptCategoryInput,
  actorId: string | null,
  sourceType: 'admin_ui' | 'mcp_agent' = 'admin_ui'
): Promise<PromptCategoryDto> {
  const name = input.name.trim().slice(0, 100);
  if (!name) throw new Error('Category name is required.');
  const baseSlug = normalizeCatalogSlug(input.slug?.trim() || name);
  if (!baseSlug) throw new Error('Valid slug could not be derived.');
  const db = drizzle(d1);

  let slug = baseSlug;
  const conflict = await db
    .select({ id: promptCategories.id })
    .from(promptCategories)
    .where(eq(promptCategories.slug, slug))
    .limit(1);
  const id = crypto.randomUUID();
  if (conflict[0]) slug = `${baseSlug}-${id.slice(0, 5)}`;

  const nowIso = new Date().toISOString();
  await db.insert(promptCategories).values({
    id,
    slug,
    name,
    description: (input.description ?? '').trim().slice(0, 600),
    badgeText: (input.badgeText ?? 'AI Photo Prompts').trim().slice(0, 60),
    accentColor: /^#[0-9a-f]{6}$/i.test((input.accentColor ?? '').trim())
      ? input.accentColor!.trim()
      : '#d8ff38',
    coverImageUrl: input.coverImageUrl?.trim() || null,
    coverImageAlt: input.coverImageAlt?.trim() || null,
    sortOrder: Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : 0,
    featured: input.featured ? 1 : 0,
    status: normalizeStatus(input.status),
    seoTitle: input.seoTitle?.trim() || null,
    seoDescription: input.seoDescription?.trim() || null,
    seoKeywordsJson: JSON.stringify(
      (input.seoKeywords ?? []).map((k) => k.trim()).filter(Boolean).slice(0, 20)
    ),
    canonicalUrl: input.canonicalUrl?.trim() || null,
    ogImageUrl: input.ogImageUrl?.trim() || null,
    robots: input.robots?.trim() || 'index, follow',
    sourceType,
    createdBy: actorId,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const created = await db
    .select()
    .from(promptCategories)
    .where(eq(promptCategories.id, id))
    .limit(1);
  return rowToCategoryDto(created[0], 0);
}

export async function updatePromptCategory(
  d1: D1Database,
  idOrSlug: string,
  patch: Partial<PromptCategoryInput>
): Promise<PromptCategoryDto | null> {
  const db = drizzle(d1);
  const existingRows = await db
    .select()
    .from(promptCategories)
    .where(
      or(
        eq(promptCategories.id, idOrSlug),
        eq(promptCategories.slug, idOrSlug.toLowerCase())
      )
    )
    .limit(1);
  const cur = existingRows[0];
  if (!cur) return null;

  const nextName =
    patch.name !== undefined ? patch.name.trim().slice(0, 100) : cur.name;
  if (!nextName) throw new Error('Category name cannot be empty.');
  const nextSlug =
    patch.slug !== undefined
      ? normalizeCatalogSlug(patch.slug) || cur.slug
      : cur.slug;
  const nowIso = new Date().toISOString();

  await db
    .update(promptCategories)
    .set({
      slug: nextSlug,
      name: nextName,
      description:
        patch.description !== undefined
          ? patch.description.trim().slice(0, 600)
          : cur.description,
      badgeText:
        patch.badgeText !== undefined
          ? patch.badgeText.trim().slice(0, 60) || cur.badgeText
          : cur.badgeText,
      accentColor:
        patch.accentColor && /^#[0-9a-f]{6}$/i.test(patch.accentColor.trim())
          ? patch.accentColor.trim()
          : cur.accentColor,
      coverImageUrl:
        patch.coverImageUrl !== undefined
          ? patch.coverImageUrl?.trim() || null
          : cur.coverImageUrl,
      coverImageAlt:
        patch.coverImageAlt !== undefined
          ? patch.coverImageAlt?.trim() || null
          : cur.coverImageAlt,
      sortOrder:
        patch.sortOrder !== undefined ? Number(patch.sortOrder) : cur.sortOrder,
      featured:
        patch.featured !== undefined ? (patch.featured ? 1 : 0) : cur.featured,
      status:
        patch.status !== undefined ? normalizeStatus(patch.status) : cur.status,
      seoTitle:
        patch.seoTitle !== undefined
          ? patch.seoTitle?.trim() || null
          : cur.seoTitle,
      seoDescription:
        patch.seoDescription !== undefined
          ? patch.seoDescription?.trim() || null
          : cur.seoDescription,
      seoKeywordsJson:
        patch.seoKeywords !== undefined
          ? JSON.stringify(
              patch.seoKeywords.map((k) => k.trim()).filter(Boolean).slice(0, 20)
            )
          : cur.seoKeywordsJson,
      canonicalUrl:
        patch.canonicalUrl !== undefined
          ? patch.canonicalUrl?.trim() || null
          : cur.canonicalUrl,
      ogImageUrl:
        patch.ogImageUrl !== undefined
          ? patch.ogImageUrl?.trim() || null
          : cur.ogImageUrl,
      robots:
        patch.robots !== undefined
          ? patch.robots.trim() || 'index, follow'
          : cur.robots,
      updatedAt: nowIso,
    })
    .where(eq(promptCategories.id, cur.id));

  const next = await db
    .select()
    .from(promptCategories)
    .where(eq(promptCategories.id, cur.id))
    .limit(1);
  return next[0] ? rowToCategoryDto(next[0]) : null;
}

export async function deletePromptCategory(
  d1: D1Database,
  idOrSlug: string
): Promise<boolean> {
  const db = drizzle(d1);
  const rows = await db
    .select({ id: promptCategories.id })
    .from(promptCategories)
    .where(
      or(
        eq(promptCategories.id, idOrSlug),
        eq(promptCategories.slug, idOrSlug.toLowerCase())
      )
    )
    .limit(1);
  if (!rows[0]) return false;
  await db.delete(promptCategories).where(eq(promptCategories.id, rows[0].id));
  return true;
}

export async function listCatalogPrompts(
  d1: D1Database | undefined,
  opts: {
    categoryIdOrSlug?: string;
    publicOnly?: boolean;
    status?: string;
    model?: string;
    search?: string;
    limit?: number;
  } = {}
): Promise<PromptCatalogItemDto[]> {
  if (!d1) return [];
  try {
    const db = drizzle(d1);
    const [catRows, promptRows] = await Promise.all([
      db
        .select({
          id: promptCategories.id,
          slug: promptCategories.slug,
          name: promptCategories.name,
          status: promptCategories.status,
        })
        .from(promptCategories),
      db
        .select()
        .from(promptCatalogItems)
        .orderBy(
          desc(promptCatalogItems.featured),
          desc(promptCatalogItems.copyCount),
          desc(promptCatalogItems.updatedAt)
        )
        .limit(500),
    ]);

    const catById = new Map(catRows.map((c) => [c.id, c]));
    let filterCategoryId: string | null = null;
    if (opts.categoryIdOrSlug && opts.categoryIdOrSlug !== 'all') {
      const matchedCat = catRows.find(
        (c) =>
          c.id === opts.categoryIdOrSlug ||
          c.slug === opts.categoryIdOrSlug!.toLowerCase()
      );
      if (!matchedCat) return [];
      filterCategoryId = matchedCat.id;
    }

    const q = (opts.search || '').trim().toLowerCase();
    const modelFilter = (opts.model || '').trim().toLowerCase();
    const statusFilter =
      opts.status && opts.status !== 'all' ? opts.status.toLowerCase() : null;

    return promptRows
      .filter((row) => {
        const parent = catById.get(row.categoryId);
        if (!parent) return false;
        if (opts.publicOnly && (row.status !== 'published' || parent.status !== 'published')) {
          return false;
        }
        if (statusFilter && row.status !== statusFilter) {
          return false;
        }
        if (filterCategoryId && row.categoryId !== filterCategoryId) {
          return false;
        }
        if (modelFilter && modelFilter !== 'all') {
          const models = safeJsonStringArray(row.modelTagsJson).map((m) =>
            m.toLowerCase()
          );
          if (!models.some((m) => m.includes(modelFilter))) return false;
        }
        if (q) {
          const hay = `${row.title} ${row.summary} ${row.promptText} ${parent.name}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice(0, Math.max(1, opts.limit ?? 300))
      .map((row) => {
        const parent = catById.get(row.categoryId);
        return rowToPromptDto(
          row,
          parent ? { slug: parent.slug, name: parent.name } : undefined
        );
      });
  } catch {
    return [];
  }
}

export async function getCatalogPromptByIdOrSlug(
  d1: D1Database | undefined,
  idOrSlug: string,
  opts: { publicOnly?: boolean } = {}
): Promise<{
  prompt: PromptCatalogItemDto;
  category: PromptCategoryDto;
} | null> {
  if (!d1) return null;
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(promptCatalogItems)
    .where(
      or(
        eq(promptCatalogItems.id, idOrSlug),
        eq(promptCatalogItems.slug, idOrSlug.toLowerCase())
      )
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (opts.publicOnly && row.status !== 'published') return null;

  const catRows = await db
    .select()
    .from(promptCategories)
    .where(eq(promptCategories.id, row.categoryId))
    .limit(1);
  const cat = catRows[0];
  if (!cat) return null;
  if (opts.publicOnly && cat.status !== 'published') return null;

  return {
    prompt: rowToPromptDto(row, { slug: cat.slug, name: cat.name }),
    category: rowToCategoryDto(cat),
  };
}

export async function createCatalogPrompt(
  d1: D1Database,
  input: PromptCatalogItemInput,
  actorId: string | null,
  sourceType: 'admin_ui' | 'mcp_agent' = 'admin_ui'
): Promise<PromptCatalogItemDto> {
  const db = drizzle(d1);
  const catRows = await db
    .select()
    .from(promptCategories)
    .where(
      or(
        eq(promptCategories.id, input.categoryId),
        eq(promptCategories.slug, input.categoryId.toLowerCase())
      )
    )
    .limit(1);
  const parent = catRows[0];
  if (!parent) {
    throw new Error(`Prompt category "${input.categoryId}" not found.`);
  }

  const title = input.title.trim().slice(0, 140);
  const promptText = input.promptText.trim();
  if (!title || !promptText) {
    throw new Error('Both prompt title and prompt text are required.');
  }

  const baseSlug = normalizeCatalogSlug(input.slug?.trim() || title);
  const id = crypto.randomUUID();
  let slug = baseSlug || `prompt-${id.slice(0, 6)}`;
  const conflict = await db
    .select({ id: promptCatalogItems.id })
    .from(promptCatalogItems)
    .where(eq(promptCatalogItems.slug, slug))
    .limit(1);
  if (conflict[0]) slug = `${slug}-${id.slice(0, 5)}`;

  const nowIso = new Date().toISOString();
  await db.insert(promptCatalogItems).values({
    id,
    categoryId: parent.id,
    slug,
    title,
    summary: (input.summary ?? '').trim().slice(0, 320),
    promptText,
    negativePrompt: (input.negativePrompt ?? '').trim().slice(0, 2000),
    modelTagsJson: JSON.stringify(
      (input.modelTags && input.modelTags.length > 0
        ? input.modelTags
        : ['ChatGPT', 'Gemini', 'Midjourney']
      )
        .map((m) => m.trim())
        .filter(Boolean)
        .slice(0, 12)
    ),
    aspectRatio: (input.aspectRatio ?? '3:4').trim().slice(0, 24) || '3:4',
    previewImageUrl: input.previewImageUrl?.trim() || null,
    previewImageAlt: input.previewImageAlt?.trim() || title,
    beforeImageUrl: input.beforeImageUrl?.trim() || null,
    usageNotes: (input.usageNotes ?? '').trim().slice(0, 800),
    copyCount: 0,
    featured: input.featured ? 1 : 0,
    status: normalizeStatus(input.status),
    seoTitle: input.seoTitle?.trim() || null,
    seoDescription: input.seoDescription?.trim() || null,
    seoKeywordsJson: JSON.stringify(
      (input.seoKeywords ?? []).map((k) => k.trim()).filter(Boolean).slice(0, 20)
    ),
    canonicalUrl: input.canonicalUrl?.trim() || null,
    ogImageUrl: input.ogImageUrl?.trim() || null,
    robots: input.robots?.trim() || 'index, follow',
    sourceType,
    createdBy: actorId,
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  const created = await db
    .select()
    .from(promptCatalogItems)
    .where(eq(promptCatalogItems.id, id))
    .limit(1);
  return rowToPromptDto(created[0], { slug: parent.slug, name: parent.name });
}

export async function updateCatalogPrompt(
  d1: D1Database,
  idOrSlug: string,
  patch: Partial<PromptCatalogItemInput>
): Promise<PromptCatalogItemDto | null> {
  const db = drizzle(d1);
  const existingRows = await db
    .select()
    .from(promptCatalogItems)
    .where(
      or(
        eq(promptCatalogItems.id, idOrSlug),
        eq(promptCatalogItems.slug, idOrSlug.toLowerCase())
      )
    )
    .limit(1);
  const cur = existingRows[0];
  if (!cur) return null;

  let nextCategoryId = cur.categoryId;
  if (patch.categoryId) {
    const catRows = await db
      .select({ id: promptCategories.id })
      .from(promptCategories)
      .where(
        or(
          eq(promptCategories.id, patch.categoryId),
          eq(promptCategories.slug, patch.categoryId.toLowerCase())
        )
      )
      .limit(1);
    if (!catRows[0]) {
      throw new Error(`Prompt category "${patch.categoryId}" not found.`);
    }
    nextCategoryId = catRows[0].id;
  }

  const nowIso = new Date().toISOString();
  await db
    .update(promptCatalogItems)
    .set({
      categoryId: nextCategoryId,
      slug:
        patch.slug !== undefined
          ? normalizeCatalogSlug(patch.slug) || cur.slug
          : cur.slug,
      title:
        patch.title !== undefined
          ? patch.title.trim().slice(0, 140) || cur.title
          : cur.title,
      summary:
        patch.summary !== undefined
          ? patch.summary.trim().slice(0, 320)
          : cur.summary,
      promptText:
        patch.promptText !== undefined
          ? patch.promptText.trim() || cur.promptText
          : cur.promptText,
      negativePrompt:
        patch.negativePrompt !== undefined
          ? patch.negativePrompt.trim().slice(0, 2000)
          : cur.negativePrompt,
      modelTagsJson:
        patch.modelTags !== undefined
          ? JSON.stringify(
              patch.modelTags.map((m) => m.trim()).filter(Boolean).slice(0, 12)
            )
          : cur.modelTagsJson,
      aspectRatio:
        patch.aspectRatio !== undefined
          ? patch.aspectRatio.trim().slice(0, 24) || cur.aspectRatio
          : cur.aspectRatio,
      previewImageUrl:
        patch.previewImageUrl !== undefined
          ? patch.previewImageUrl?.trim() || null
          : cur.previewImageUrl,
      previewImageAlt:
        patch.previewImageAlt !== undefined
          ? patch.previewImageAlt?.trim() || null
          : cur.previewImageAlt,
      beforeImageUrl:
        patch.beforeImageUrl !== undefined
          ? patch.beforeImageUrl?.trim() || null
          : cur.beforeImageUrl,
      usageNotes:
        patch.usageNotes !== undefined
          ? patch.usageNotes.trim().slice(0, 800)
          : cur.usageNotes,
      featured:
        patch.featured !== undefined ? (patch.featured ? 1 : 0) : cur.featured,
      status:
        patch.status !== undefined ? normalizeStatus(patch.status) : cur.status,
      seoTitle:
        patch.seoTitle !== undefined
          ? patch.seoTitle?.trim() || null
          : cur.seoTitle,
      seoDescription:
        patch.seoDescription !== undefined
          ? patch.seoDescription?.trim() || null
          : cur.seoDescription,
      seoKeywordsJson:
        patch.seoKeywords !== undefined
          ? JSON.stringify(
              patch.seoKeywords.map((k) => k.trim()).filter(Boolean).slice(0, 20)
            )
          : cur.seoKeywordsJson,
      canonicalUrl:
        patch.canonicalUrl !== undefined
          ? patch.canonicalUrl?.trim() || null
          : cur.canonicalUrl,
      ogImageUrl:
        patch.ogImageUrl !== undefined
          ? patch.ogImageUrl?.trim() || null
          : cur.ogImageUrl,
      robots:
        patch.robots !== undefined
          ? patch.robots.trim() || 'index, follow'
          : cur.robots,
      updatedAt: nowIso,
    })
    .where(eq(promptCatalogItems.id, cur.id));

  const updatedRows = await db
    .select()
    .from(promptCatalogItems)
    .where(eq(promptCatalogItems.id, cur.id))
    .limit(1);
  const catRows = await db
    .select({ slug: promptCategories.slug, name: promptCategories.name })
    .from(promptCategories)
    .where(eq(promptCategories.id, nextCategoryId))
    .limit(1);

  return rowToPromptDto(updatedRows[0], catRows[0]);
}

export async function deleteCatalogPrompt(
  d1: D1Database,
  idOrSlug: string
): Promise<boolean> {
  const db = drizzle(d1);
  const rows = await db
    .select({ id: promptCatalogItems.id })
    .from(promptCatalogItems)
    .where(
      or(
        eq(promptCatalogItems.id, idOrSlug),
        eq(promptCatalogItems.slug, idOrSlug.toLowerCase())
      )
    )
    .limit(1);
  if (!rows[0]) return false;
  await db
    .delete(promptCatalogItems)
    .where(eq(promptCatalogItems.id, rows[0].id));
  return true;
}

export async function incrementPromptCopyCount(
  d1: D1Database,
  idOrSlug: string
): Promise<number | null> {
  const db = drizzle(d1);
  const rows = await db
    .select({
      id: promptCatalogItems.id,
      copyCount: promptCatalogItems.copyCount,
    })
    .from(promptCatalogItems)
    .where(
      or(
        eq(promptCatalogItems.id, idOrSlug),
        eq(promptCatalogItems.slug, idOrSlug.toLowerCase())
      )
    )
    .limit(1);
  if (!rows[0]) return null;
  const nextCount = Number(rows[0].copyCount || 0) + 1;
  await db
    .update(promptCatalogItems)
    .set({ copyCount: nextCount })
    .where(eq(promptCatalogItems.id, rows[0].id));
  return nextCount;
}

export async function getCatalogSeoAudit(
  d1: D1Database | undefined
): Promise<CatalogSeoAuditSummaryDto> {
  const [cats, prompts] = await Promise.all([
    listPromptCategories(d1),
    listCatalogPrompts(d1),
  ]);

  const issues: CatalogSeoAuditSummaryDto['issues'] = [];

  for (const cat of cats) {
    const missing: string[] = [];
    if (!(cat.seoTitle || '').trim()) missing.push('seoTitle');
    if (!(cat.seoDescription || '').trim()) missing.push('seoDescription');
    if (!(cat.coverImageUrl || cat.ogImageUrl || '').trim()) missing.push('cover/OG image');
    if (cat.seoKeywords.length === 0) missing.push('seoKeywords');
    const score = Math.max(0, 100 - missing.length * 20);
    issues.push({
      kind: 'category',
      id: cat.id,
      slug: cat.slug,
      title: cat.name,
      status: cat.status,
      score,
      missingFields: missing,
    });
  }

  for (const p of prompts) {
    const missing: string[] = [];
    if (!(p.seoTitle || '').trim()) missing.push('seoTitle');
    if (!(p.seoDescription || '').trim()) missing.push('seoDescription');
    if (!(p.previewImageUrl || p.ogImageUrl || '').trim()) missing.push('preview/OG image');
    if (p.seoKeywords.length === 0) missing.push('seoKeywords');
    const score = Math.max(0, 100 - missing.length * 20);
    issues.push({
      kind: 'prompt',
      id: p.id,
      slug: p.slug,
      title: p.title,
      status: p.status,
      score,
      missingFields: missing,
    });
  }

  const overallScore =
    issues.length > 0
      ? Math.round(issues.reduce((sum, i) => sum + i.score, 0) / issues.length)
      : 100;

  return {
    overallScore,
    categoriesAudited: cats.length,
    promptsAudited: prompts.length,
    issues,
  };
}
