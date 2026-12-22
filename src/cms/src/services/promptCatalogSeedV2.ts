/**
 * Prompt Catalog v2 seed content (strategy backlog §6.2):
 * 12 priority-ordered categories with prompt detail metadata, facet tags and
 * curated prompt packs. Consumed by `seedInitialPromptCatalogMockup`.
 */

import type {
  CatalogFaqItem,
  CatalogModelVariant,
  PromptCatalogPromptType,
  PromptDifficulty,
} from '../../../shared/mediaAndCatalogContracts';

export interface SeedPromptV2 {
  slug: string;
  title: string;
  summary: string;
  promptText: string;
  negativePrompt: string;
  modelTags: string[];
  aspectRatio: string;
  previewImageUrl?: string | null;
  usageNotes: string;
  featured: boolean;
  seoTitle: string;
  seoDescription: string;
  promptType?: PromptCatalogPromptType;
  difficulty?: PromptDifficulty;
  requiresUpload?: boolean;
  testedModelVersion?: string;
  authorName?: string;
  inputRequirements?: string;
  faq?: CatalogFaqItem[];
  modelVariants?: CatalogModelVariant[];
  useCaseTags?: string[];
  styleTags?: string[];
  subjectTags?: string[];
  occasionTags?: string[];
}

export interface SeedCategoryV2 {
  slug: string;
  name: string;
  description: string;
  badgeText: string;
  accentColor: string;
  coverImageUrl: string | null;
  sortOrder: number;
  featured: boolean;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string[];
  prompts: SeedPromptV2[];
}

export interface SeedPackV2 {
  slug: string;
  title: string;
  summary: string;
  description: string;
  badgeText: string;
  accentColor: string;
  coverImageUrl?: string | null;
  featured: boolean;
  sortOrder: number;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string[];
  promptSlugs: string[];
}

export const STARTER_CATEGORIES_V2: SeedCategoryV2[] = [
  // --------------------------------------------------------------------------
  // P0
  // --------------------------------------------------------------------------
  {
    slug: 'ai-headshots-profile-photos',
    name: 'AI Headshots & Profile Photos',
    description:
      'LinkedIn profile photos, founder headshots, actor headshots and dating-profile portraits that preserve your exact likeness.',
    badgeText: 'Headshots & Profiles',
    accentColor: '#34d399',
    coverImageUrl:
      '/media/gallery/catalog/studio-headshots-lighting/rembrandt-charcoal-founder-portrait.webp',
    sortOrder: 7,
    featured: true,
    seoTitle: 'AI Headshots & Profile Photo Prompts | GPTX.VIP',
    seoDescription:
      'Copy identity-locked AI headshot prompts for LinkedIn, founder pages, actor headshots, team directories and dating profiles.',
    seoKeywords: [
      'ai headshot prompt',
      'linkedin profile photo prompt',
      'founder headshot ai',
      'actor headshot prompt',
    ],
    prompts: [
      {
        slug: 'linkedin-executive-skyline-headshot',
        title: 'LinkedIn Executive Window Skyline Headshot',
        summary:
          'Approachable executive portrait with a softly blurred city skyline and clean daylight wrap.',
        promptText:
          'Preserve the exact facial identity, hairline, glasses, and natural skin texture from the reference photo. Create a polished LinkedIn headshot of the subject wearing a tailored navy blazer over a crisp white shirt, framed head-and-shoulders beside a floor-to-ceiling office window. Soft overcast daylight provides gentle wrap lighting, a distant city skyline melts into creamy f/2.8 bokeh, confident relaxed expression, true-to-life color, 85mm portrait lens.',
        negativePrompt:
          'airbrushed skin, waxy face, teeth glow, crushed shadows, distorted glasses, watermark',
        modelTags: ['ChatGPT', 'Gemini', 'Nano Banana'],
        aspectRatio: '1:1',
        usageNotes:
          'Upload a sharp front-facing photo without filters; keep the identity-preservation sentence unchanged.',
        featured: true,
        seoTitle: 'LinkedIn Executive Skyline Headshot Prompt',

        seoDescription:
          'Turn a phone selfie into an executive LinkedIn headshot with natural window light and skyline bokeh.',
        promptType: 'identity-edit',
        difficulty: 'beginner',
        requiresUpload: true,
        testedModelVersion: 'GPT Image 1.5 / Nano Banana Pro',
        inputRequirements: 'One clear front-facing portrait, even daylight, no sunglasses.',
        useCaseTags: ['ai-headshots', 'social-ads'],
        subjectTags: ['founders', 'men', 'women'],
        faq: [
          {
            question: 'Which photo works best for a LinkedIn headshot edit?',
            answer:
              'A sharp, front-facing head-and-shoulders photo in neutral clothing with even daylight and no heavy beauty filters gives the most faithful identity lock.',
          },
        ],
        modelVariants: [
          {
            modelSlug: 'chatgpt',
            modelName: 'ChatGPT / GPT Image',
            promptText:
              'Use the uploaded portrait and keep the exact face, hairline, and glasses unchanged. Restyle as an executive LinkedIn headshot in a navy blazer beside an office window with soft overcast daylight, city skyline bokeh, natural skin texture, square 1:1 framing.',
            negativePrompt: 'airbrushed skin, waxy face, distorted glasses',
            aspectRatio: '1:1',
          },
          {
            modelSlug: 'nano-banana',
            modelName: 'Nano Banana',
            promptText:
              'Reference edit: same person, same facial identity. Modern LinkedIn founder headshot, navy blazer, bright window light, blurred city skyline, shallow depth of field, photoreal skin texture, 1:1 crop.',
            aspectRatio: '1:1',
          },
        ],
      },
      {
        slug: 'actor-theatrical-warm-key-headshot',
        title: 'Actor Theatrical Warm-Key Headshot',
        summary:
          'Expressive casting-director headshot with a warm tungsten key and dark studio backdrop.',
        promptText:
          'Keep exact facial likeness, eye color, and natural expression from the uploaded photo. Produce a professional actor headshot against a deep charcoal studio backdrop with a warm tungsten Fresnel key light at 45 degrees, subtle cool rim light separating hair and shoulders, visible catchlights, natural skin pores, and a confident approachable expression. 85mm portrait lens, shallow depth of field, industry casting-director quality.',
        negativePrompt:
          'plastic skin, over-whitened teeth, heavy HDR, harsh flash hotspot, stray props',
        modelTags: ['ChatGPT', 'Gemini', 'Midjourney'],
        aspectRatio: '4:5',
        usageNotes: 'Choose a headshot with a relaxed, natural smile and no hat.',
        featured: false,
        seoTitle: 'Actor Theatrical Warm-Key Headshot AI Prompt',
        seoDescription:
          'Create a casting-ready actor headshot with warm tungsten key light and a dark studio backdrop.',
        promptType: 'identity-edit',
        difficulty: 'intermediate',
        inputRequirements: 'Front-facing portrait with natural expression.',
        useCaseTags: ['ai-headshots'],
        styleTags: ['studio-lighting', 'cinematic'],
        subjectTags: ['founders'],
      },
      {
        slug: 'doctor-clinical-coat-profile-headshot',
        title: 'Clinical White-Coat Professional Headshot',
        summary:
          'Clean high-key medical and academic profile photo with soft beauty-dish lighting.',
        promptText:
          'Preserve the exact face, hairstyle, and skin tone from the reference photo. Create a clean high-key professional headshot in a crisp white clinical coat over a light blue shirt, against a soft warm-gray seamless studio backdrop. Feathered large softbox key light with luminous catchlights, subtle fill light, natural skin texture, calm trustworthy expression, 85mm medium-format rendering.',
        negativePrompt:
          'waxy skin, harsh shadow, tilted collar, unreadable badge, distorted ears',
        modelTags: ['ChatGPT', 'Gemini', 'Nano Banana'],
        aspectRatio: '1:1',
        usageNotes:
          'Great for hospital staff pages, clinic bios, academic profiles and speaker cards.',
        featured: false,
        seoTitle: 'Doctor Clinical White-Coat Headshot AI Prompt',
        seoDescription:
          'Professional high-key white-coat headshot prompt for doctors, dentists, and academics.',
        promptType: 'identity-edit',
        difficulty: 'beginner',
        inputRequirements: 'Clear head-and-shoulders photo in plain clothing.',
        useCaseTags: ['ai-headshots'],
        styleTags: ['studio-lighting'],
        subjectTags: ['founders'],
      },
      {
        slug: 'dating-profile-clean-daylight-portrait',
        title: 'Natural Daylight Dating Profile Portrait',
        summary:
          'Warm, authentic café-window portrait that looks like a candid weekend photo.',
        promptText:
          'Retain exact identity and natural facial features from the uploaded selfie. Create a relaxed dating-profile portrait of the subject seated beside a bright café window in late-morning daylight, wearing a simple cream knit sweater, natural smile, softly blurred green street background, warm neutral color palette, subtle film grain, 50mm f/1.8 lens, authentic candid feel without heavy retouching.',
        negativePrompt:
          'over-smoothed skin, fake tan, exaggerated muscles, heavy makeup, necklace artifacts',
        modelTags: ['Nano Banana', 'Gemini', 'ChatGPT'],
        aspectRatio: '4:5',
        usageNotes: 'Pick a natural smile selfie and request two or three expressions.',
        featured: true,
        seoTitle: 'Natural Dating Profile Portrait AI Prompt',
        seoDescription:
          'Create an authentic daylight dating-profile portrait from a simple phone selfie.',
        promptType: 'identity-edit',
        difficulty: 'beginner',
        inputRequirements: 'Well-lit selfie with visible face and hair.',
        useCaseTags: ['ai-headshots'],
        styleTags: ['film-look'],
        subjectTags: ['men', 'women'],
      },
    ],
  },
  {
    slug: 'couples-family-pet-portraits',
    name: 'Couples, Family & Pet Portraits',
    description:
      'Golden-hour couple photos, coordinated family portraits, maternity keepsakes and studio pet portraits that keep every face and paw faithful.',
    badgeText: 'Couples & Pets',
    accentColor: '#f9a8d4',
    coverImageUrl: null,
    sortOrder: 8,
    featured: true,
    seoTitle: 'Couples, Family & Pet Portrait AI Prompts | GPTX.VIP',
    seoDescription:
      'Copy identity-preserving AI prompts for golden-hour couple photos, family portraits, maternity shoots, and studio pet portraits.',
    seoKeywords: [
      'couple photo prompt',
      'family portrait ai prompt',
      'pet portrait prompt',
      'maternity photo prompt',
    ],
    prompts: [
      {
        slug: 'golden-hour-engagement-couple-photo',
        title: 'Golden-Hour Engagement Couple Portrait',
        summary:
          'Backlit sunset rim glow with coordinated neutral outfits and a soft meadow backdrop.',
        promptText:
          'Preserve both people’s exact faces, hair, and natural body proportions from the reference photo. Create a romantic golden-hour engagement portrait of the couple standing close together in a soft summer meadow, wearing coordinated cream and olive neutral outfits. Warm low sun backlights their hair with a gentle rim glow, natural lens flare, hazy hills in the distance, soft 85mm f/2.0 bokeh, authentic joyful expressions, editorial wedding photography.',
        negativePrompt:
          'swapped faces, mismatched eyes, extra fingers, harsh flash, plastic skin',
        modelTags: ['ChatGPT', 'Nano Banana', 'Gemini'],
        aspectRatio: '4:5',
        usageNotes:
          'Upload a single photo where both faces are clearly visible for the most consistent result.',
        featured: true,
        seoTitle: 'Golden-Hour Engagement Couple AI Prompt',
        seoDescription:
          'Turn a casual couple photo into a golden-hour engagement portrait with soft backlight.',
        promptType: 'identity-edit',
        difficulty: 'intermediate',
        inputRequirements: 'One photo showing both partners clearly.',
        useCaseTags: ['couples-family-pets'],
        styleTags: ['film-look'],
        subjectTags: ['couples'],
        occasionTags: ['valentines-day'],
      },
      {
        slug: 'studio-family-four-neutral-wardrobe',
        title: 'Studio Family of Four Neutral Wardrobe',
        summary:
          'Timeless coordinated family portrait against a warm oatmeal studio backdrop.',
        promptText:
          'Keep every family member’s exact likeness, age, and relationship from the reference photo. Compose a classic studio family portrait of four people arranged in a relaxed natural grouping against a seamless warm oatmeal backdrop. Coordinated cream, camel, and denim wardrobe, soft large softbox lighting with gentle falloff, natural skin texture, genuine warm smiles, timeless gallery-quality print composition.',
        negativePrompt:
          'changed faces, altered ages, mismatched skin tones, stiff poses, extra hands',
        modelTags: ['ChatGPT', 'Gemini', 'Nano Banana'],
        aspectRatio: '4:5',
        usageNotes:
          'Use a bright group photo with all faces visible and specify ages if needed.',
        featured: false,
        seoTitle: 'Studio Family of Four Portrait AI Prompt',
        seoDescription:
          'Create a coordinated studio family portrait that preserves every family member’s likeness.',
        promptType: 'identity-edit',
        difficulty: 'advanced',
        inputRequirements: 'Group photo with every face clearly visible.',
        useCaseTags: ['couples-family-pets'],
        styleTags: ['studio-lighting'],
        subjectTags: ['family'],
      },
      {
        slug: 'editorial-dog-studio-portrait',
        title: 'Editorial Dog Studio Portrait',
        summary:
          'Studio-lit pet portrait with accurate coat markings and crisp fur detail.',
        promptText:
          'Preserve the exact breed, coat pattern, eye color, ear shape, and markings of the pet from the reference photo. Create an editorial studio pet portrait against a muted sage-green seamless backdrop, soft large softbox key light from frame left with gentle warm fill, natural fur texture and whisker detail, crisp catchlights in both eyes, sitting calmly on a simple wooden stool, gallery-quality pet photography.',
        negativePrompt:
          'wrong breed, altered markings, human teeth, extra ears, cartoon look, blurry fur',
        modelTags: ['Nano Banana', 'ChatGPT', 'Flux'],
        aspectRatio: '1:1',
        usageNotes:
          'Photograph your pet at eye level with visible markings for the best likeness.',
        featured: true,
        seoTitle: 'Editorial Dog Studio Portrait AI Prompt',
        seoDescription:
          'Create a realistic studio pet portrait with accurate markings and natural fur detail.',
        promptType: 'identity-edit',
        difficulty: 'beginner',
        inputRequirements: 'Sharp pet photo at eye level with visible markings.',
        useCaseTags: ['couples-family-pets'],
        styleTags: ['studio-lighting'],
        subjectTags: ['pets'],
      },
      {
        slug: 'maternity-soft-window-glow-portrait',
        title: 'Maternity Soft Window Glow Portrait',
        summary:
          'Ethereal expecting-mother portrait in flowing neutral fabric with diffused window light.',
        promptText:
          'Preserve the expecting mother’s exact facial likeness and natural skin tone from the uploaded photo. Create a serene maternity portrait in a softly lit studio beside a large sheer-curtained window, wearing a flowing cream chiffon gown that drapes gently over the bump. Warm diffused window light from the side, subtle backlight glow, neutral beige toned backdrop, natural skin texture, calm expression with hands resting on the bump, 85mm f/2.0 lens.',
        negativePrompt:
          'altered face, distorted hands, exaggerated bump, plastic skin, harsh flash',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini'],
        aspectRatio: '3:4',
        usageNotes: 'Keep hands simple and describe the pose clearly.',
        featured: false,
        seoTitle: 'Maternity Soft Window Glow Portrait Prompt',
        seoDescription:
          'Generate an editorial maternity portrait with soft window light and flowing neutral fabric.',
        promptType: 'identity-edit',
        difficulty: 'intermediate',
        inputRequirements: 'Clear maternity photo with face and bump visible.',
        useCaseTags: ['couples-family-pets'],
        styleTags: ['studio-lighting'],
        subjectTags: ['family', 'women'],
      },
    ],
  },
  {
    slug: 'poster-ad-typography-design',
    name: 'Poster, Ad & Typography Design',
    description:
      'Bold typographic posters, café menu boards, flash-sale banners, book covers and Swiss-grid event flyers with legible short copy.',
    badgeText: 'Posters & Type',
    accentColor: '#facc15',
    coverImageUrl: null,
    sortOrder: 9,
    featured: true,
    seoTitle: 'Poster, Ad & Typography AI Prompt Library | GPTX.VIP',
    seoDescription:
      'Copy AI poster prompts for legible typographic ads, café menu boards, book covers, event flyers and social sale banners.',
    seoKeywords: [
      'ai poster prompt',
      'typographic poster prompt',
      'product ad poster prompt',
      'book cover ai prompt',
    ],
    prompts: [
      {
        slug: 'matcha-cafe-typographic-poster',
        title: 'Matcha Café Typographic Poster',
        summary:
          'Calm Japanese-inspired café poster with oversized type, matcha swirl and paper grain.',
        promptText:
          'Design a vertical café poster for a specialty matcha shop. Put the exact headline "MATCHA MORNINGS" in large bold condensed sans-serif letters at the top, with a small supporting line "Ceremonial grade · Kyoto inspired" below. Center a photorealistic iced matcha latte on a warm cream background with subtle risograph paper grain, a deep forest-green and oat palette, generous margins, and a clean Swiss grid. Print-ready poster layout, crisp legible typography.',
        negativePrompt:
          'garbled letters, misspelled text, cluttered layout, neon colors, watermark, extra logos',
        modelTags: ['ChatGPT', 'Nano Banana', 'GPT Image'],
        aspectRatio: '4:5',
        usageNotes:
          'Keep quoted copy short and proofread every character before printing.',
        featured: true,
        seoTitle: 'Matcha Café Typographic Poster AI Prompt',
        seoDescription:
          'Create a print-ready café poster with legible headline typography and matcha photography.',
        promptType: 'typographic-ad',
        difficulty: 'intermediate',
        inputRequirements: 'No upload required — text prompt only.',
        requiresUpload: false,
        useCaseTags: ['poster-graphic-design', 'social-ads', 'product-photography'],
        styleTags: ['luxury-editorial'],
        faq: [
          {
            question: 'Which model renders poster typography most reliably?',
            answer:
              'GPT Image and Nano Banana currently handle short quoted headlines best. Keep headlines to a few words and regenerate if any letter is malformed.',
          },
        ],
      },
      {
        slug: 'doughnut-flash-sale-ad-poster',
        title: 'Doughnut Flash-Sale Ad Poster',
        summary:
          'Punchy commercial sale creative with oversized price type and glossy glazed doughnuts.',
        promptText:
          'Create a square social media sale poster for a gourmet doughnut shop. Use the exact headline "GLazed 24H" in thick playful sans-serif type with a bold "50% OFF" price badge in the corner. Photorealistic glossy strawberry-glazed doughnuts with sprinkles arranged dynamically on a hot-pink and cream striped background, strong studio lighting, crisp shadows, plenty of clean negative space, high-contrast e-commerce ad layout, perfectly legible short text.',
        negativePrompt:
          'misspelled words, melted letters, cluttered stickers, blurry product, watermark',
        modelTags: ['ChatGPT', 'GPT Image', 'Nano Banana'],
        aspectRatio: '1:1',
        usageNotes:
          'Swap the quoted headline and discount badge for your own offer.',
        featured: false,
        seoTitle: 'Doughnut Flash Sale Ad Poster AI Prompt',
        seoDescription:
          'Generate a bold social-media sale poster with legible discount typography and product imagery.',
        promptType: 'typographic-ad',
        difficulty: 'intermediate',
        requiresUpload: false,
        useCaseTags: ['poster-graphic-design', 'social-ads', 'product-photography'],
      },
      {
        slug: 'minimalist-book-cover-typography',
        title: 'Minimalist Book Cover Typography',
        summary:
          'Literary fiction cover with restrained type, abstract shape and tactile paper stock.',
        promptText:
          'Design a minimalist literary fiction book cover. Set the title "THE QUIET HOUR" in small refined serif capitals above a single abstract architectural arch shape in terracotta and deep indigo. Matte uncoated paper texture, subtle embossed grain, generous white space, balanced editorial proportions, front cover only, flat straight-on mockup, crisp print-ready typography.',
        negativePrompt:
          'author name gibberish, busy illustration, glossy 3D mockup, bent pages, watermark',
        modelTags: ['ChatGPT', 'GPT Image', 'Midjourney'],
        aspectRatio: '3:4',
        usageNotes: 'Add the author name and spine text in your design tool afterward.',
        featured: false,
        seoTitle: 'Minimalist Book Cover Typography AI Prompt',
        seoDescription:
          'Create an editorial book cover with restrained typography and tactile paper texture.',
        promptType: 'typographic-ad',
        difficulty: 'beginner',
        requiresUpload: false,
        useCaseTags: ['poster-graphic-design'],
        styleTags: ['luxury-editorial'],
      },
      {
        slug: 'bold-event-flyer-swiss-grid',
        title: 'Bold Event Flyer Swiss Grid',
        summary:
          'High-energy music event flyer with strict grid, oversized date numerals and duotone portrait.',
        promptText:
          'Design a bold vertical event flyer on a strict Swiss typographic grid. Headline "NIGHT SHIFT" in huge condensed uppercase letters, a giant date "SAT 21" as a graphic accent, and a duotone halftone portrait of a DJ in the lower half. Palette of electric lime, black, and off-white, strong diagonal rhythm, crisp alignment, print-ready A3 flyer layout, all text short and fully legible.',
        negativePrompt:
          'garbled text, extra dates, muddy halftone, cluttered layout, watermark',
        modelTags: ['GPT Image', 'ChatGPT', 'Nano Banana'],
        aspectRatio: '3:4',
        usageNotes: 'Replace the headline, date and venue in the target language.',
        featured: true,
        seoTitle: 'Bold Event Flyer Swiss Grid AI Prompt',
        seoDescription:
          'Generate a high-energy event flyer with Swiss-grid typography and a duotone portrait.',
        promptType: 'typographic-ad',
        difficulty: 'advanced',
        requiresUpload: false,
        useCaseTags: ['poster-graphic-design', 'social-ads'],
      },
    ],
  },
  {
    slug: 'photo-restoration-enhancement',
    name: 'Photo Restoration & Enhancement',
    description:
      'Repair scratched family photos, colorize black-and-white portraits, remove photobombers and relight low-light phone shots without altering identity.',
    badgeText: 'Restore & Enhance',
    accentColor: '#a78bfa',
    coverImageUrl: null,
    sortOrder: 10,
    featured: true,
    seoTitle: 'Photo Restoration & Enhancement AI Prompts | GPTX.VIP',
    seoDescription:
      'Copy before-and-after AI prompts to restore old photos, colorize black-and-white portraits, remove objects, and relight low-light images.',
    seoKeywords: [
      'old photo restoration prompt',
      'colorize black and white photo prompt',
      'ai photo enhancer prompt',
      'remove object from photo prompt',
    ],
    prompts: [
      {
        slug: 'restore-scratched-family-photo',
        title: 'Restore Scratched Family Photo',
        summary:
          'Before-to-after restoration that removes scratches, creases and fading while keeping faces faithful.',
        promptText:
          'Restore this scanned vintage family photograph. Carefully repair scratches, creases, dust specks, fading and torn edges while preserving every person’s exact facial identity, age, expression, clothing and period details. Recover natural contrast and tonal range, keep subtle authentic film grain, do not add or modernize objects, keep the original composition and black-and-white tonality unless gentle warm sepia looks more natural.',
        negativePrompt:
          'changed faces, altered age, invented details, over-sharpening, modern colorization, halos',
        modelTags: ['ChatGPT', 'Nano Banana', 'Gemini'],
        aspectRatio: '4:5',
        usageNotes:
          'Scan at the highest resolution available and fix one issue per pass for the cleanest result.',
        featured: true,
        seoTitle: 'Restore Old Scratched Family Photo AI Prompt',
        seoDescription:
          'Repair scratches, creases and fading in scanned family photos without changing faces.',
        promptType: 'before-after',
        difficulty: 'intermediate',
        inputRequirements: 'High-resolution scan of the damaged photograph.',
        useCaseTags: ['photo-restoration'],
        styleTags: ['film-look'],
      },
      {
        slug: 'colorize-black-and-white-portrait',
        title: 'Colorize Black-and-White Portrait',
        summary:
          'Natural period-accurate colorization with muted skin tones and believable fabric colors.',
        promptText:
          'Colorize this black-and-white portrait photograph with realistic, period-appropriate colors. Preserve exact facial features, hairline, expression and pose; apply natural skin undertones with subtle variation, believable muted clothing colors, and a softly tinted period backdrop. Avoid oversaturation, keep authentic mid-century film color response, retain the original grain and tonal contrast, no modern beauty retouching.',
        negativePrompt:
          'neon colors, orange skin, oversaturated clothing, changed face, plastic smoothing',
        modelTags: ['ChatGPT', 'Nano Banana', 'Gemini'],
        aspectRatio: '4:5',
        usageNotes:
          'Describe the era and known garment colors to guide believable palette choices.',
        featured: true,
        seoTitle: 'Colorize Black and White Portrait AI Prompt',
        seoDescription:
          'Colorize old black-and-white portraits with realistic period-accurate colors and faithful identity.',
        promptType: 'before-after',
        difficulty: 'intermediate',
        inputRequirements: 'Black-and-white scan with visible faces.',
        useCaseTags: ['photo-restoration'],
      },
      {
        slug: 'remove-photobomber-cleanup',
        title: 'Remove Photobomber Object Cleanup',
        summary:
          'Cleanly erase background strangers and clutter while reconstructing the scene naturally.',
        promptText:
          'Edit the reference photo by completely removing the unwanted background people and distracting objects. Reconstruct the occluded background naturally — continue the pavement, wall, foliage or sky with correct perspective, lighting and texture. Keep the main subject’s face, body and clothing completely unchanged, preserve original lighting and color grade, blend edges seamlessly with no cloned repetition.',
        negativePrompt:
          'changed main subject, smudged background, repeating patterns, blurry patches, artifacts',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini'],
        aspectRatio: 'maintain original',
        usageNotes:
          'Select or describe the exact objects to remove; save an untouched copy first.',
        featured: false,
        seoTitle: 'Remove Photobomber and Objects AI Prompt',
        seoDescription:
          'Erase background photobombers and clutter with seamless scene reconstruction.',
        promptType: 'before-after',
        difficulty: 'beginner',
        inputRequirements: 'Original photo and a description of what to remove.',
        useCaseTags: ['photo-restoration', 'travel'],
      },
      {
        slug: 'relight-dark-low-light-portrait',
        title: 'Relight Dark Low-Light Portrait',
        summary:
          'Rescue underexposed indoor shots with natural window relighting and clean shadow recovery.',
        promptText:
          'Enhance this underexposed low-light portrait. Preserve exact facial identity, skin texture and natural features while lifting exposure and recovering shadow detail. Relight the subject with soft natural window light from frame left, balance white balance to remove muddy green cast, reduce high-ISO noise while retaining natural pores, keep background lighting atmospheric and believable, clean true-to-life color, no HDR halos.',
        negativePrompt:
          'changed face, noisy artifacts, plastic skin, HDR halo, blue skin, over-bright background',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini'],
        aspectRatio: 'maintain original',
        usageNotes: 'Works well for indoor event photos, restaurants and evening selfies.',
        featured: false,
        seoTitle: 'Relight Dark Low-Light Portrait AI Prompt',
        seoDescription:
          'Rescue underexposed photos with natural relighting, noise cleanup and accurate colors.',
        promptType: 'before-after',
        difficulty: 'beginner',
        inputRequirements: 'Underexposed or noisy portrait photo.',
        useCaseTags: ['photo-restoration'],
      },
    ],
  },
  // --------------------------------------------------------------------------
  // P1
  // --------------------------------------------------------------------------
  {
    slug: 'seasonal-event-prompts',
    name: 'Seasonal & Event Prompts',
    description:
      'Christmas cards, Halloween portraits, Diwali posters, Eid greetings and New Year 2027 campaign visuals refreshed ahead of seasonal demand.',
    badgeText: 'Seasonal & Events',
    accentColor: '#ef4444',
    coverImageUrl: null,
    sortOrder: 11,
    featured: true,
    seoTitle: 'Seasonal & Event AI Photo Prompts — Holidays 2026-2027 | GPTX.VIP',
    seoDescription:
      'Copy seasonal AI photo prompts for Christmas cards, Halloween costumes, Diwali posters, Eid greetings and New Year 2027 campaigns.',
    seoKeywords: [
      'christmas ai photo prompts',
      'halloween costume prompt',
      'diwali greeting card ai prompt',
      'new year 2027 photo prompt',
    ],
    prompts: [
      {
        slug: 'christmas-fireplace-family-card',
        title: 'Christmas Fireplace Family Card',
        summary:
          'Cozy festive family photo with knit sweaters, warm tree lights and space for a greeting.',
        promptText:
          'Preserve each family member’s exact likeness and age from the reference photo. Create a warm Christmas card portrait of the family gathered beside a softly glowing fireplace, wearing coordinated cream and burgundy knit sweaters. Warm string-light bokeh from a Christmas tree in the background, soft golden practical lighting, natural smiles, cozy neutral living room, lower third kept clean for a holiday greeting, 35mm f/2.0 lens.',
        negativePrompt:
          'changed faces, extra fingers, garbled text, cluttered decorations, blown highlights',
        modelTags: ['ChatGPT', 'Nano Banana', 'Gemini'],
        aspectRatio: '4:5',
        usageNotes:
          'Add your greeting text in a design tool for crisp lettering. Publish holiday hubs by early October.',
        featured: true,
        seoTitle: 'Christmas Fireplace Family Card AI Prompt',
        seoDescription:
          'Create a warm Christmas family card portrait with coordinated knitwear and tree-light bokeh.',
        promptType: 'seasonal-event',
        difficulty: 'intermediate',
        inputRequirements: 'Group photo with all faces visible.',
        useCaseTags: ['couples-family-pets'],
        subjectTags: ['family'],
        occasionTags: ['christmas'],
      },
      {
        slug: 'halloween-vintage-vampire-portrait',
        title: 'Halloween Vintage Vampire Portrait',
        summary:
          'Folk-horror costume portrait with candlelight, mist and muted teal-amber film grading.',
        promptText:
          'Preserve exact facial identity and expression from the reference portrait. Stylize the subject as a vintage folk-horror vampire in a high-collared antique velvet coat, standing in a candlelit stone manor hallway with drifting mist and carved pumpkins in the background. Low-key warm candlelight key with cold teal rim light, subtle film grain, muted amber and teal grading, atmospheric cinematic portrait, 50mm f/1.8.',
        negativePrompt:
          'copyrighted character, franchise costume, plastic fangs, crushed blacks, watermark',
        modelTags: ['ChatGPT', 'Nano Banana', 'Midjourney'],
        aspectRatio: '3:4',
        usageNotes:
          'Describe generic archetypes instead of copyrighted film or game characters.',
        featured: false,
        seoTitle: 'Halloween Vintage Vampire Portrait AI Prompt',
        seoDescription:
          'Generate a cinematic folk-horror Halloween costume portrait with candlelight and mist.',
        promptType: 'seasonal-event',
        difficulty: 'intermediate',
        useCaseTags: ['photo-restoration'],
        styleTags: ['cinematic'],
        occasionTags: ['halloween'],
      },
      {
        slug: 'diwali-diya-lantern-greeting-poster',
        title: 'Diwali Diya & Lantern Greeting Poster',
        summary:
          'Festive gold-and-maroon greeting poster with diyas, rangoli and legible short headline.',
        promptText:
          'Design a warm Diwali greeting poster featuring glowing clay diyas arranged around intricate marigold garlands and a subtle geometric rangoli pattern in the lower border. Deep maroon and rich gold palette, soft bokeh fairy lights on a dark warm background, clean negative space at the top for the exact headline "Happy Diwali" in elegant gold serif letters. Premium festive editorial layout, crisp legible short typography, print and social ready.',
        negativePrompt:
          'misspelled greeting, cluttered layout, muddy shadows, neon colors, watermark',
        modelTags: ['GPT Image', 'ChatGPT', 'Nano Banana'],
        aspectRatio: '4:5',
        usageNotes:
          'Publish ahead of the festival season and proofread any script typography carefully.',
        featured: true,
        seoTitle: 'Diwali Diya & Lantern Greeting Poster Prompt',
        seoDescription:
          'Create a premium Diwali greeting poster with diyas, marigolds and legible greeting typography.',
        promptType: 'seasonal-event',
        difficulty: 'beginner',
        requiresUpload: false,
        occasionTags: ['diwali'],
      },
    ],
  },
  {
    slug: 'mens-fashion-street-style',
    name: "Men's Fashion & Street Style",
    description:
      'Old-money tailoring, streetwear sneaker editorials, leather-jacket night looks and smart-casual office fits that keep your face and build faithful.',
    badgeText: "Men's Fashion",
    accentColor: '#0ea5e9',
    coverImageUrl: null,
    sortOrder: 12,
    featured: false,
    seoTitle: "Men's Fashion & Street Style AI Prompts | GPTX.VIP",
    seoDescription:
      'Copy AI menswear prompts for old-money blazer portraits, streetwear sneaker editorials, leather jackets and smart-casual office outfits.',
    seoKeywords: [
      "men's fashion ai prompt",
      'streetwear photo prompt',
      'old money aesthetic prompt',
      'mens suit ai photo',
    ],
    prompts: [
      {
        slug: 'old-money-blazer-tailored-portrait',
        title: 'Old-Money Tailored Blazer Portrait',
        summary:
          'Quiet-luxury navy blazer look with cream knit and heritage stone architecture.',
        promptText:
          'Keep the subject’s exact facial identity and natural body proportions from the uploaded photo. Style a quiet-luxury old-money look: unstructured navy wool blazer, cream fine-knit sweater, tailored beige trousers and brown leather loafers. Stand relaxed in front of a warm limestone townhouse entrance with soft late-afternoon side light, shallow depth of field, muted warm color palette, natural fabric texture, 85mm editorial fashion lens.',
        negativePrompt:
          'loud logos, sneakers, altered face, slim distorted body, over-edited skin, watermark',
        modelTags: ['ChatGPT', 'Nano Banana', 'Gemini'],
        aspectRatio: '3:4',
        usageNotes: 'Use a well-lit three-quarter or full-body reference photo.',
        featured: true,
        seoTitle: 'Old-Money Tailored Blazer Portrait AI Prompt',
        seoDescription:
          'Create a quiet-luxury menswear portrait with navy tailoring and warm stone architecture.',
        promptType: 'identity-edit',
        difficulty: 'intermediate',
        inputRequirements: 'Three-quarter or full-body photo with clear face.',
        useCaseTags: ['ai-headshots'],
        subjectTags: ['men'],
        styleTags: ['luxury-editorial'],
      },
      {
        slug: 'london-streetwear-sneaker-editorial',
        title: 'London Streetwear Sneaker Editorial',
        summary:
          'Modern street-style portrait with oversized hoodie, cargo pants and urban motion.',
        promptText:
          'Preserve exact facial likeness and body proportions from the reference photo. Create a street-style editorial of the subject wearing an oversized charcoal hoodie, relaxed technical cargo pants and clean chunky sneakers, captured mid-stride on a London brick lane with red-brick walls and soft overcast light. Cinematic street photography, 35mm lens, natural fabric folds and sneaker detail, subtle motion blur in the background, muted urban color grade.',
        negativePrompt:
          'changed face, warped sneakers, extra limbs, cluttered tourists, harsh neon',
        modelTags: ['Nano Banana', 'ChatGPT', 'Midjourney'],
        aspectRatio: '3:4',
        usageNotes: 'Pick a full-body snapshot with simple shoes visible to keep proportions.',
        featured: false,
        seoTitle: 'London Streetwear Sneaker Editorial Prompt',
        seoDescription:
          'Generate a candid London streetwear editorial with sneaker detail and natural motion.',
        promptType: 'identity-edit',
        difficulty: 'intermediate',
        useCaseTags: ['ai-headshots'],
        subjectTags: ['men'],
      },
      {
        slug: 'leather-jacket-night-city-look',
        title: 'Leather Jacket Night City Look',
        summary:
          'Moody menswear night portrait with lambskin jacket and warm city bokeh.',
        promptText:
          'Keep exact face, hairline and identity from the reference photo. Style a moody evening menswear look with a black lambskin leather jacket, plain white tee and dark tailored trousers, standing on a city street at night with warm shop-sign bokeh behind. Soft key light from a nearby streetlamp, gentle cool fill, realistic leather sheen, confident relaxed pose, 50mm f/1.8, cinematic film color grade.',
        negativePrompt:
          'plastic leather, altered face, neon face cast, extra fingers, watermark',
        modelTags: ['ChatGPT', 'Nano Banana', 'Gemini'],
        aspectRatio: '3:4',
        usageNotes: 'Works best with a daytime neutral portrait as the identity reference.',
        featured: false,
        seoTitle: 'Leather Jacket Night City Menswear Prompt',
        seoDescription:
          'Create a moody night-city menswear portrait with realistic leather texture and bokeh.',
        promptType: 'identity-edit',
        difficulty: 'intermediate',
        useCaseTags: ['ai-headshots'],
        styleTags: ['cinematic'],
        subjectTags: ['men'],
      },
    ],
  },
  {
    slug: 'womens-fashion-aesthetics',
    name: "Women's Fashion & Aesthetics",
    description:
      'Clean-girl daylight looks, red-carpet satin gowns, vintage 70s film fashion and editorial lookbooks with consistent tones and faithful identity.',
    badgeText: "Women's Fashion",
    accentColor: '#fb7185',
    coverImageUrl: null,
    sortOrder: 13,
    featured: false,
    seoTitle: "Women's Fashion & Aesthetic AI Prompts | GPTX.VIP",
    seoDescription:
      'Copy AI womenswear prompts for clean-girl aesthetic portraits, red-carpet evening gowns, vintage 70s looks and editorial fashion campaigns.',
    seoKeywords: [
      "women's fashion prompt",
      'clean girl aesthetic prompt',
      'red carpet portrait prompt',
      'vintage 70s aesthetic prompt',
    ],
    prompts: [
      {
        slug: 'clean-girl-morning-daylight-portrait',
        title: 'Clean-Girl Morning Daylight Portrait',
        summary:
          'Luminous skin, sleek bun and cream knit in soft morning window light.',
        promptText:
          'Preserve the subject’s exact face, skin tone and hairline from the reference photo. Create a soft clean-girl aesthetic portrait: luminous natural skin with visible texture, minimal warm makeup, sleek low bun, small gold hoops and a cream ribbed tank with an oversized white shirt. Seated beside a sunny morning window in a bright minimalist apartment, soft diffused daylight, neutral beige palette, 50mm f/2.0, authentic editorial lifestyle photography.',
        negativePrompt:
          'heavy glamour makeup, plastic skin, extreme contour, distorted ears, watermark',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini'],
        aspectRatio: '4:5',
        usageNotes: 'Use a fresh bare-face or light-makeup selfie for the best result.',
        featured: true,
        seoTitle: 'Clean-Girl Morning Daylight Portrait AI Prompt',
        seoDescription:
          'Create a soft clean-girl aesthetic portrait with morning window light and neutral styling.',
        promptType: 'identity-edit',
        difficulty: 'beginner',
        useCaseTags: ['ai-headshots', 'social-ads'],
        subjectTags: ['women'],
      },
      {
        slug: 'red-carpet-satin-evening-gown',
        title: 'Red-Carpet Satin Evening Gown',
        summary:
          'Step-and-repeat flash glamour with structured satin gown and subtle diamond jewelry.',
        promptText:
          'Retain exact facial identity and natural proportions from the uploaded photo. Style an elegant red-carpet evening look in a structured deep emerald satin gown with clean architectural neckline, subtle diamond earrings and soft old-Hollywood waves. Stand on a marble architectural staircase at night with warm direct flash photography, soft rim sparkle on satin, confident poised expression, 70mm editorial portrait, luxury magazine finish.',
        negativePrompt:
          'distorted hands, melted jewelry, altered face, cheap fabric sheen, watermark',
        modelTags: ['ChatGPT', 'Nano Banana', 'Midjourney'],
        aspectRatio: '3:4',
        usageNotes: 'A waist-up reference photo gives better garment proportions.',
        featured: false,
        seoTitle: 'Red-Carpet Satin Evening Gown AI Prompt',
        seoDescription:
          'Generate a red-carpet evening gown portrait with satin sheen and flashed editorial glamour.',
        promptType: 'identity-edit',
        difficulty: 'intermediate',
        useCaseTags: ['ai-headshots'],
        subjectTags: ['women'],
        styleTags: ['luxury-editorial'],
      },
      {
        slug: 'vintage-70s-film-fashion-lookbook',
        title: 'Vintage 70s Film Fashion Lookbook',
        summary:
          'Warm nostalgic editorial with retro tailoring, sun-faded tones and soft halation.',
        promptText:
          'Keep the model’s exact face and hair from the reference photo. Style a vintage 1970s fashion lookbook portrait: wide-lapel caramel suede jacket, cream flared trousers, oversized sunglasses pushed up, voluminous natural waves. Warm late-afternoon sun flare across a terracotta wall, Kodak Portra 400 color palette, soft halation, authentic fine film grain, 85mm lens, relaxed editorial pose.',
        negativePrompt:
          'modern sneakers, digital HDR, plastic skin, oversaturated orange, watermark',
        modelTags: ['Nano Banana', 'Midjourney', 'ChatGPT', 'Gemini'],
        aspectRatio: '4:5',
        usageNotes: 'Pair with a neutral full-body or waist-up portrait reference.',
        featured: true,
        seoTitle: 'Vintage 70s Film Fashion Lookbook Prompt',
        seoDescription:
          'Create a warm 1970s film fashion lookbook portrait with retro tailoring and halation.',
        promptType: 'style-transform',
        difficulty: 'intermediate',
        useCaseTags: ['ai-headshots'],
        subjectTags: ['women'],
        styleTags: ['film-look', 'luxury-editorial'],
      },
    ],
  },
  {
    slug: 'real-estate-interior-design',
    name: 'Real Estate & Interior Design',
    description:
      'Virtual staging for vacant rooms, twilight listing exteriors and modern kitchen renovation visualizations for agents, stagers and designers.',
    badgeText: 'Real Estate & Interiors',
    accentColor: '#38bdf8',
    coverImageUrl: null,
    sortOrder: 14,
    featured: false,
    seoTitle: 'Real Estate & Interior Design AI Prompts | GPTX.VIP',
    seoDescription:
      'Copy AI prompts for virtual staging, twilight real estate listing photos, interior mood boards and kitchen renovation visualizations.',
    seoKeywords: [
      'virtual staging prompt',
      'real estate photo prompt',
      'interior design ai prompt',
      'renovation before after prompt',
    ],
    prompts: [
      {
        slug: 'virtual-staging-bright-living-room',
        title: 'Virtual Staging Bright Living Room',
        summary:
          'Furnish an empty room in warm minimalist style while keeping architecture exact.',
        promptText:
          'Virtually stage this empty living room photo in a warm minimalist style. Preserve the exact room geometry, wall color, windows, flooring and perspective from the reference image. Add a low oatmeal linen sofa, round oak coffee table, cream bouclé armchair, soft woven rug, large potted olive tree and a slim brass floor lamp. Bright natural daylight through existing windows, realistic contact shadows, clean real-estate photography, wide-angle listing quality.',
        negativePrompt:
          'changed windows, altered walls, warped floor lines, floating furniture, blurred artifacts',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini'],
        aspectRatio: '16:9',
        usageNotes:
          'Photograph the empty room from a corner with level verticals for the best staging result.',
        featured: true,
        seoTitle: 'Virtual Staging Bright Living Room AI Prompt',
        seoDescription:
          'Virtually furnish an empty living room while keeping walls, windows and perspective faithful.',
        promptType: 'commercial-output',
        difficulty: 'intermediate',
        inputRequirements: 'Wide-angle photo of the empty room.',
        useCaseTags: ['real-estate'],
        styleTags: ['luxury-editorial'],
      },
      {
        slug: 'twilight-exterior-listing-photo',
        title: 'Twilight Exterior Listing Photo',
        summary:
          'Blue-hour real estate hero with warm window glow and crisp architectural lines.',
        promptText:
          'Transform this exterior real estate photo into a premium twilight listing image. Keep the building silhouette, roofline, windows and landscaping faithful to the reference photo. Deep cobalt-blue dusk sky with soft clouds, warm amber interior lights glowing through every window, clean driveway and manicured lawn, subtle path lighting, balanced architectural exposure, professional HDR-free real-estate photography on a tripod.',
        negativePrompt:
          'changed roofline, warped garage, orange sky, blown windows, distorted trees, watermark',
        modelTags: ['ChatGPT', 'Nano Banana', 'Gemini'],
        aspectRatio: '3:2',
        usageNotes: 'Upload a daytime or dusk exterior photo; add an edited-photo disclaimer to listings.',
        featured: true,
        seoTitle: 'Twilight Real Estate Exterior Photo AI Prompt',
        seoDescription:
          'Create a premium blue-hour real estate listing exterior with warm window glow.',
        promptType: 'commercial-output',
        difficulty: 'intermediate',
        inputRequirements: 'Exterior listing photo with the full facade visible.',
        useCaseTags: ['real-estate'],
      },
      {
        slug: 'modern-kitchen-renovation-visual',
        title: 'Modern Kitchen Renovation Visual',
        summary:
          'Before-after kitchen upgrade with flat-panel oak cabinetry and stone island.',
        promptText:
          'Reimagine this kitchen as a renovated modern Japandi space while preserving the exact room layout, window positions, ceiling height and camera perspective. Replace old cabinets with flat-panel warm oak and matte off-white cabinetry, add a honed stone waterfall island with three minimalist stools, integrated brass pendant lights, ceramic backsplash and fresh greenery. Soft diffused daylight, realistic stone veining, clean interior design photography.',
        negativePrompt:
          'changed window placement, garbled appliances, floating cabinets, warped lines',
        modelTags: ['Nano Banana', 'ChatGPT', 'Gemini'],
        aspectRatio: '3:2',
        usageNotes: 'Keep a copy of the original before photo for truthful before/after disclosures.',
        featured: false,
        seoTitle: 'Modern Kitchen Renovation Visualization Prompt',
        seoDescription:
          'Visualize a Japandi kitchen renovation with oak cabinetry and stone island from your photo.',
        promptType: 'before-after',
        difficulty: 'intermediate',
        inputRequirements: 'Straight-on or corner kitchen photo with full layout visible.',
        useCaseTags: ['real-estate'],
      },
    ],
  },
  // --------------------------------------------------------------------------
  // P2
  // --------------------------------------------------------------------------
  {
    slug: 'travel-vacation-photos',
    name: 'Travel & Vacation Photos',
    description:
      'Cobblestone European streets, tropical beaches at golden hour, mountain overlooks and landmark edits that remove tourist crowds.',
    badgeText: 'Travel & Vacation',
    accentColor: '#14b8a6',
    coverImageUrl: null,
    sortOrder: 15,
    featured: false,
    seoTitle: 'Travel & Vacation AI Photo Prompts | GPTX.VIP',
    seoDescription:
      'Copy AI travel photo prompts for European street portraits, golden-hour beach photos, mountain vistas, and landmark crowd removal.',
    seoKeywords: [
      'travel photo prompt',
      'european street photo prompt',
      'beach vacation ai prompt',
      'landmark portrait prompt',
    ],
    prompts: [
      {
        slug: 'cobblestone-european-street-portrait',
        title: 'Cobblestone European Street Portrait',
        summary:
          'Warm editorial travel portrait on a sunlit old-town lane with historic depth.',
        promptText:
          'Preserve the traveller’s exact facial identity and outfit from the reference photo. Place the subject on a charming cobblestone lane in an old European town, warm morning sunlight raking across pastel stone facades and flower boxes, soft background pedestrians blurred naturally, candid walking pose, 35mm f/2.0 travel editorial photography, warm natural color palette, subtle film contrast.',
        negativePrompt:
          'changed face, crowded tourists, warped architecture, oversaturated HDR, watermark',
        modelTags: ['ChatGPT', 'Nano Banana', 'Gemini'],
        aspectRatio: '4:5',
        usageNotes: 'Describe the destination mood and season for the best atmosphere.',
        featured: true,
        seoTitle: 'Cobblestone European Street Travel Prompt',
        seoDescription:
          'Turn a travel snapshot into a warm editorial portrait on a cobblestone European street.',
        promptType: 'identity-edit',
        difficulty: 'beginner',
        useCaseTags: ['travel'],
        subjectTags: ['travel'],
        styleTags: ['film-look'],
      },
      {
        slug: 'tropical-beach-golden-hour-snap',
        title: 'Tropical Beach Golden-Hour Snapshot',
        summary:
          'Turquoise water, warm rim light and airy resort editorial framing.',
        promptText:
          'Keep the traveller’s exact face and natural proportions from the uploaded photo. Create a tropical beach vacation portrait at golden hour, standing near gentle turquoise waves with wet sand reflections and palm silhouettes in the distance. Warm low sun rim light catches hair and shoulders, breezy linen shirt, natural candid smile, 50mm f/1.8 lens, airy editorial travel photography, clean natural colors.',
        negativePrompt:
          'altered face, extra limbs, plastic water, harsh midday sun, watermark',
        modelTags: ['ChatGPT', 'Nano Banana', 'Gemini'],
        aspectRatio: '4:5',
        usageNotes: 'Upload a photo with clear sky light on the face to guide relighting.',
        featured: false,
        seoTitle: 'Tropical Beach Golden-Hour Travel Prompt',
        seoDescription:
          'Create a golden-hour tropical beach portrait with warm rim light and turquoise water.',
        promptType: 'identity-edit',
        difficulty: 'beginner',
        useCaseTags: ['travel', 'social-ads'],
        subjectTags: ['travel'],
      },
      {
        slug: 'mountain-overlook-cinematic-travel',
        title: 'Mountain Overlook Cinematic Travel',
        summary:
          'Wide cinematic landscape travel portrait with cool mist and warm horizon glow.',
        promptText:
          'Preserve the subject’s exact likeness, hair and clothing from the reference photo. Create a cinematic travel portrait at a mountain overlook at sunrise, the subject standing three-quarter back to camera and glancing over the shoulder, layered valleys and drifting mist below, warm peach horizon glow against cool blue mountain shadows, 24mm wide-angle lens, natural film grain, epic but realistic adventure photography.',
        negativePrompt:
          'changed face, impossible cliffs, oversaturated sky, HDR glow, watermark',
        modelTags: ['Midjourney', 'ChatGPT', 'Nano Banana'],
        aspectRatio: '16:9',
        usageNotes: 'Great for travel blog headers, YouTube thumbnails and print canvases.',
        featured: false,
        seoTitle: 'Mountain Overlook Cinematic Travel Prompt',
        seoDescription:
          'Generate an epic sunrise mountain overlook travel portrait with cinematic mist and light.',
        promptType: 'identity-edit',
        difficulty: 'intermediate',
        useCaseTags: ['travel'],
        styleTags: ['cinematic'],
        subjectTags: ['travel'],
      },
    ],
  },
  {
    slug: '3d-figurine-collectible-styles',
    name: '3D Figurine & Collectible Styles',
    description:
      'Blister-box action figures, claymation characters, blind-box vinyl toys and miniature dioramas from a single reference photo.',
    badgeText: '3D Collectibles',
    accentColor: '#c084fc',
    coverImageUrl:
      '/media/gallery/catalog/digital-art-stylized-edits/isometric-miniature-world-render.webp',
    sortOrder: 16,
    featured: true,
    seoTitle: '3D Figurine, Action Figure & Collectible AI Prompts | GPTX.VIP',
    seoDescription:
      'Copy AI prompts for action figure blister boxes, claymation characters, blind-box vinyl toys, and tactile miniature dioramas.',
    seoKeywords: [
      '3d figurine prompt',
      'action figure box prompt',
      'claymation prompt',
      'miniature diorama prompt',
    ],
    prompts: [
      {
        slug: 'blister-box-action-figure-packaging',
        title: 'Blister-Box Action Figure Packaging',
        summary:
          'Collectible figure in vintage carded blister packaging with generic card art.',
        promptText:
          'Transform the uploaded person into a collectible 3D action figure sealed inside a vintage-style carded blister package. Preserve recognisable facial features, hairstyle and signature outfit as a detailed painted plastic figure posed in a dynamic stance. Keep the cardboard card art generic with a small blank nameplate (no franchise logos), glossy clear plastic bubble, studio product photography lighting, clean soft shadow on a matte gray backdrop, 1:1 square framing.',
        negativePrompt:
          'trademarked logos, studio brand names, garbled card text, distorted hands, watermark',
        modelTags: ['Nano Banana', 'ChatGPT', 'Midjourney'],
        aspectRatio: '1:1',
        usageNotes:
          'Avoid trademarked toy names; describe the packaging construction instead.',
        featured: true,
        seoTitle: 'Blister-Box Action Figure Packaging AI Prompt',
        seoDescription:
          'Turn a portrait photo into a carded 3D action figure inside collectible blister packaging.',
        promptType: 'style-transform',
        difficulty: 'beginner',
        inputRequirements: 'Clear head-and-shoulders or waist-up portrait.',
        useCaseTags: ['social-ads'],
        styleTags: ['3d-figurine'],
      },
      {
        slug: 'claymation-mini-character-portrait',
        title: 'Claymation Mini Character Portrait',
        summary:
          'Hand-sculpted stop-motion clay character with fingerprint texture and soft studio light.',
        promptText:
          'Reimagine the subject from the reference photo as a handmade claymation stop-motion character. Preserve recognisable facial proportions, hairstyle and expression using soft matte modeling clay with subtle fingerprint and tool marks, visible seams and miniature fabric clothing. Fingerprint-textured clay skin, tactile set made of painted cardboard and miniature props, warm diffused studio light, shallow macro depth of field, charming handmade animation film aesthetic.',
        negativePrompt:
          'smooth 3D render, plastic CGI, detailed photoreal skin, discarded props, watermark',
        modelTags: ['Nano Banana', 'Midjourney', 'ChatGPT'],
        aspectRatio: '1:1',
        usageNotes: 'Describe material cues for a tactile photographed-object feel.',
        featured: false,
        seoTitle: 'Claymation Mini Character Portrait AI Prompt',
        seoDescription:
          'Create a tactile stop-motion claymation character portrait from any reference photo.',
        promptType: 'style-transform',
        difficulty: 'beginner',
        styleTags: ['3d-figurine'],
        useCaseTags: ['social-ads'],
      },
      {
        slug: 'blind-box-vinyl-toy-collectible',
        title: 'Blind-Box Vinyl Toy Collectible',
        summary:
          'Glossy designer vinyl figure with chibi proportions and pastel studio backdrop.',
        promptText:
          'Convert the subject from the uploaded photo into a collectible designer vinyl toy figure with stylized proportions and simplified signature features. Smooth matte and glossy vinyl materials, painted eyes, rounded ears, tiny accessories and a simple round display base. Soft pastel peach-to-cream seamless backdrop, clean two-softbox studio lighting, realistic product photography with crisp reflections, 1:1 collectible toy advertisement.',
        negativePrompt:
          'trademarked characters, brand logos, 2D flat illustration, noisy props, watermark',
        modelTags: ['Nano Banana', 'ChatGPT', 'Midjourney'],
        aspectRatio: '1:1',
        usageNotes: 'Great for profile avatars, merchandise concepts and social posts.',
        featured: true,
        seoTitle: 'Blind-Box Vinyl Toy Collectible AI Prompt',
        seoDescription:
          'Turn a photo into a glossy designer vinyl blind-box toy with pastel studio lighting.',
        promptType: 'style-transform',
        difficulty: 'beginner',
        styleTags: ['3d-figurine'],
      },
    ],
  },
  {
    slug: 'social-media-creator-visuals',
    name: 'Social Media & Creator Visuals',
    description:
      'YouTube thumbnails, podcast covers, Twitch banners and quote carousels designed for fast reading and high click-through.',
    badgeText: 'Creator Visuals',
    accentColor: '#f472b6',
    coverImageUrl: null,
    sortOrder: 17,
    featured: true,
    seoTitle: 'Social Media & Creator Visual AI Prompts | GPTX.VIP',
    seoDescription:
      'Copy AI prompts for YouTube thumbnails, podcast covers, Twitch banners, Instagram quote carousels and paid social ad creatives.',
    seoKeywords: [
      'youtube thumbnail prompt',
      'podcast cover ai prompt',
      'instagram carousel prompt',
      'social media ad prompt',
    ],
    prompts: [
      {
        slug: 'youtube-thumbnail-bold-creator-face',
        title: 'YouTube Thumbnail Bold Creator Face',
        summary:
          'High-contrast thumbnail with expressive cutout face, bold outline and readable short title.',
        promptText:
          'Create a 16:9 YouTube thumbnail using the exact face and expression from the reference photo. Cut out the subject’s head and shoulders with a clean white outline, place on the right third with a surprised excited expression, and leave the left two-thirds for the exact bold headline "I TRIED IT" in thick yellow uppercase impact font with a dark drop shadow. Electric blue and orange gradient background with subtle radial burst, high contrast, crisp readable at mobile size.',
        negativePrompt:
          'garbled headline, too much text, cluttered background, distorted face, watermark',
        modelTags: ['GPT Image', 'ChatGPT', 'Nano Banana'],
        aspectRatio: '16:9',
        usageNotes: 'Keep headlines to 2-3 words and proofread every letter.',
        featured: true,
        seoTitle: 'YouTube Thumbnail Bold Creator Face AI Prompt',
        seoDescription:
          'Create a high-contrast YouTube thumbnail with a cutout face and legible bold headline.',
        promptType: 'typographic-ad',
        difficulty: 'intermediate',
        inputRequirements: 'Expressive front-facing portrait photo.',
        useCaseTags: ['social-ads', 'poster-graphic-design'],
      },
      {
        slug: 'podcast-cover-editorial-studio',
        title: 'Podcast Cover Editorial Studio',
        summary:
          'Square podcast artwork with studio portrait, warm gradient and clean title lockup.',
        promptText:
          'Design a square podcast cover using the exact portrait of the host from the reference photo. Editorial studio headshot on one side, smooth warm amber-to-deep-brown gradient backdrop, bold minimal title "THE LONG GAME" in clean uppercase sans-serif with a small episode subtitle line, subtle grain texture, balanced negative space, premium Spotify-ready podcast artwork, legible typography.',
        negativePrompt:
          'misspelled title, busy collage, distorted face, more than one person, watermark',
        modelTags: ['GPT Image', 'ChatGPT', 'Nano Banana'],
        aspectRatio: '1:1',
        usageNotes: 'Replace the quoted show title and subtitle with your own.',
        featured: false,
        seoTitle: 'Podcast Cover Editorial Studio AI Prompt',
        seoDescription:
          'Generate premium podcast cover artwork with a studio portrait and clean title typography.',
        promptType: 'typographic-ad',
        difficulty: 'intermediate',
        useCaseTags: ['social-ads', 'poster-graphic-design'],
        styleTags: ['luxury-editorial'],
      },
      {
        slug: 'instagram-quote-carousel-visual',
        title: 'Instagram Quote Carousel Visual',
        summary:
          'Editorial text-first carousel slide with soft paper texture and accent shape.',
        promptText:
          'Design a 4:5 Instagram carousel slide on a warm cream paper-texture background with a single large abstract arch shape in dusty sage. Center the exact quote "Make it simple, then make it work" in refined editorial serif type with generous margins, small hand-drawn underline accent, minimal muted palette, subtle paper grain, clean negative space, swipe-worthy educational social series layout, all text short and perfectly legible.',
        negativePrompt:
          'misspelled words, cluttered doodles, neon colors, dark background, watermark',
        modelTags: ['GPT Image', 'ChatGPT', 'Nano Banana'],
        aspectRatio: '4:5',
        usageNotes: 'Useful for creator carousels, quote series and brand reminders.',
        featured: true,
        seoTitle: 'Instagram Quote Carousel Visual AI Prompt',
        seoDescription:
          'Create a clean editorial quote carousel slide for Instagram with legible typography.',
        promptType: 'visual-productivity',
        difficulty: 'beginner',
        requiresUpload: false,
        useCaseTags: ['social-ads', 'poster-graphic-design'],
        styleTags: ['luxury-editorial'],
      },
    ],
  },
  {
    slug: 'infographics-slides-diagrams',
    name: 'Infographics, Slides & Diagrams',
    description:
      'Text+image prompts for step-by-step infographics, pitch-deck hero slides and comparison grids that turn concepts into clear visuals.',
    badgeText: 'Infographics & Slides',
    accentColor: '#38bdf8',
    coverImageUrl: null,
    sortOrder: 18,
    featured: false,
    seoTitle: 'Infographic, Slide & Diagram AI Prompts | GPTX.VIP',
    seoDescription:
      'Copy AI prompts for step-by-step infographics, presentation hero slides, comparison grids, and clean data diagrams.',
    seoKeywords: [
      'infographic ai prompt',
      'presentation slide ai prompt',
      'diagram prompt for chatgpt',
      'visual productivity prompt',
    ],
    prompts: [
      {
        slug: 'step-by-step-process-infographic',
        title: 'Step-by-Step Process Infographic',
        summary:
          'Four-step editorial infographic with numbered cards, icons and a clear reading path.',
        promptText:
          'Design a clean vertical four-step process infographic titled "HOW IT WORKS" in bold dark navy uppercase type. Arrange four numbered rounded cards from top to bottom connected by a thin dotted line, each card with a simple flat icon and a short two-line caption: "Upload your photo", "Pick a prompt", "Generate variations", "Export and share". Off-white background, indigo and lime accent colors, generous spacing, consistent grid, crisp legible short text, modern editorial infographic style.',
        negativePrompt:
          'walls of tiny text, misspelled words, cluttered icons, noisy gradients, watermark',
        modelTags: ['GPT Image', 'ChatGPT', 'Gemini'],
        aspectRatio: '4:5',
        usageNotes: 'Keep each caption to a few words for reliable rendering.',
        featured: true,
        seoTitle: 'Step-by-Step Process Infographic AI Prompt',
        seoDescription:
          'Generate a clean four-step infographic with numbered cards and legible short captions.',
        promptType: 'visual-productivity',
        difficulty: 'intermediate',
        requiresUpload: false,
        useCaseTags: ['social-ads', 'poster-graphic-design'],
      },
      {
        slug: 'pitch-deck-slide-hero-visual',
        title: 'Pitch Deck Hero Slide Visual',
        summary:
          '16:9 startup pitch slide with big metric, clean diagram and restrained palette.',
        promptText:
          'Create a 16:9 startup pitch-deck slide on a clean white background. Left side: headline "3x faster launches" in bold dark slate sans-serif with a short supporting line below. Right side: a simple ascending three-bar chart in indigo and lime with clean labels "Q1", "Q2", "Q3", subtle grid lines and generous white space. Modern YC-style presentation slide, crisp vector-like shapes, perfectly legible short typography.',
        negativePrompt:
          'dense paragraphs, 3D clip art, cluttered chart, misspelled labels, watermark',
        modelTags: ['GPT Image', 'ChatGPT', 'Gemini'],
        aspectRatio: '16:9',
        usageNotes: 'Swap in your own metric and labels before exporting.',
        featured: false,
        seoTitle: 'Pitch Deck Hero Slide Visual AI Prompt',
        seoDescription:
          'Generate a clean startup pitch-deck slide with a bold metric and simple ascending chart.',
        promptType: 'visual-productivity',
        difficulty: 'beginner',
        requiresUpload: false,
        useCaseTags: ['social-ads'],
      },
      {
        slug: 'comparison-grid-data-diagram',
        title: 'Comparison Grid Data Diagram',
        summary:
          'Two-column comparison table visual with icons and highlighted winner row.',
        promptText:
          'Design a clean square comparison infographic titled "WHICH PLAN FITS?" with two side-by-side rounded cards labeled "STARTER" and "PRO". Each card lists four short feature lines with minimal check icons, and one feature row highlighted in lime to show the key difference. Light warm-gray background, dark slate type, indigo card accents, consistent spacing, crisp legible short text, modern SaaS comparison graphic.',
        negativePrompt:
          'tiny unreadable text, extra columns, garbled labels, heavy shadows, watermark',
        modelTags: ['GPT Image', 'ChatGPT', 'Gemini'],
        aspectRatio: '1:1',
        usageNotes: 'Use for SaaS comparisons, pricing posts and product carousels.',
        featured: false,
        seoTitle: 'Comparison Grid Data Diagram AI Prompt',
        seoDescription:
          'Create a clean two-column SaaS comparison infographic with legible feature rows.',
        promptType: 'visual-productivity',
        difficulty: 'beginner',
        requiresUpload: false,
        useCaseTags: ['social-ads'],
      },
    ],
  },
];

export const STARTER_PACKS_V2: SeedPackV2[] = [
  {
    slug: 'ecommerce-product-launch-pack',
    title: 'E-Commerce Product Launch Pack',
    summary:
      'Four studio product hero prompts plus a typographic ad poster to launch a product across storefront and paid social.',
    description:
      'A complete one-product launch workflow: start with a faithful studio packshot, move to architectural daylight and dark luxury variations, then finish with a bold typographic sale poster. Use the same uploaded product photo across every prompt so label, color and shape stay consistent.',
    badgeText: '5-Prompt Pack',
    accentColor: '#d8ff38',
    coverImageUrl:
      '/media/gallery/catalog/ecommerce-product-photography/luxury-skincare-marble-hero.webp',
    featured: true,
    sortOrder: 1,
    seoTitle: 'E-Commerce Product Launch Prompt Pack | GPTX.VIP',
    seoDescription:
      'Copy a complete product launch prompt pack: studio packshots, lifestyle lighting, macro details and a typographic product ad poster.',
    seoKeywords: [
      'ecommerce prompt pack',
      'product photography prompt bundle',
      'shopify ai prompts',
    ],
    promptSlugs: [
      'luxury-skincare-marble-hero',
      'minimal-sneaker-floating-studio',
      'matte-ceramic-bottle-shadow-play',
      'watch-macro-dramatic-rim-light',
      'doughnut-flash-sale-ad-poster',
    ],
  },
  {
    slug: 'ai-headshot-suite-prompt-pack',
    title: 'AI Headshot Suite Prompt Pack',
    summary:
      'Studio Rembrandt, daylight loft, high-key beauty, monochrome director and LinkedIn skyline headshots in one pack.',
    description:
      'Upgrade one clean reference photo into a complete headshot set for LinkedIn, company About pages, speaker bios and press kits. Every prompt keeps identity, hairline and natural skin texture intact while varying backdrop, wardrobe and lighting.',
    badgeText: '6-Prompt Pack',
    accentColor: '#34d399',
    coverImageUrl:
      '/media/gallery/catalog/studio-headshots-lighting/rembrandt-charcoal-founder-portrait.webp',
    featured: true,
    sortOrder: 2,
    seoTitle: 'AI Headshot Suite Prompt Pack | GPTX.VIP',
    seoDescription:
      'A six-prompt headshot bundle covering studio, daylight loft, high-key, monochrome and LinkedIn skyline portraits.',
    seoKeywords: ['ai headshot prompt pack', 'linkedin headshot prompts', 'founder headshot bundle'],
    promptSlugs: [
      'rembrandt-charcoal-founder-portrait',
      'sunlit-loft-architect-portrait',
      'crisp-editorial-beauty-closeup',
      'monochrome-creative-director-headshot',
      'linkedin-executive-skyline-headshot',
      'actor-theatrical-warm-key-headshot',
    ],
  },
  {
    slug: 'seasonal-holiday-campaign-pack',
    title: 'Seasonal Holiday Campaign Pack',
    summary:
      'Christmas card, Halloween portrait and Diwali greeting poster prompts for Q4 seasonal content planning.',
    description:
      'Publish and refresh seasonal pages six to eight weeks before each event. This pack bundles warm winter card photography, a cinematic Halloween portrait recipe and a ready-to-print Diwali greeting poster layout.',
    badgeText: '3-Prompt Pack',
    accentColor: '#ef4444',
    coverImageUrl: null,
    featured: false,
    sortOrder: 3,
    seoTitle: 'Seasonal Holiday Campaign Prompt Pack | GPTX.VIP',
    seoDescription:
      'Seasonal AI photo prompt pack for Christmas cards, Halloween costume portraits and Diwali greeting posters.',
    seoKeywords: ['seasonal ai prompts', 'christmas card prompt', 'diwali poster prompt'],
    promptSlugs: [
      'christmas-fireplace-family-card',
      'halloween-vintage-vampire-portrait',
      'diwali-diya-lantern-greeting-poster',
    ],
  },
];
