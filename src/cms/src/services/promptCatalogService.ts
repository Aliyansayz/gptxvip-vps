import { asc, desc, eq, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import {
  promptCatalogItems,
  promptCategories,
  promptPackItems,
  promptPacks,
} from '../db/schema';
import { isReservedCatalogSegment } from '../../../shared/catalogRouting';
import {
  normalizeCatalogSlug,
  type CatalogFaqItem,
  type CatalogModelVariant,
  type CatalogSeoAuditSummaryDto,
  type PromptCatalogItemDto,
  type PromptCatalogItemInput,
  type PromptCatalogPromptType,
  type PromptCategoryDto,
  type PromptCategoryInput,
  type PromptDifficulty,
  type PromptPackDto,
  type PromptPackInput,
  type PromptStatus,
} from '../../../shared/mediaAndCatalogContracts';
import {
  STARTER_CATEGORIES_V2,
  STARTER_PACKS_V2,
  type SeedCategoryV2,
} from './promptCatalogSeedV2';

function safeJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function safeJsonObjectArray<T>(raw: string | null | undefined): T[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function normalizeStatus(raw: unknown): PromptStatus {
  if (raw === 'draft' || raw === 'archived') return raw;
  return 'published';
}

const PROMPT_TYPES: PromptCatalogPromptType[] = [
  'identity-edit',
  'before-after',
  'style-transform',
  'commercial-output',
  'typographic-ad',
  'seasonal-event',
  'model-variant-set',
  'workflow-recipe',
  'prompt-pack',
  'visual-productivity',
];

function normalizePromptType(raw: unknown): PromptCatalogPromptType {
  return PROMPT_TYPES.includes(raw as PromptCatalogPromptType)
    ? (raw as PromptCatalogPromptType)
    : 'identity-edit';
}

function normalizeDifficulty(raw: unknown): PromptDifficulty {
  if (raw === 'beginner' || raw === 'advanced') return raw;
  return 'intermediate';
}

function normalizeStringList(raw: unknown, max = 24): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((value) => String(value ?? '').trim())
    .filter(Boolean)
    .slice(0, max);
}

function normalizeFaqItems(raw: unknown): CatalogFaqItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CatalogFaqItem[] = [];
  for (const item of raw) {
    const question = String((item as CatalogFaqItem)?.question ?? '')
      .trim()
      .slice(0, 240);
    const answer = String((item as CatalogFaqItem)?.answer ?? '')
      .trim()
      .slice(0, 1200);
    if (!question || !answer) continue;
    out.push({ question, answer });
    if (out.length >= 12) break;
  }
  return out;
}

function normalizeModelVariants(raw: unknown): CatalogModelVariant[] {
  if (!Array.isArray(raw)) return [];
  const out: CatalogModelVariant[] = [];
  for (const item of raw) {
    const variant = item as CatalogModelVariant;
    const modelSlug = String(variant?.modelSlug ?? '')
      .trim()
      .toLowerCase()
      .slice(0, 60);
    const promptText = String(variant?.promptText ?? '')
      .trim()
      .slice(0, 4000);
    if (!modelSlug || !promptText) continue;
    out.push({
      modelSlug,
      modelName:
        String(variant?.modelName ?? '')
          .trim()
          .slice(0, 80) || undefined,
      promptText,
      negativePrompt:
        String(variant?.negativePrompt ?? '')
          .trim()
          .slice(0, 2000) || undefined,
      aspectRatio:
        String(variant?.aspectRatio ?? '')
          .trim()
          .slice(0, 24) || undefined,
      notes:
        String(variant?.notes ?? '')
          .trim()
          .slice(0, 400) || undefined,
    });
    if (out.length >= 12) break;
  }
  return out;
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
    promptType: normalizePromptType(row.promptType),
    difficulty: normalizeDifficulty(row.difficulty),
    requiresUpload: Boolean(row.requiresUpload),
    testedAt: row.testedAt ?? null,
    testedModelVersion: row.testedModelVersion || '',
    authorName: row.authorName || 'GPTX Editorial Team',
    inputRequirements: row.inputRequirements || '',
    faq: safeJsonObjectArray<CatalogFaqItem>(row.faqJson),
    modelVariants: safeJsonObjectArray<CatalogModelVariant>(row.modelVariantsJson),
    useCaseTags: safeJsonStringArray(row.useCaseTagsJson),
    styleTags: safeJsonStringArray(row.styleTagsJson),
    subjectTags: safeJsonStringArray(row.subjectTagsJson),
    occasionTags: safeJsonStringArray(row.occasionTagsJson),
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
  coverImageUrl: string;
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
    previewImageUrl: string;
    usageNotes: string;
    featured: boolean;
    seoTitle: string;
    seoDescription: string;
  }>;
}> = [
  {
    slug: 'ecommerce-product-photography',
    name: 'E-Commerce & Product Photography',
    description:
      'High-converting studio product heroes, luxury skincare podiums, crisp softbox packshots, and dramatic macro lighting prompts built for online stores.',
    badgeText: 'E-Commerce & Ads',
    accentColor: '#d8ff38',
    coverImageUrl: '/media/gallery/catalog/ecommerce-product-photography/luxury-skincare-marble-hero.webp',
    sortOrder: 1,
    featured: true,
    seoTitle: 'E-Commerce & Product Photography AI Prompts | GPTX.VIP',
    seoDescription:
      'Copy studio-grade AI product photography prompts for Shopify, Amazon, skincare, footwear, and commercial ad campaigns.',
    seoKeywords: ['ecommerce product photography prompt', 'ai product photo prompt', 'studio packshot prompt', 'nano banana product prompt'],
    prompts: [
      {
        slug: 'luxury-skincare-marble-hero',
        title: 'Luxury Skincare Travertine Podium',
        summary: 'Editorial serum bottle on warm limestone with dappled botanical shadows.',
        promptText:
          'Place the exact product from the reference photo centered on a honed cream travertine stone plinth. Soft late-afternoon sunlight casts delicate palm leaf shadows across a warm sand plaster backdrop. Subtle water condensation droplets on the bottle glass, tack-sharp label typography preserved identically, commercial beauty campaign shot on Hasselblad medium format f/5.6.',
        negativePrompt: 'warped label text, distorted bottle cap, harsh flash glare, cheap plastic background, watermark',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini', 'Flux'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/ecommerce-product-photography/luxury-skincare-marble-hero.webp',
        usageNotes: 'Upload a clean cutout or phone photo of your product; keep label intact.',
        featured: true,
        seoTitle: 'Luxury Skincare Marble Podium AI Prompt',
        seoDescription: 'Turn any phone product snap into an editorial travertine skincare campaign photo.',
      },
      {
        slug: 'minimal-sneaker-floating-studio',
        title: 'Floating Sneaker Kinetic Studio Shot',
        summary: 'Dynamic suspended footwear hero with crisp rim lighting and soft ground shadow.',
        promptText:
          'Preserve every stitch, logo, sole tread, and colorway from the reference product photo. Suspend the sneaker at a dynamic 22-degree angle against a seamless cool concrete-gray cyclorama backdrop. Dual crisp strip softbox rim lights sculpt the leather and mesh textures, floating grounded shadow far below, Nike-grade commercial e-commerce key visual.',
        negativePrompt: 'extra laces, melted logo, crooked sole, cluttered props, low-res noise',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini', 'Midjourney'],
        aspectRatio: '1:1',
        previewImageUrl: '/media/gallery/catalog/ecommerce-product-photography/minimal-sneaker-floating-studio.webp',
        usageNotes: 'Great for Shopify product cards, Meta ad carousels, and hero banners.',
        featured: true,
        seoTitle: 'Floating Sneaker Commercial AI Prompt',
        seoDescription: 'Create kinetic suspended sneaker studio shots ready for e-commerce ads.',
      },
      {
        slug: 'matte-ceramic-bottle-shadow-play',
        title: 'Architectural Sunlight Packshot',
        summary: 'High-contrast diagonal window shadows framing clean minimalist packaging.',
        promptText:
          'Keep exact product shape, color, and printed label sharp and faithful to the reference image. Stage on a matte off-white plaster surface beside a thin geometric shadow bar cast by bright morning window light. Minimal editorial Scandinavian e-commerce aesthetic, subtle natural color bounce, ultra-clean commercial photography with generous negative space for ad copy.',
        negativePrompt: 'busy background, unreadable label, oversaturated tint, floating artifacts',
        modelTags: ['Nano Banana', 'Gemini', 'ChatGPT'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/ecommerce-product-photography/matte-ceramic-bottle-shadow-play.webp',
        usageNotes: 'Ideal for paid social creative because negative space fits headlines cleanly.',
        featured: false,
        seoTitle: 'Minimalist Architectural Product Packshot Prompt',
        seoDescription: 'Clean sunlight-and-shadow packshot prompt with headline space for paid ads.',
      },
      {
        slug: 'watch-macro-dramatic-rim-light',
        title: 'Obsidian Macro Luxury Product Hero',
        summary: 'Moody dark slate stage with precision specular highlights for premium goods.',
        promptText:
          'Maintain exact industrial design, materials, and branding from the uploaded product photo. Position on brushed black obsidian slate under controlled overhead spotlighting and a razor-thin warm amber rim edge light. Fine micro-texture detail on metal and glass surfaces, shallow macro depth of field, flagship luxury e-commerce hero photography.',
        negativePrompt: 'dust specs, muddy shadows, bent geometry, fake lens flares, watermark',
        modelTags: ['Nano Banana', 'Midjourney', 'Flux', 'Gemini'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/ecommerce-product-photography/watch-macro-dramatic-rim-light.webp',
        usageNotes: 'Best for watches, headphones, fragrance bottles, and dark-mode store themes.',
        featured: true,
        seoTitle: 'Dark Luxury Macro Product Hero AI Prompt',
        seoDescription: 'Shoot dramatic obsidian-slate luxury product imagery with AI precision lighting.',
      },
    ],
  },
  {
    slug: 'food-culinary-photography',
    name: 'Food & Culinary Photography',
    description:
      'Appetizing menu photography, steam-lit editorial bowls, sunlit café overheads, and moody restaurant lighting prompts that drive clicks and orders.',
    badgeText: 'Food & Menu',
    accentColor: '#fb923c',
    coverImageUrl: '/media/gallery/catalog/food-culinary-photography/artisan-ramen-steam-editorial.webp',
    sortOrder: 2,
    featured: true,
    seoTitle: 'Food & Culinary Photography AI Prompts | GPTX.VIP',
    seoDescription:
      'Generate mouth-watering restaurant menus, café flat-lays, and delivery app photos with curated AI food prompts.',
    seoKeywords: ['ai food photography prompt', 'restaurant menu photo prompt', 'nano banana food prompt', 'culinary flatlay ai prompt'],
    prompts: [
      {
        slug: 'artisan-ramen-steam-editorial',
        title: 'Steaming Artisan Bowl Backlit Editorial',
        summary: 'Rich broth gloss, delicate rising steam wisps, and warm dark-wood bistro bokeh.',
        promptText:
          'Transform the reference dish photo into a mouth-watering editorial culinary photograph. Served in a handcrafted matte stoneware bowl on a weathered walnut table, warm backlit window light illuminates delicate rising steam wisps and glossy rich surface oil highlights. Subtle shallow depth of field (85mm f/2.0), authentic natural garnish textures, zero plastic shine.',
        negativePrompt: 'plastic wax food, burnt highlights, artificial neon tint, extra utensils, watermark',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini', 'Midjourney'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/food-culinary-photography/artisan-ramen-steam-editorial.webp',
        usageNotes: 'Upload a basic overhead phone photo of your dish to elevate it for menus.',
        featured: true,
        seoTitle: 'Steaming Artisan Bowl Food Photography Prompt',
        seoDescription: 'Turn restaurant dish snaps into backlit steam-lit editorial menu photos.',
      },
      {
        slug: 'matcha-latte-sunlit-cafe-overhead',
        title: 'Sunlit Café Marble Flat-Lay',
        summary: 'Crisp overhead morning shadows across iced drinks, linen napkins, and pastries.',
        promptText:
          'Keep the exact beverage or plated item from the reference image intact. Compose a clean 90-degree flat-lay on a veined Carrara marble café table next to a crinkled ivory linen napkin and subtle ceramic saucer. Bright crisp morning sunlight casts soft diagonal glass caustics, airy modern specialty-coffee editorial aesthetic, natural vibrant food colors.',
        negativePrompt: 'messy crumbs, dull gray cast, distorted cups, oversaturated green, text',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/food-culinary-photography/matcha-latte-sunlit-cafe-overhead.webp',
        usageNotes: 'Perfect for cafés, bakeries, delivery apps, and Instagram Reels covers.',
        featured: true,
        seoTitle: 'Sunlit Café Marble Flat-Lay AI Prompt',
        seoDescription: 'Airy overhead café flat-lay prompt with natural glass shadows and linen styling.',
      },
      {
        slug: 'woodfired-sourdough-pizza-rustic',
        title: 'Rustic Wood-Fired Hero Close-Up',
        summary: 'Blistered crust texture, melted pull detail, and warm trattoria ambience.',
        promptText:
          'Enhance the uploaded food photo into a rich rustic culinary hero shot on dark charred oak board dusted lightly with flour. Warm directional side-light emphasizes blistered artisan crust bubbles, glistening melted cheese, and fresh basil leaf veins. Authentic 35mm food magazine grain, cozy dim restaurant background bokeh, appetizing natural warmth.',
        negativePrompt: 'raw dough look, artificial grease glare, deformed hands, watermark',
        modelTags: ['Nano Banana', 'Flux', 'Gemini', 'ChatGPT'],
        aspectRatio: '3:4',
        previewImageUrl: '/media/gallery/catalog/food-culinary-photography/woodfired-sourdough-pizza-rustic.webp',
        usageNotes: 'Keep lighting warm and directional to preserve appetizing crust crispness.',
        featured: false,
        seoTitle: 'Rustic Wood-Fired Food Hero AI Prompt',
        seoDescription: 'Dramatic side-lit artisan pizza and rustic bakery photography prompt.',
      },
      {
        slug: 'gourmet-berry-tart-dark-moody',
        title: 'Chiaroscuro Patisserie Dessert Shot',
        summary: 'Velvety dark slate background with crisp jewel-like highlights on fresh fruit.',
        promptText:
          'Stage the exact dessert or plated dish from the reference photo on handmade dark charcoal ceramic plate atop aged linen. Chiaroscuro soft side-window light carves crisp highlights along glossy glazes, powdered sugar dusting, and delicate berry skin while shadows fall smoothly into deep charcoal. Kinfolk & Bon Appétit editorial food photography.',
        negativePrompt: 'flat flash lighting, plastic icing, muddy blacks, clipped whites',
        modelTags: ['Nano Banana', 'Midjourney', 'Gemini'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/food-culinary-photography/gourmet-berry-tart-dark-moody.webp',
        usageNotes: 'Works especially well for bakeries, chocolatiers, and fine-dining tasting menus.',
        featured: true,
        seoTitle: 'Dark Moody Patisserie Dessert AI Prompt',
        seoDescription: 'Magazine-grade chiaroscuro dessert photography prompt for bakeries & chefs.',
      },
    ],
  },
  {
    slug: 'cinematic-portraits',
    name: 'Cinematic Film Portraits',
    description:
      'Dramatic 35mm movie stills, teal-and-amber grading, anamorphic bokeh, and identity-preserving portrait prompts.',
    badgeText: 'Cinema & Lighting',
    accentColor: '#2dd4bf',
    coverImageUrl: '/media/gallery/catalog/cinematic-portraits/anamorphic-rain-neon-portrait.webp',
    sortOrder: 3,
    featured: true,
    seoTitle: 'Cinematic AI Photo Editing Prompts — Film Looks | GPTX.VIP',
    seoDescription:
      'Copy battle-tested cinematic 35mm film portrait prompts with identity preservation for ChatGPT, Gemini, Nano Banana, and Midjourney.',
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
        previewImageUrl: '/media/gallery/catalog/cinematic-portraits/anamorphic-rain-neon-portrait.webp',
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
          'Keep the exact face and likeness from the uploaded photo unchanged. Place the subject on a sunlit limestone cliff overlooking the ocean twenty minutes before sunset. Warm backlit golden rim light catches stray hair, soft Kodak Portra 400 color palette, gentle halation around highlights, shallow depth of field, candid editorial portrait aesthetic.',
        negativePrompt: 'artificial studio backdrop, oversaturated orange skin, plastic skin',
        modelTags: ['ChatGPT', 'Gemini', 'Nano Banana'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/cinematic-portraits/golden-hour-coastal-35mm.webp',
        usageNotes: 'Works best with daytime casual portraits; crop 4:5 for Instagram.',
        featured: false,
        seoTitle: 'Golden Hour Coastal 35mm Film Prompt',
        seoDescription: 'Portra 400 coastal golden hour portrait prompt for Gemini & ChatGPT image editing.',
      },
      {
        slug: 'crimson-alley-noir-portrait',
        title: 'Tungsten Diner Window Film Still',
        summary: 'Warm diner interior glow framing a candid cinematic three-quarter portrait.',
        promptText:
          'Preserve exact likeness, hairline, and expression from the reference photograph. Candid portrait photographed through a slightly damp diner window at dusk, warm tungsten practical lamps inside balancing cool blue evening twilight outside. Authentic Cinestill 800T halation, fine film grain, effortless cinema storytelling framing.',
        negativePrompt: 'harsh beauty filter, fake bokeh ovals, extra fingers, watermark',
        modelTags: ['Nano Banana', 'Gemini', 'Midjourney'],
        aspectRatio: '3:4',
        previewImageUrl: '/media/gallery/catalog/cinematic-portraits/crimson-alley-noir-portrait.webp',
        usageNotes: 'Great for personal brand storytelling and music/editorial cover frames.',
        featured: false,
        seoTitle: 'Tungsten Window Film Portrait AI Prompt',
        seoDescription: 'Cinestill 800T candid evening window portrait prompt with identity preservation.',
      },
      {
        slug: 'moonlit-rooftop-city-bokeh',
        title: 'Twilight Editorial Street Portrait',
        summary: 'Crisp blue-hour skyline depth with natural directional key fill.',
        promptText:
          'Keep exact facial bone structure and identity identical to the uploaded portrait. Frame the subject waist-up on an elevated city terrace during deep blue hour twilight. Distant warm apartment lights melt into creamy 85mm f/1.4 bokeh while soft overcast sky provides clean natural facial wrap lighting. True-to-life film contrast and skin pores.',
        negativePrompt: 'airbrushed skin, neon vomit, distorted skyline, watermark',
        modelTags: ['Nano Banana', 'ChatGPT', 'Flux', 'Gemini'],
        aspectRatio: '3:4',
        previewImageUrl: '/media/gallery/catalog/cinematic-portraits/moonlit-rooftop-city-bokeh.webp',
        usageNotes: 'Balanced editorial alternative to heavily stylized neon portraits.',
        featured: true,
        seoTitle: 'Blue Hour City Terrace Portrait AI Prompt',
        seoDescription: 'Clean blue-hour skyline editorial portrait prompt for Gemini & ChatGPT.',
      },
    ],
  },
  {
    slug: 'editorial-fashion-luxury',
    name: 'Brand, Packaging & Editorial Design',
    description:
      'High-fashion magazine layouts, cohesive brand identity mockups, minimalist packaging shoots, and print-ready campaign concepts.',
    badgeText: 'Brand & Editorial',
    accentColor: '#38bdf8',
    coverImageUrl: '/media/gallery/catalog/editorial-fashion-luxury/minimalist-milan-courtyard-trench.webp',
    sortOrder: 4,
    featured: true,
    seoTitle: 'Brand Design, Packaging & Editorial AI Prompts | GPTX.VIP',
    seoDescription:
      'Curated luxury packaging, magazine lookbook, and brand identity mockup prompts for ChatGPT, Nano Banana, and Flux.',
    seoKeywords: ['brand design ai prompt', 'packaging mockup prompt', 'editorial fashion photo prompt'],
    prompts: [
      {
        slug: 'minimalist-milan-courtyard-trench',
        title: 'Luxury Brand Lookbook Campaign',
        summary: 'Minimalist architectural tailoring, warm stone geometry, and tactile print sheen.',
        promptText:
          'Maintain strict fidelity to the uploaded reference product or subject. Stage inside a sunlit travertine architectural courtyard in Milan with crisp midday diagonal shadows across cream limestone. Shot on medium-format Hasselblad 80mm lens, refined muted warm tones, editorial lookbook balance with authentic material weave and paper texture.',
        negativePrompt: 'cheap sheen, cluttered tourists, blurry typography, distorted edges',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini', 'Flux'],
        aspectRatio: '3:4',
        previewImageUrl: '/media/gallery/catalog/editorial-fashion-luxury/minimalist-milan-courtyard-trench.webp',
        usageNotes: 'Ideal for brand launch decks, campaign moodboards, and lookbooks.',
        featured: true,
        seoTitle: 'Milan Courtyard Brand Lookbook AI Prompt',
        seoDescription: 'Medium-format architectural lookbook and brand campaign prompt.',
      },
      {
        slug: 'monochrome-paris-cafe-grain',
        title: 'Editorial Print & Identity Mockup',
        summary: 'High-contrast stationery, embossed packaging, and timeless monochrome styling.',
        promptText:
          'Preserve exact brand colors and typography from the reference artwork. Present the printed packaging, embossed business card, and tote layout neatly styled on a cool honed concrete tabletop with soft directional studio daylight. Crisp paper fiber grain, realistic contact shadows, studio-grade Behance brand identity presentation.',
        negativePrompt: 'bent paper, unreadable font, gaudy gradient, watermark',
        modelTags: ['Nano Banana', 'ChatGPT', 'Midjourney'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/editorial-fashion-luxury/monochrome-paris-cafe-grain.webp',
        usageNotes: 'Use to turn flat logo PNGs into realistic portfolio case-study mockups.',
        featured: false,
        seoTitle: 'Brand Identity & Print Mockup AI Prompt',
        seoDescription: 'Present logos and packaging on honed concrete with realistic contact shadows.',
      },
      {
        slug: 'minimal-packaging-brand-identity',
        title: 'Tactile Coffee & Retail Packaging Set',
        summary: 'Cohesive matte pouch, label, and rigid box lineup in studio light.',
        promptText:
          'Build a cohesive minimalist retail packaging showcase featuring the uploaded logo or label cleanly embossed onto matte recycled paper pouches and a rigid magnetic box. Arrange at gentle asymmetric depth on a soft warm beige pedestal, diffused overhead softbox light, crisp kerning, high-fashion D2C branding photography.',
        negativePrompt: 'floating boxes, garbled text, neon glare, low-res shadows',
        modelTags: ['Nano Banana', 'Gemini', 'Flux'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/editorial-fashion-luxury/minimal-packaging-brand-identity.webp',
        usageNotes: 'Pair with a crisp transparent logo image for best typography retention.',
        featured: true,
        seoTitle: 'Minimalist Retail Packaging Lineup AI Prompt',
        seoDescription: 'Create D2C packaging box and pouch sets with crisp embossed branding.',
      },
      {
        slug: 'editorial-magazine-brand-system',
        title: 'Flagship Campaign Poster & Collateral',
        summary: 'Bold grid-aligned brand poster and outdoor editorial art direction.',
        promptText:
          'Elevate the reference concept into a museum-grade editorial design poster framed cleanly in natural daylight on a textured gallery wall. Swiss modernist typographic hierarchy, balanced breathing room, subtle paper ripple reflection behind thin glass, curated studio branding showcase photography.',
        negativePrompt: 'cluttered stickers, crooked frame, harsh flash hotspot, watermark',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini', 'Midjourney'],
        aspectRatio: '3:4',
        previewImageUrl: '/media/gallery/catalog/editorial-fashion-luxury/editorial-magazine-brand-system.webp',
        usageNotes: 'Great for agency pitch decks, portfolio headers, and launch teasers.',
        featured: false,
        seoTitle: 'Editorial Brand Poster Showcase AI Prompt',
        seoDescription: 'Frame brand posters and Swiss-grid layouts in authentic gallery light.',
      },
    ],
  },
  {
    slug: 'studio-headshots-lighting',
    name: 'Executive Studio Headshots',
    description:
      'Clean key-light studio portraits, matte dark slate backdrops, founder LinkedIn upgrades, and crisp catchlights.',
    badgeText: 'Founders & Teams',
    accentColor: '#34d399',
    coverImageUrl: '/media/gallery/catalog/studio-headshots-lighting/rembrandt-charcoal-founder-portrait.webp',
    sortOrder: 5,
    featured: false,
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
        previewImageUrl: '/media/gallery/catalog/studio-headshots-lighting/rembrandt-charcoal-founder-portrait.webp',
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
        previewImageUrl: '/media/gallery/catalog/studio-headshots-lighting/sunlit-loft-architect-portrait.webp',
        usageNotes: 'Balanced, approachable alternative to dark-backdrop studio headshots.',
        featured: false,
        seoTitle: 'Daylight Loft Executive Portrait Prompt',
        seoDescription: 'Natural north-window environmental headshot prompt for founders and creatives.',
      },
      {
        slug: 'crisp-editorial-beauty-closeup',
        title: 'Clean High-Key Magazine Close-Up',
        summary: 'Airy alabaster backdrop with feathered beauty-dish skin rendering.',
        promptText:
          'Preserve authentic facial identity, freckles, and natural expression from the uploaded portrait. High-key editorial close-up against a clean warm off-white seamless paper backdrop. Feathered large softbox key light creating luminous eye catchlights, natural lip and skin texture, shot on 85mm medium format.',
        negativePrompt: 'overexposed forehead, waxy smoothing, deformed ears, watermark',
        modelTags: ['Nano Banana', 'Gemini', 'ChatGPT'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/studio-headshots-lighting/crisp-editorial-beauty-closeup.webp',
        usageNotes: 'Ideal for press kits, keynote bios, and personal brand hero headers.',
        featured: false,
        seoTitle: 'High-Key Editorial Headshot AI Prompt',
        seoDescription: 'Clean off-white magazine headshot prompt preserving natural skin detail.',
      },
      {
        slug: 'monochrome-creative-director-headshot',
        title: 'Silver-Gelatin B&W Director Portrait',
        summary: 'Timeless crisp monochrome contrast with expressive side-window falloff.',
        promptText:
          'Keep exact likeness and bone structure faithful to reference photo. Black-and-white editorial studio portrait inspired by classic Leica Monochrom silver-gelatin prints. Directional single-window side light, rich deep blacks and crisp midtone separation, subtle organic film grain, confident natural posture.',
        negativePrompt: 'color tint, flat gray shadows, airbrushed plastic skin',
        modelTags: ['Nano Banana', 'ChatGPT', 'Midjourney'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/studio-headshots-lighting/monochrome-creative-director-headshot.webp',
        usageNotes: 'Stands out cleanly in LinkedIn feeds and author byline avatars.',
        featured: false,
        seoTitle: 'B&W Creative Director Portrait AI Prompt',
        seoDescription: 'Classic Leica Monochrom style black-and-white founder portrait prompt.',
      },
    ],
  },
  {
    slug: 'digital-art-stylized-edits',
    name: 'Creative Visuals, 3D & Art',
    description:
      'Surreal visual concepts, miniature isometric worlds, archival graphite studies, and painterly editorial art transforms.',
    badgeText: 'Creative Transforms',
    accentColor: '#a78bfa',
    coverImageUrl: '/media/gallery/catalog/digital-art-stylized-edits/archival-graphite-crosshatch-sketch.webp',
    sortOrder: 6,
    featured: false,
    seoTitle: 'Creative Visuals, 3D & AI Art Prompts | GPTX.VIP',
    seoDescription:
      'Transform ideas and photos into surreal campaign visuals, isometric 3D scenes, watercolors, and editorial illustrations.',
    seoKeywords: ['creative visual ai prompt', '3d isometric prompt', 'watercolor portrait prompt'],
    prompts: [
      {
        slug: 'archival-graphite-crosshatch-sketch',
        title: 'Moleskine Graphite Crosshatch Study',
        summary: 'Expressive fine pencil hatching on textured cotton rag sketchbook paper.',
        promptText:
          'Translate the exact likeness and expression of the reference subject into a finely observed graphite pencil study on cold-pressed ivory cotton sketchbook paper. Crisp anatomical contour lines, diagonal tonal crosshatching along cheekbones and collar, delicate smudged shadows, subtle eraser highlights in the eyes.',
        negativePrompt: 'photorealistic skin, bright digital gradients, messy scribbles',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini', 'Midjourney'],
        aspectRatio: '3:4',
        previewImageUrl: '/media/gallery/catalog/digital-art-stylized-edits/archival-graphite-crosshatch-sketch.webp',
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
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/digital-art-stylized-edits/botanical-gouache-watercolor-spread.webp',
        usageNotes: 'Ideal for editorial hero artwork, prints, and gift portraits.',
        featured: true,
        seoTitle: 'Watercolor & Fountain Ink AI Edit Prompt',
        seoDescription: 'Transform any portrait into a textured Arches paper watercolor and ink illustration.',
      },
      {
        slug: 'isometric-miniature-world-render',
        title: 'Tilt-Shift Miniature 3D Diorama',
        summary: 'Crisp tactile matte-clay architectural diorama with warm soft studio bounce.',
        promptText:
          'Reimagine the uploaded subject or concept as a meticulously crafted miniature 3D isometric diorama resting on a clean matte off-white studio surface. Tactile clay, brushed wood, and frosted glass micro-materials, soft global illumination, subtle tilt-shift lens blur on extreme edges, playful high-craft editorial render.',
        negativePrompt: 'noisy reflections, broken geometry, muddy colors, text watermark',
        modelTags: ['Nano Banana', 'Midjourney', 'Flux', 'Gemini'],
        aspectRatio: '1:1',
        previewImageUrl: '/media/gallery/catalog/digital-art-stylized-edits/isometric-miniature-world-render.webp',
        usageNotes: 'Eye-catching for landing page feature illustrations and social posts.',
        featured: true,
        seoTitle: 'Miniature 3D Diorama AI Render Prompt',
        seoDescription: 'Create crisp tactile tilt-shift 3D diorama visuals for campaigns and blogs.',
      },
      {
        slug: 'surreal-chrome-glass-sculpture',
        title: 'Iridescent Glass & Chrome Key Visual',
        summary: 'Sculptural translucent refraction art ideal for tech launches and album covers.',
        promptText:
          'Design a crisp minimalist surrealist key visual combining refractive clear frosted glass forms and liquid brushed chrome curves suspended over a matte slate horizon. Controlled soft rim reflections, natural optical caustics cast below, ultra-clean gallery lighting, bold editorial art direction.',
        negativePrompt: 'chaotic clutter, cheap rainbow flare, low-res banding, watermark',
        modelTags: ['Nano Banana', 'Flux', 'Midjourney', 'Gemini'],
        aspectRatio: '4:5',
        previewImageUrl: '/media/gallery/catalog/digital-art-stylized-edits/surreal-chrome-glass-sculpture.webp',
        usageNotes: 'Works great for SaaS hero art, product launch teasers, and posters.',
        featured: false,
        seoTitle: 'Surreal Chrome & Glass Key Visual Prompt',
        seoDescription: 'Minimalist refractive glass and chrome 3D editorial key visual prompt.',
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
  packsCreated: number;
}> {
  const db = drizzle(d1);
  if (options.onlyIfEmpty) {
    const existing = await db
      .select({ id: promptCategories.id })
      .from(promptCategories)
      .limit(1);
    if (existing[0]) {
      return {
        seeded: false,
        categoriesCreated: 0,
        promptsCreated: 0,
        packsCreated: 0,
      };
    }
  }

  let categoriesCreated = 0;
  let promptsCreated = 0;
  let packsCreated = 0;
  const nowIso = new Date().toISOString();
  const seedCategories: SeedCategoryV2[] = [
    ...STARTER_CATEGORIES,
    ...STARTER_CATEGORIES_V2,
  ];

  for (const catSpec of seedCategories) {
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
        coverImageUrl: catSpec.coverImageUrl,
        coverImageAlt: catSpec.name,
        sortOrder: catSpec.sortOrder,
        featured: catSpec.featured ? 1 : 0,
        status: 'published',
        seoTitle: catSpec.seoTitle,
        seoDescription: catSpec.seoDescription,
        seoKeywordsJson: JSON.stringify(catSpec.seoKeywords),
        canonicalUrl: null,
        ogImageUrl: catSpec.coverImageUrl,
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
        previewImageUrl: pSpec.previewImageUrl ?? null,
        previewImageAlt: pSpec.title,
        beforeImageUrl: null,
        usageNotes: pSpec.usageNotes,
        promptType: normalizePromptType(pSpec.promptType),
        difficulty: normalizeDifficulty(pSpec.difficulty),
        requiresUpload: pSpec.requiresUpload === false ? 0 : 1,
        testedAt: null,
        testedModelVersion: (pSpec.testedModelVersion ?? '').trim().slice(0, 120),
        authorName:
          (pSpec.authorName ?? '').trim().slice(0, 120) ||
          'GPTX Editorial Team',
        inputRequirements: (pSpec.inputRequirements ?? '').trim().slice(0, 600),
        faqJson: JSON.stringify(normalizeFaqItems(pSpec.faq)),
        modelVariantsJson: JSON.stringify(
          normalizeModelVariants(pSpec.modelVariants)
        ),
        useCaseTagsJson: JSON.stringify(
          normalizeStringList(pSpec.useCaseTags)
        ),
        styleTagsJson: JSON.stringify(normalizeStringList(pSpec.styleTags)),
        subjectTagsJson: JSON.stringify(
          normalizeStringList(pSpec.subjectTags)
        ),
        occasionTagsJson: JSON.stringify(
          normalizeStringList(pSpec.occasionTags)
        ),
        copyCount: 0,
        featured: pSpec.featured ? 1 : 0,
        status: 'published',
        seoTitle: pSpec.seoTitle,
        seoDescription: pSpec.seoDescription,
        seoKeywordsJson: JSON.stringify(catSpec.seoKeywords),
        canonicalUrl: null,
        ogImageUrl: pSpec.previewImageUrl ?? null,
        robots: 'index, follow',
        sourceType: 'app_builtin',
        createdBy: actorId,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      promptsCreated += 1;
    }
  }

  for (const packSpec of STARTER_PACKS_V2) {
    const existingPack = await db
      .select({ id: promptPacks.id })
      .from(promptPacks)
      .where(eq(promptPacks.slug, packSpec.slug))
      .limit(1);

    let packId = existingPack[0]?.id;
    if (!packId) {
      packId = crypto.randomUUID();
      await db.insert(promptPacks).values({
        id: packId,
        slug: packSpec.slug,
        title: packSpec.title,
        summary: packSpec.summary,
        description: packSpec.description,
        coverImageUrl: packSpec.coverImageUrl ?? null,
        coverImageAlt: packSpec.title,
        badgeText: packSpec.badgeText,
        accentColor: packSpec.accentColor,
        status: 'published',
        featured: packSpec.featured ? 1 : 0,
        sortOrder: packSpec.sortOrder,
        seoTitle: packSpec.seoTitle,
        seoDescription: packSpec.seoDescription,
        seoKeywordsJson: JSON.stringify(packSpec.seoKeywords),
        canonicalUrl: null,
        ogImageUrl: packSpec.coverImageUrl ?? null,
        robots: 'index, follow',
        sourceType: 'app_builtin',
        createdBy: actorId,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      packsCreated += 1;
    }

    const existingLinks = await db
      .select({ promptId: promptPackItems.promptId })
      .from(promptPackItems)
      .where(eq(promptPackItems.packId, packId));
    const linkedPromptIds = new Set(existingLinks.map((link) => link.promptId));

    for (let index = 0; index < packSpec.promptSlugs.length; index += 1) {
      const promptSlug = packSpec.promptSlugs[index];
      const promptRow = await db
        .select({ id: promptCatalogItems.id })
        .from(promptCatalogItems)
        .where(eq(promptCatalogItems.slug, promptSlug))
        .limit(1);
      const promptId = promptRow[0]?.id;
      if (!promptId || linkedPromptIds.has(promptId)) continue;
      await db.insert(promptPackItems).values({
        id: crypto.randomUUID(),
        packId,
        promptId,
        sortOrder: index,
        createdAt: nowIso,
      });
      linkedPromptIds.add(promptId);
    }
  }

  return {
    seeded:
      categoriesCreated > 0 || promptsCreated > 0 || packsCreated > 0,
    categoriesCreated,
    promptsCreated,
    packsCreated,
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
        .orderBy(
          // Newest catalog libraries first, oldest last. sortOrder stays as a
          // stable tiebreaker for libraries seeded in the same batch.
          desc(promptCategories.createdAt),
          asc(promptCategories.sortOrder),
          asc(promptCategories.name)
        ),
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
  if (isReservedCatalogSegment(baseSlug)) {
    throw new Error(
      `"${baseSlug}" is reserved for catalog hub routes. Choose a different category slug.`
    );
  }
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
  if (nextSlug !== cur.slug && isReservedCatalogSegment(nextSlug)) {
    throw new Error(
      `"${nextSlug}" is reserved for catalog hub routes. Choose a different category slug.`
    );
  }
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
          // Newest prompts first, oldest last. The remaining keys keep the
          // order stable when items share the same creation timestamp.
          desc(promptCatalogItems.createdAt),
          desc(promptCatalogItems.featured),
          desc(promptCatalogItems.copyCount),
          desc(promptCatalogItems.updatedAt),
          asc(promptCatalogItems.title)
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
    promptType: normalizePromptType(input.promptType),
    difficulty: normalizeDifficulty(input.difficulty),
    requiresUpload: input.requiresUpload === false ? 0 : 1,
    testedAt: input.testedAt?.trim() || null,
    testedModelVersion: (input.testedModelVersion ?? '').trim().slice(0, 120),
    authorName:
      (input.authorName ?? '').trim().slice(0, 120) || 'GPTX Editorial Team',
    inputRequirements: (input.inputRequirements ?? '').trim().slice(0, 600),
    faqJson: JSON.stringify(normalizeFaqItems(input.faq)),
    modelVariantsJson: JSON.stringify(
      normalizeModelVariants(input.modelVariants)
    ),
    useCaseTagsJson: JSON.stringify(normalizeStringList(input.useCaseTags)),
    styleTagsJson: JSON.stringify(normalizeStringList(input.styleTags)),
    subjectTagsJson: JSON.stringify(normalizeStringList(input.subjectTags)),
    occasionTagsJson: JSON.stringify(normalizeStringList(input.occasionTags)),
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
      promptType:
        patch.promptType !== undefined
          ? normalizePromptType(patch.promptType)
          : cur.promptType,
      difficulty:
        patch.difficulty !== undefined
          ? normalizeDifficulty(patch.difficulty)
          : cur.difficulty,
      requiresUpload:
        patch.requiresUpload !== undefined
          ? patch.requiresUpload
            ? 1
            : 0
          : cur.requiresUpload,
      testedAt:
        patch.testedAt !== undefined
          ? patch.testedAt?.trim() || null
          : cur.testedAt,
      testedModelVersion:
        patch.testedModelVersion !== undefined
          ? patch.testedModelVersion.trim().slice(0, 120)
          : cur.testedModelVersion,
      authorName:
        patch.authorName !== undefined
          ? patch.authorName.trim().slice(0, 120) || cur.authorName
          : cur.authorName,
      inputRequirements:
        patch.inputRequirements !== undefined
          ? patch.inputRequirements.trim().slice(0, 600)
          : cur.inputRequirements,
      faqJson:
        patch.faq !== undefined
          ? JSON.stringify(normalizeFaqItems(patch.faq))
          : cur.faqJson,
      modelVariantsJson:
        patch.modelVariants !== undefined
          ? JSON.stringify(normalizeModelVariants(patch.modelVariants))
          : cur.modelVariantsJson,
      useCaseTagsJson:
        patch.useCaseTags !== undefined
          ? JSON.stringify(normalizeStringList(patch.useCaseTags))
          : cur.useCaseTagsJson,
      styleTagsJson:
        patch.styleTags !== undefined
          ? JSON.stringify(normalizeStringList(patch.styleTags))
          : cur.styleTagsJson,
      subjectTagsJson:
        patch.subjectTags !== undefined
          ? JSON.stringify(normalizeStringList(patch.subjectTags))
          : cur.subjectTagsJson,
      occasionTagsJson:
        patch.occasionTags !== undefined
          ? JSON.stringify(normalizeStringList(patch.occasionTags))
          : cur.occasionTagsJson,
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

// ---------------------------------------------------------------------------
// Prompt Packs (`/catalog/packs/:slug`)
// ---------------------------------------------------------------------------

function rowToPackDto(
  row: typeof promptPacks.$inferSelect,
  promptSlugs: string[]
): PromptPackDto {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary || '',
    description: row.description || '',
    coverImageUrl: row.coverImageUrl ?? null,
    coverImageAlt: row.coverImageAlt ?? null,
    badgeText: row.badgeText || 'Prompt Pack',
    accentColor: row.accentColor || '#d8ff38',
    status: normalizeStatus(row.status),
    featured: Boolean(row.featured),
    sortOrder: Number(row.sortOrder || 0),
    promptCount: promptSlugs.length,
    promptSlugs,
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

async function resolvePackPrompts(
  d1: D1Database,
  promptSlugs: string[]
): Promise<Array<{ id: string; slug: string }>> {
  const db = drizzle(d1);
  const resolved: Array<{ id: string; slug: string }> = [];
  for (const rawSlug of promptSlugs) {
    const slug = rawSlug.trim().toLowerCase();
    if (!slug || resolved.some((entry) => entry.slug === slug)) continue;
    const rows = await db
      .select({ id: promptCatalogItems.id, slug: promptCatalogItems.slug })
      .from(promptCatalogItems)
      .where(eq(promptCatalogItems.slug, slug))
      .limit(1);
    if (rows[0]) resolved.push(rows[0]);
  }
  return resolved;
}

async function replacePackItems(
  d1: D1Database,
  packId: string,
  promptSlugs: string[]
): Promise<Array<{ id: string; slug: string }>> {
  const db = drizzle(d1);
  const resolved = await resolvePackPrompts(d1, promptSlugs);
  await db.delete(promptPackItems).where(eq(promptPackItems.packId, packId));
  const nowIso = new Date().toISOString();
  for (let index = 0; index < resolved.length; index += 1) {
    await db.insert(promptPackItems).values({
      id: crypto.randomUUID(),
      packId,
      promptId: resolved[index].id,
      sortOrder: index,
      createdAt: nowIso,
    });
  }
  return resolved;
}

export async function listPromptPacks(
  d1: D1Database | undefined,
  opts: { publicOnly?: boolean; status?: string; search?: string } = {}
): Promise<PromptPackDto[]> {
  if (!d1) return [];
  try {
    const db = drizzle(d1);
    const [packRows, itemRows] = await Promise.all([
      db
        .select()
        .from(promptPacks)
        .orderBy(
          desc(promptPacks.featured),
          asc(promptPacks.sortOrder),
          asc(promptPacks.title)
        ),
      db
        .select({
          packId: promptPackItems.packId,
          slug: promptCatalogItems.slug,
          sortOrder: promptPackItems.sortOrder,
        })
        .from(promptPackItems)
        .innerJoin(
          promptCatalogItems,
          eq(promptPackItems.promptId, promptCatalogItems.id)
        )
        .orderBy(asc(promptPackItems.sortOrder)),
    ]);

    const slugsByPack = new Map<string, string[]>();
    for (const item of itemRows) {
      const list = slugsByPack.get(item.packId) ?? [];
      list.push(item.slug);
      slugsByPack.set(item.packId, list);
    }

    const q = (opts.search || '').trim().toLowerCase();
    const statusFilter =
      opts.status && opts.status !== 'all' ? opts.status.toLowerCase() : null;

    return packRows
      .filter((row) => !opts.publicOnly || row.status === 'published')
      .filter((row) => !statusFilter || row.status === statusFilter)
      .filter((row) => {
        if (!q) return true;
        return `${row.title} ${row.summary} ${row.slug}`
          .toLowerCase()
          .includes(q);
      })
      .map((row) => rowToPackDto(row, slugsByPack.get(row.id) ?? []));
  } catch {
    return [];
  }
}

export async function getPromptPackByIdOrSlug(
  d1: D1Database | undefined,
  idOrSlug: string,
  opts: { publicOnly?: boolean } = {}
): Promise<{
  pack: PromptPackDto;
  prompts: PromptCatalogItemDto[];
} | null> {
  if (!d1) return null;
  const db = drizzle(d1);
  const rows = await db
    .select()
    .from(promptPacks)
    .where(
      or(
        eq(promptPacks.id, idOrSlug),
        eq(promptPacks.slug, idOrSlug.toLowerCase())
      )
    )
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (opts.publicOnly && row.status !== 'published') return null;

  const promptRows = await db
    .select({
      prompt: promptCatalogItems,
      categorySlug: promptCategories.slug,
      categoryName: promptCategories.name,
      categoryStatus: promptCategories.status,
    })
    .from(promptPackItems)
    .innerJoin(
      promptCatalogItems,
      eq(promptPackItems.promptId, promptCatalogItems.id)
    )
    .innerJoin(
      promptCategories,
      eq(promptCatalogItems.categoryId, promptCategories.id)
    )
    .where(eq(promptPackItems.packId, row.id))
    .orderBy(asc(promptPackItems.sortOrder));

  const prompts = promptRows
    .filter(
      (entry) =>
        !opts.publicOnly ||
        (entry.prompt.status === 'published' &&
          entry.categoryStatus === 'published')
    )
    .map((entry) =>
      rowToPromptDto(entry.prompt, {
        slug: entry.categorySlug,
        name: entry.categoryName,
      })
    );

  return {
    pack: rowToPackDto(
      row,
      prompts.map((prompt) => prompt.slug)
    ),
    prompts,
  };
}

export async function createPromptPack(
  d1: D1Database,
  input: PromptPackInput,
  actorId: string | null,
  sourceType: 'admin_ui' | 'mcp_agent' = 'admin_ui'
): Promise<PromptPackDto> {
  const db = drizzle(d1);
  const title = (input.title ?? '').trim().slice(0, 140);
  if (!title) throw new Error('Pack title is required.');

  const baseSlug = normalizeCatalogSlug(input.slug?.trim() || title);
  if (!baseSlug) throw new Error('Valid slug could not be derived.');

  const id = crypto.randomUUID();
  let slug = baseSlug;
  const conflict = await db
    .select({ id: promptPacks.id })
    .from(promptPacks)
    .where(eq(promptPacks.slug, slug))
    .limit(1);
  if (conflict[0]) slug = `${baseSlug}-${id.slice(0, 5)}`;

  const nowIso = new Date().toISOString();
  await db.insert(promptPacks).values({
    id,
    slug,
    title,
    summary: (input.summary ?? '').trim().slice(0, 320),
    description: (input.description ?? '').trim().slice(0, 4000),
    coverImageUrl: input.coverImageUrl?.trim() || null,
    coverImageAlt: input.coverImageAlt?.trim() || title,
    badgeText: (input.badgeText ?? 'Prompt Pack').trim().slice(0, 60),
    accentColor: /^#[0-9a-f]{6}$/i.test((input.accentColor ?? '').trim())
      ? input.accentColor!.trim()
      : '#d8ff38',
    status: normalizeStatus(input.status),
    featured: input.featured ? 1 : 0,
    sortOrder: Number.isFinite(input.sortOrder) ? Number(input.sortOrder) : 0,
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

  const items = await replacePackItems(d1, id, input.promptSlugs ?? []);
  const created = await db
    .select()
    .from(promptPacks)
    .where(eq(promptPacks.id, id))
    .limit(1);
  return rowToPackDto(
    created[0],
    items.map((item) => item.slug)
  );
}

export async function updatePromptPack(
  d1: D1Database,
  idOrSlug: string,
  patch: Partial<PromptPackInput>
): Promise<PromptPackDto | null> {
  const db = drizzle(d1);
  const existingRows = await db
    .select()
    .from(promptPacks)
    .where(
      or(
        eq(promptPacks.id, idOrSlug),
        eq(promptPacks.slug, idOrSlug.toLowerCase())
      )
    )
    .limit(1);
  const cur = existingRows[0];
  if (!cur) return null;

  const nowIso = new Date().toISOString();
  await db
    .update(promptPacks)
    .set({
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
      description:
        patch.description !== undefined
          ? patch.description.trim().slice(0, 4000)
          : cur.description,
      coverImageUrl:
        patch.coverImageUrl !== undefined
          ? patch.coverImageUrl?.trim() || null
          : cur.coverImageUrl,
      coverImageAlt:
        patch.coverImageAlt !== undefined
          ? patch.coverImageAlt?.trim() || null
          : cur.coverImageAlt,
      badgeText:
        patch.badgeText !== undefined
          ? patch.badgeText.trim().slice(0, 60) || cur.badgeText
          : cur.badgeText,
      accentColor:
        patch.accentColor && /^#[0-9a-f]{6}$/i.test(patch.accentColor.trim())
          ? patch.accentColor.trim()
          : cur.accentColor,
      status:
        patch.status !== undefined ? normalizeStatus(patch.status) : cur.status,
      featured:
        patch.featured !== undefined ? (patch.featured ? 1 : 0) : cur.featured,
      sortOrder:
        patch.sortOrder !== undefined ? Number(patch.sortOrder) : cur.sortOrder,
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
    .where(eq(promptPacks.id, cur.id));

  const items =
    patch.promptSlugs !== undefined
      ? await replacePackItems(d1, cur.id, patch.promptSlugs)
      : await resolvePackPrompts(
          d1,
          (
            await db
              .select({ slug: promptCatalogItems.slug })
              .from(promptPackItems)
              .innerJoin(
                promptCatalogItems,
                eq(promptPackItems.promptId, promptCatalogItems.id)
              )
              .where(eq(promptPackItems.packId, cur.id))
              .orderBy(asc(promptPackItems.sortOrder))
          ).map((entry) => entry.slug)
        );

  const next = await db
    .select()
    .from(promptPacks)
    .where(eq(promptPacks.id, cur.id))
    .limit(1);
  return next[0]
    ? rowToPackDto(
        next[0],
        items.map((item) => item.slug)
      )
    : null;
}

export async function deletePromptPack(
  d1: D1Database,
  idOrSlug: string
): Promise<boolean> {
  const db = drizzle(d1);
  const rows = await db
    .select({ id: promptPacks.id })
    .from(promptPacks)
    .where(
      or(
        eq(promptPacks.id, idOrSlug),
        eq(promptPacks.slug, idOrSlug.toLowerCase())
      )
    )
    .limit(1);
  if (!rows[0]) return false;
  await db
    .delete(promptPackItems)
    .where(eq(promptPackItems.packId, rows[0].id));
  await db.delete(promptPacks).where(eq(promptPacks.id, rows[0].id));
  return true;
}
