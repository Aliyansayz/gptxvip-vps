/**
 * Typed facet hubs, catalog hub definitions, prompt-type registry and free tool
 * definitions shared by the Worker edge renderer, public API and React SPA.
 */

import {
  normalizeCatalogSlug,
  type CatalogFaqItem,
  type PromptCatalogItemDto,
  type PromptCatalogPromptType,
} from './mediaAndCatalogContracts';

export type CatalogFacetType = 'use-case' | 'style' | 'subject' | 'occasion';

export const CATALOG_FACET_TYPES: readonly CatalogFacetType[] = [
  'use-case',
  'style',
  'subject',
  'occasion',
] as const;

export const CATALOG_FACET_TYPE_META: Record<
  CatalogFacetType,
  { label: string; canonicalSegment: string; pluralSegment: string; heading: string }
> = {
  'use-case': {
    label: 'Use Case',
    canonicalSegment: 'use-case',
    pluralSegment: 'use-cases',
    heading: 'Browse prompts by use case',
  },
  style: {
    label: 'Style',
    canonicalSegment: 'style',
    pluralSegment: 'styles',
    heading: 'Browse prompts by visual style',
  },
  subject: {
    label: 'Subject',
    canonicalSegment: 'subject',
    pluralSegment: 'subjects',
    heading: 'Browse prompts by subject',
  },
  occasion: {
    label: 'Occasion',
    canonicalSegment: 'occasion',
    pluralSegment: 'occasions',
    heading: 'Browse prompts by occasion',
  },
};

export interface CatalogFacetHubDefinition {
  type: CatalogFacetType;
  slug: string;
  name: string;
  /** Short label used for chips and hub cards. */
  summary: string;
  /** Unique 200+ character hub intro rendered on the hub page. */
  intro: string;
  howToUse: string[];
  faqs: CatalogFaqItem[];
  /** Case-insensitive terms used to auto-curate prompts into this hub. */
  matchTerms: string[];
  seoKeywords: string[];
  accentColor: string;
}

export const MIN_FACET_HUB_INDEXABLE_PROMPTS = 8;

export const CATALOG_FACET_HUBS: readonly CatalogFacetHubDefinition[] = [
  // --------------------------------------------------------------------------
  // Use-case hubs
  // --------------------------------------------------------------------------
  {
    type: 'use-case',
    slug: 'product-photography',
    name: 'Product Photography',
    summary: 'Packshots, commercial product heroes and e-commerce scenes',
    intro:
      'Product photography prompts turn a quick phone photo into a studio-ready hero image that converts on Shopify, Amazon, Etsy and paid social. Every prompt in this hub starts with a product-preservation clause, then adds a controlled set: travertine plinths, seamless cycloramas, sunlit architectural shadows or moody obsidian surfaces. Use the prompts for skincare bottles, footwear, watches, jewelry, packaged goods and DTC campaign key visuals, and swap the bracket variables for your own product and backdrop.',
    howToUse: [
      'Upload a clear, well-lit reference photo of your product with the label visible.',
      'Pick a prompt and replace bracket variables with your product name, material and backdrop.',
      'Generate 2–3 variations, keep the label intact, and crop for your storefront aspect ratio.',
    ],
    faqs: [
      {
        question: 'Which AI model is best for product photography prompts?',
        answer:
          'Nano Banana, ChatGPT (GPT Image) and Gemini all preserve uploaded products well. Use ChatGPT or GPT Image when label typography must stay exact, and Nano Banana for fast restaging.',
      },
      {
        question: 'Can I use these prompts for Amazon or Shopify listings?',
        answer:
          'Yes. Upload your own product photo, generate the scene, and keep the product shape, color and label faithful. For marketplace white-background rules, pair the prompt with a clean studio cleanup pass.',
      },
    ],
    matchTerms: [
      'product',
      'packshot',
      'ecommerce',
      'e-commerce',
      'shopify',
      'amazon',
      'skincare',
      'sneaker',
      'travertine',
      'packaging',
      'storefront',
    ],
    seoKeywords: [
      'ai product photography prompt',
      'chatgpt product photo prompt',
      'shopify product image prompt',
      'ecommerce product photography prompt',
      'nano banana product prompt',
    ],
    accentColor: '#d8ff38',
  },
  {
    type: 'use-case',
    slug: 'ai-headshots',
    name: 'AI Headshots & Profile Photos',
    summary: 'LinkedIn headshots, founder portraits and team profile photos',
    intro:
      'AI headshot prompts upgrade a casual selfie into a polished founder portrait, LinkedIn profile photo or speaker bio image without a studio booking. The prompts below lock facial identity, hairline, glasses and skin texture, then specify flattering lighting such as Rembrandt key light, north-window loft daylight or high-key beauty-dish wraps. Use them for LinkedIn, company About pages, press kits, conference bios and team directories — always upload a clear, front-facing reference photo for the most faithful result.',
    howToUse: [
      'Choose a sharp front-facing portrait with even lighting and no heavy filters.',
      'Select a headshot prompt and keep the identity-preservation sentence unchanged.',
      'Generate a few takes, check likeness around the eyes and jawline, then export at 1:1 or 4:5.',
    ],
    faqs: [
      {
        question: 'How do I keep my face consistent in AI headshots?',
        answer:
          'Upload a clear reference photo, include an explicit identity-lock instruction, and avoid prompts that ask for heavy retouching. Review the eyes, hairline and glasses before publishing.',
      },
      {
        question: 'Which aspect ratio is best for LinkedIn?',
        answer:
          'Square 1:1 works for profile avatars and most team pages, while 4:5 portrait framing gives more room for website hero sections and speaker cards.',
      },
    ],
    matchTerms: [
      'headshot',
      'linkedin',
      'profile photo',
      'founder portrait',
      'executive portrait',
      'speaker bio',
      'team portrait',
      'corporate portrait',
      'passport',
      'dating-profile',
      'actor headshot',
      'graduation portrait',
    ],
    seoKeywords: [
      'ai headshot prompt',
      'linkedin profile photo prompt',
      'founder headshot prompt',
      'team headshot prompt',
      'corporate headshot ai',
    ],
    accentColor: '#34d399',
  },
  {
    type: 'use-case',
    slug: 'social-ads',
    name: 'Social Media Ads & Creatives',
    summary: 'Paid social ads, campaign key visuals and creator thumbnails',
    intro:
      'Social ad prompts create scroll-stopping creative for Meta, TikTok, Pinterest, YouTube and Google campaigns without a photoshoot. Each prompt balances a clear subject with negative space for headlines, bold typographic hierarchy and platform-ready aspect ratios. Use the commercial ad prompts for product launches and sale banners, the thumbnail prompts for video covers, and the carousel prompts for educational social series. Swap the copy variables for your brand voice and test two or three layouts against your usual creative.',
    howToUse: [
      'Pick the placement first — 1:1 feed, 4:5 portrait, 9:16 story or 16:9 thumbnail.',
      'Paste the prompt and replace headline, product and brand variables.',
      'Check that text is legible at mobile size, then export each placement separately.',
    ],
    faqs: [
      {
        question: 'Can AI generate legible ad headlines?',
        answer:
          'GPT Image and Nano Banana handle short captions and bold poster typography best. Keep headlines short, put exact copy in quotes, and always proofread generated text before publishing.',
      },
      {
        question: 'Should I generate ads with or without people?',
        answer:
          'Test both. Product-only packshots are fast to iterate, while lifestyle scenes with a person or hand-held product often improve conversion for fashion, food and wellness brands.',
      },
    ],
    matchTerms: [
      'ad creative',
      'social media',
      'social ad',
      'meta ad',
      'tiktok',
      'instagram',
      'youtube thumbnail',
      'pinterest',
      'podcast cover',
      'campaign key visual',
      'sale banner',
      'marketing visual',
      'thumbnail',
      'podcast cover',
      'quote carousel',
      'twitch banner',
      'pinterest',
      'infographic',
      'presentation visual',
    ],
    seoKeywords: [
      'ai ad creative prompt',
      'social media ad prompt',
      'meta ad image prompt',
      'youtube thumbnail prompt',
      'instagram carousel prompt',
    ],
    accentColor: '#f472b6',
  },
  {
    type: 'use-case',
    slug: 'real-estate',
    name: 'Real Estate & Interior Design',
    summary: 'Virtual staging, listing photos and renovation visualizations',
    intro:
      'Real estate prompts transform empty rooms, tired interiors and dull exteriors into listing-ready photography. Use virtual staging prompts to furnish vacant rooms, twilight exterior prompts to add warm window glow and blue-hour sky, and renovation prompts to visualise new kitchens, flooring and paint palettes before work begins. Keep the room geometry, windows and perspective from your reference photo, then swap the style variables for modern minimalist, warm Japandi, coastal or industrial interiors.',
    howToUse: [
      'Upload a wide-angle room or exterior photo with level verticals.',
      'Choose a staging or renovation prompt and describe the target style and materials.',
      'Generate several options, keep architecture faithful, and add a disclaimer for edited listing photos.',
    ],
    faqs: [
      {
        question: 'Can AI virtually stage an empty room?',
        answer:
          'Yes. Upload an empty room photo and ask the model to preserve walls, windows and perspective while adding furniture. Review floor lines and window placement for accuracy.',
      },
      {
        question: 'How do I make exterior listing photos look premium?',
        answer:
          'Use a twilight prompt with warm interior window light, deep blue sky and clean landscaping. Keep the building silhouette and roofline faithful to the original photo.',
      },
    ],
    matchTerms: [
      'real estate',
      'virtual staging',
      'interior design',
      'interior mood board',
      'listing photo',
      'twilight exterior',
      'renovation',
      'architectural render',
      'room',
    ],
    seoKeywords: [
      'virtual staging prompt',
      'real estate photo prompt',
      'interior design ai prompt',
      'renovation before after prompt',
      'twilight listing photo prompt',
    ],
    accentColor: '#38bdf8',
  },
  {
    type: 'use-case',
    slug: 'food-photography',
    name: 'Food & Restaurant Photography',
    summary: 'Menu heroes, delivery app photos and café flat-lays',
    intro:
      'Food photography prompts make casual dish snaps look like editorial menu photography. The hub covers backlit steam, glossy sauce highlights, café marble flat-lays, wood-fired crust texture and dark chiaroscuro dessert styling. Use them for restaurant menus, Uber Eats and DoorDash listings, bakery websites, recipe blogs and Instagram covers. Upload a clean overhead or 45-degree photo of the dish, keep the food shape faithful, and adjust warmth and garnish variables for your cuisine.',
    howToUse: [
      'Photograph the dish in daylight from overhead or a 45-degree angle.',
      'Choose a menu hero, flat-lay or moody dessert prompt and adjust garnish variables.',
      'Generate options, check appetising color and texture, and crop for menu or delivery-app size.',
    ],
    faqs: [
      {
        question: 'What lighting makes AI food photos look appetising?',
        answer:
          'Soft backlight or side light creates steam glow and texture, while harsh on-camera flash flattens food. Prompt for natural window light, gentle shadows and fresh garnish.',
      },
      {
        question: 'Can I use AI edits for restaurant delivery menus?',
        answer:
          'Yes, as long as the dish still represents what customers receive. Preserve portion size and ingredients from your reference photo and avoid adding items that are not served.',
      },
    ],
    matchTerms: [
      'food',
      'restaurant',
      'menu',
      'culinary',
      'café',
      'cafe',
      'dessert',
      'ramen',
      'pizza',
      'matcha',
      'doughnut',
      'donut',
      'coffee',
      'dish',
    ],
    seoKeywords: [
      'ai food photography prompt',
      'restaurant menu photo prompt',
      'delivery app food photo prompt',
      'cafe flat lay prompt',
      'dessert photography prompt',
    ],
    accentColor: '#fb923c',
  },
  {
    type: 'use-case',
    slug: 'photo-restoration',
    name: 'Photo Restoration & Enhancement',
    summary: 'Old photo restoration, colorization, cleanup and relighting',
    intro:
      'Photo restoration prompts repair scanned family photos, colorize black-and-white portraits, remove photobombers and objects, replace dull skies and rescue low-light phone shots. Each prompt instructs the model to preserve facial identity and period details while fixing scratches, fading, noise and uneven exposure. Upload the highest-resolution scan you have, work in small steps rather than asking for everything at once, and keep an untouched original before saving the restored result.',
    howToUse: [
      'Scan the original photo at the highest resolution available and crop obvious borders.',
      'Run one fix per pass: denoise and repair first, then colorize or enhance lighting.',
      'Compare the face against the original before/after and save a copy — never overwrite the source.',
    ],
    faqs: [
      {
        question: 'How do I colorize a black-and-white photo accurately?',
        answer:
          'Describe realistic period-appropriate colors for clothing, skin and environment, then review hands, eyes and jewelry closely. Natural muted palettes usually look more believable than saturated ones.',
      },
      {
        question: 'Can AI restore a badly damaged photo?',
        answer:
          'AI can reconstruct moderate scratches, creases and fading, but severely missing faces need careful review. Restore in stages and keep identity preservation instructions in every prompt.',
      },
    ],
    matchTerms: [
      'restore',
      'restoration',
      'colorize',
      'colorization',
      'old photo',
      'vintage photo',
      'black and white',
      'b&w',
      'photo enhancer',
      'low-light',
      'denoise',
      'remove object',
      'remove background',
      'sky replacement',
      'relight',
    ],
    seoKeywords: [
      'old photo restoration prompt',
      'colorize black and white photo prompt',
      'ai photo enhancer prompt',
      'remove background prompt',
      'photo restoration ai',
    ],
    accentColor: '#a78bfa',
  },
  {
    type: 'use-case',
    slug: 'couples-family-pets',
    name: 'Couples, Family & Pet Portraits',
    summary: 'Couple photos, family portraits, maternity and pet keepsakes',
    intro:
      'Couples, family and pet portrait prompts help you create warm, realistic keepsakes from everyday phone photos. The hub includes golden-hour couple scenes, studio family portraits, maternity and baby milestone ideas, and expressive dog or cat portraits with natural fur detail. Every prompt asks the model to preserve each subject’s likeness and relationships, then adds styling such as coordinated outfits, soft window light or festive backdrops. Use portrait orientation for framing and print at high resolution.',
    howToUse: [
      'Upload a clear photo with all faces visible and evenly lit.',
      'Choose a couple, family or pet prompt and describe outfits, setting and mood.',
      'Review every face and paw for distortion, then upscale the best result for printing.',
    ],
    faqs: [
      {
        question: 'Can AI edit a family photo and keep everyone’s likeness?',
        answer:
          'Yes when every face is visible in the reference photo. Ask the model to preserve each person’s identity and avoid changing facial structure, then review all faces at full size.',
      },
      {
        question: 'What makes pet portraits look realistic?',
        answer:
          'Reference the exact breed, coat pattern, eye color and ear shape, and ask for natural fur texture and studio lighting. Avoid cartoon wording unless you want a stylized illustration.',
      },
    ],
    matchTerms: [
      'couple',
      'couples',
      'family portrait',
      'family of four',
      'pet portrait',
      'dog portrait',
      'cat portrait',
      'puppy',
      'kitten',
      'maternity',
      'baby milestone',
      'wedding portrait',
      'engagement',
    ],
    seoKeywords: [
      'couple photo prompt',
      'family portrait ai prompt',
      'pet portrait prompt',
      'maternity photo prompt',
      'ai couple portrait',
    ],
    accentColor: '#f9a8d4',
  },
  {
    type: 'use-case',
    slug: 'poster-graphic-design',
    name: 'Poster, Ad & Typography Design',
    summary: 'Typographic posters, book covers, banners and brand graphics',
    intro:
      'Poster and typography prompts turn a simple idea or reference product into print-ready advertising art with legible headlines, disciplined grids and intentional negative space. Explore bold matcha and coffee posters, doughnut sale ads, book covers, event flyers, YouTube thumbnails and brand campaign layouts. GPT Image and Nano Banana handle short quoted copy best; keep headlines under six words, specify hierarchy and font character, and proofread every generated character before exporting.',
    howToUse: [
      'Write your exact headline and supporting line in quotes before generating.',
      'Pick a poster layout style and describe color palette, imagery and typography hierarchy.',
      'Proofread text, regenerate any garbled letters, and export at print or social dimensions.',
    ],
    faqs: [
      {
        question: 'Which AI model renders poster text best?',
        answer:
          'GPT Image and Nano Banana currently produce the cleanest short headline typography. Keep text brief, specify exact spelling and layout, and review every character before publishing.',
      },
      {
        question: 'How do I make a typographic poster look professional?',
        answer:
          'Limit yourself to one dominant headline, one supporting line and a clear visual focal point. Ask for generous margins, a consistent grid and a restrained two- or three-color palette.',
      },
    ],
    matchTerms: [
      'poster',
      'typography',
      'typographic',
      'book cover',
      'youtube thumbnail',
      'sale banner',
      'flyer',
      'podcast cover',
      'magazine cover',
      'print layout',
      'graphic design',
    ],
    seoKeywords: [
      'ai poster prompt',
      'product ad poster prompt',
      'typographic poster prompt',
      'book cover ai prompt',
      'sale banner prompt',
    ],
    accentColor: '#facc15',
  },

  // --------------------------------------------------------------------------
  // Style hubs
  // --------------------------------------------------------------------------
  {
    type: 'style',
    slug: 'cinematic',
    name: 'Cinematic Film Looks',
    summary: 'Movie stills, anamorphic bokeh and teal-and-amber grading',
    intro:
      'Cinematic prompts recreate the language of film stills: anamorphic lenses, practical neon reflections, tungsten window glow and restrained color grading. Use these looks when a portrait or product scene needs narrative mood rather than clean studio polish. The prompts specify lens focal length, aperture, lighting direction and film stock characteristics while preserving identity from your reference photo. Pair them with 16:9 or 2.39:1 for cinematic frames and keep skin texture natural rather than over-sharpened.',
    howToUse: [
      'Upload a clear portrait or scene reference with the subject well separated from the background.',
      'Pick a cinematic look and keep the identity-lock sentence at the start of the prompt.',
      'Choose a wide or portrait aspect ratio and generate several lighting variations.',
    ],
    faqs: [
      {
        question: 'How do I get a real cinematic look instead of a heavy filter?',
        answer:
          'Describe lighting, lens and film response — rim light, halation, gentle grain and controlled contrast — rather than stacking neon or HDR words. Keep skin tones natural.',
      },
      {
        question: 'What aspect ratio feels most cinematic?',
        answer:
          '16:9 and 21:9 evoke cinema frames, while 3:4 and 4:5 cinematic portraits work better on social feeds and posters.',
      },
    ],
    matchTerms: [
      'cinematic',
      'film still',
      'anamorphic',
      'noir',
      '35mm',
      'neon rain',
      'teal-and-amber',
      'diner',
      'moonlit',
      'city bokeh',
    ],
    seoKeywords: [
      'cinematic portrait prompt',
      'cinematic ai photo prompt',
      '35mm film look prompt',
      'anamorphic portrait prompt',
      'movie still ai prompt',
    ],
    accentColor: '#2dd4bf',
  },
  {
    type: 'style',
    slug: '3d-figurine',
    name: '3D Figurines & Collectible Styles',
    summary: 'Action figure boxes, claymation, blind-box toys and dioramas',
    intro:
      '3D figurine prompts transform a person, pet or product into collectible-style art: blister-box action figures, claymation characters, blind-box vinyl toys, toy-brick portraits and miniature dioramas. Use descriptive style language instead of trademarked studio or toy names, and upload a clear reference photo so the character remains recognisable. Include material cues such as matte vinyl, painted clay, brushed wood or frosted glass, plus soft studio lighting and shallow macro depth of field for a tactile, photographed-object feel.',
    howToUse: [
      'Upload a clear portrait, pet or product reference photo.',
      'Choose a figure format — blister box, blind-box toy or miniature diorama.',
      'Describe materials and scale, then generate a square 1:1 image for packaging or social sharing.',
    ],
    faqs: [
      {
        question: 'Can I make an action figure box from a photo?',
        answer:
          'Yes. Ask for a collectible blister-card package with the figure visible inside, preserve recognisable features from the reference photo, and keep any card text generic or blank to avoid garbled lettering.',
      },
      {
        question: 'Why avoid trademarked toy names in prompts?',
        answer:
          'Trademarked names can trigger refusals or odd brand artifacts. Describe the construction instead — “toy brick mini-figure”, “matte vinyl blind-box collectible” or “claymation character”.',
      },
    ],
    matchTerms: [
      '3d figurine',
      'figurine',
      'action figure',
      'collectible',
      'blind-box',
      'blind box',
      'claymation',
      'miniature diorama',
      'diorama',
      'toy brick',
      'vinyl toy',
      '3d render',
    ],
    seoKeywords: [
      '3d figurine prompt',
      'action figure box prompt',
      'claymation prompt',
      'miniature diorama prompt',
      'blind box toy prompt',
    ],
    accentColor: '#c084fc',
  },
  {
    type: 'style',
    slug: 'watercolor-illustration',
    name: 'Watercolor, Sketch & Illustration',
    summary: 'Watercolor washes, graphite sketches, ink linework and anime',
    intro:
      'Illustration prompts convert photos into hand-crafted art: wet-on-wet watercolor blooms, fine graphite crosshatching, sepia fountain-pen linework, paper-cut layers and clean anime-inspired portraits. Each prompt specifies paper tooth, pigment behavior and line weight so the output feels like a physical artwork rather than a digital filter. Use these styles for editorial hero art, print shop products, book illustrations and distinctive profile avatars while preserving the subject’s recognisable silhouette and expression.',
    howToUse: [
      'Upload a well-lit portrait or object photo with a clear silhouette.',
      'Pick watercolor, graphite, ink or illustration style and keep paper/material details.',
      'Choose a portrait aspect ratio and generate a few variations for texture and line quality.',
    ],
    faqs: [
      {
        question: 'How do I make an AI watercolor look hand painted?',
        answer:
          'Mention cold-pressed or cotton-rag paper, wet-on-wet pigment blooms, dry-brush edges and natural paper tooth. Avoid words like “3D render” or “neon glow”.',
      },
      {
        question: 'Can I preserve facial likeness in an illustrated portrait?',
        answer:
          'Yes. Start with an identity-preservation sentence, then ask for the illustration style to follow the reference subject’s proportions, hair and expression.',
      },
    ],
    matchTerms: [
      'watercolor',
      'gouache',
      'ink wash',
      'graphite',
      'sketch',
      'crosshatch',
      'illustration',
      'anime',
      'paper-cut',
      'painterly',
      'pencil',
    ],
    seoKeywords: [
      'watercolor portrait prompt',
      'graphite sketch ai prompt',
      'anime photo prompt',
      'ink illustration prompt',
      'paper cut art prompt',
    ],
    accentColor: '#60a5fa',
  },
  {
    type: 'style',
    slug: 'luxury-editorial',
    name: 'Luxury Editorial & Brand Design',
    summary: 'High-fashion lookbooks, packaging systems and magazine layouts',
    intro:
      'Luxury editorial prompts create the restrained visual language of premium brands: architectural courtyards, tactile paper stock, embossed packaging, gallery-framed posters and magazine-grade composition. Use them for lookbooks, brand identity mockups, product packaging sets, campaign imagery and portfolio case studies. The prompts call for medium-format rendering, muted palettes, careful negative space and realistic material grain. Upload a product, logo or portrait reference so brand colors, typography and subject identity stay consistent across the series.',
    howToUse: [
      'Upload a product, logo artwork or portrait with clear brand colors.',
      'Pick an editorial layout — courtyard lookbook, packaging lineup or gallery poster.',
      'Keep a consistent palette and generate a small series for a cohesive campaign.',
    ],
    faqs: [
      {
        question: 'How do I keep brand colors consistent across AI images?',
        answer:
          'Upload a clear logo or product reference, describe exact colors in words, and reuse the same lighting and palette sentence across the whole set.',
      },
      {
        question: 'Can AI mock up packaging with my logo?',
        answer:
          'Yes. Upload a transparent logo or existing label, ask the model to emboss it onto the packaging without redrawing it, and inspect spelling on every render.',
      },
    ],
    matchTerms: [
      'editorial',
      'luxury',
      'lookbook',
      'packaging',
      'brand identity',
      'magazine',
      'campaign',
      'brand poster',
      'collateral',
    ],
    seoKeywords: [
      'luxury brand ai prompt',
      'packaging mockup prompt',
      'editorial fashion photo prompt',
      'brand identity mockup prompt',
      'magazine layout ai prompt',
    ],
    accentColor: '#38bdf8',
  },
  {
    type: 'style',
    slug: 'film-look',
    name: '35mm & Vintage Film Look',
    summary: 'Portra warmth, Cinestill halation, Polaroid flash and grain',
    intro:
      'Film-look prompts reproduce the color science and texture of analog photography — Portra warmth, Cinestill tungsten halation, Polaroid direct flash, soft grain and gentle highlight roll-off. Use them on portraits, couples, travel and lifestyle photos when digital images feel too clinical. Describe the film stock characteristics, lens, time of day and lighting direction while keeping skin tones natural and avoiding heavy HDR or beauty smoothing. Works across ChatGPT, Gemini, Nano Banana and Midjourney image editing.',
    howToUse: [
      'Choose a daytime or evening reference photo with clear subject lighting.',
      'Select a film stock look and keep lighting direction consistent with your photo.',
      'Generate a few takes and pick one with natural grain and believable skin color.',
    ],
    faqs: [
      {
        question: 'Which film stocks are easiest for AI to imitate?',
        answer:
          'Describe characteristics rather than relying on names: warm daylight negative film, high-speed tungsten stock with red halation, instant instant-film flash or faded 1970s color. Names can help but details matter more.',
      },
      {
        question: 'How much grain should I ask for?',
        answer:
          'Ask for fine, organic film grain and soft halation. Avoid “heavy grain” on faces because it can obscure likeness and look like noise.',
      },
    ],
    matchTerms: [
      '35mm film',
      'film grain',
      'portra',
      'cinestill',
      'polaroid',
      'dx-70',
      'sx-70',
      'vintage 70s',
      'analog',
      'film look',
    ],
    seoKeywords: [
      '35mm film prompt',
      'polaroid ai prompt',
      'vintage film look prompt',
      'cinestill 800t prompt',
      'film grain portrait prompt',
    ],
    accentColor: '#f59e0b',
  },
  {
    type: 'style',
    slug: 'studio-lighting',
    name: 'Studio Lighting Setups',
    summary: 'Rembrandt key, softbox wraps, high-key beauty and rim light',
    intro:
      'Studio lighting prompts teach AI image editors how to shape a subject with controlled light: Rembrandt key light, feathered beauty-dish close-ups, clean high-key backdrops, dual strip-box rim lighting and dramatic single-window falloff. Use these prompts for headshots, product packshots and premium portraits when you need repeatable, professional illumination. Every prompt names the modifier, direction, fill level and backdrop tone so outputs stay consistent across generations and models.',
    howToUse: [
      'Upload a sharp reference photo with a neutral expression.',
      'Pick a lighting recipe and adjust backdrop tone or clothing variables.',
      'Compare 2–3 outputs for catchlights, shadow shape and skin texture.',
    ],
    faqs: [
      {
        question: 'What is Rembrandt lighting in simple terms?',
        answer:
          'It is a single key light placed about 45 degrees from the subject and slightly above eye level, creating a small triangle of light on the shadowed cheek.',
      },
      {
        question: 'How do I stop AI studio portraits looking plastic?',
        answer:
          'Ask for natural skin pores, micro-imperfections and true-to-life color, and avoid words like “airbrushed”, “porcelain skin” or “beauty filter”.',
      },
    ],
    matchTerms: [
      'studio lighting',
      'softbox',
      'octabox',
      'rembrandt',
      'high-key',
      'beauty dish',
      'cyclorama',
      'key light',
      'headshot lighting',
    ],
    seoKeywords: [
      'studio lighting prompt',
      'rembrandt lighting prompt',
      'softbox portrait prompt',
      'high key portrait prompt',
      'product studio lighting prompt',
    ],
    accentColor: '#34d399',
  },

  // --------------------------------------------------------------------------
  // Subject hubs
  // --------------------------------------------------------------------------
  {
    type: 'subject',
    slug: 'founders',
    name: 'Founders & Executives',
    summary: 'LinkedIn founders, executives and team headshots',
    intro:
      'Founder and executive portrait prompts focus on approachable authority: clean charcoal backdrops, natural window light, confident posture and faithful likeness for LinkedIn, About pages, press kits and speaker profiles. The set includes studio Rembrandt portraits, daylight loft environmental portraits, monochrome director headshots and high-key press images. Upload a clear front-facing photo, keep the identity-preservation sentence intact, and choose a wardrobe variable that matches your industry.',
    howToUse: [
      'Upload a clear front-facing head-and-shoulders photo without heavy filters.',
      'Pick studio, daylight loft or monochrome look and set industry-appropriate wardrobe.',
      'Review likeness, glasses and hairline, then export square and portrait crops.',
    ],
    faqs: [
      {
        question: 'Which founder headshot style builds the most trust?',
        answer:
          'Approachable environmental portraits with daylight and a relaxed expression work well for About pages, while dark studio Rembrandt portraits feel more formal for financial or enterprise contexts.',
      },
      {
        question: 'Can I create a matching team headshot set?',
        answer:
          'Yes. Use the same lighting recipe and backdrop sentence for every team member, then keep crop and aspect ratio identical across the set.',
      },
    ],
    matchTerms: [
      'founder',
      'executive',
      'corporate',
      'team headshot',
      'speaker bio',
      'company portrait',
      'director portrait',
      'architect portrait',
    ],
    seoKeywords: [
      'founder headshot prompt',
      'executive portrait prompt',
      'corporate team headshot prompt',
      'speaker bio photo prompt',
      'linkedin founder portrait',
    ],
    accentColor: '#34d399',
  },
  {
    type: 'subject',
    slug: 'men',
    name: "Men's Fashion & Portraits",
    summary: 'Suit portraits, streetwear editorials and menswear looks',
    intro:
      'Men’s fashion and portrait prompts cover wardrobe-led looks: old-money blazer portraits, sneaker editorials, leather-jacket night scenes, smart-casual office fits and candid street-style walking shots. Each prompt keeps the wearer’s identity faithful while restyling wardrobe, location and lighting. Upload a full- or three-quarter-body reference for outfit swaps, describe fabric and fit precisely, and pick 3:4 or 4:5 framing for lookbook and social use.',
    howToUse: [
      'Upload a clear full-body or three-quarter photo in neutral clothing.',
      'Choose a menswear look and describe fabric, fit and setting.',
      'Keep facial identity and body proportions fixed while swapping wardrobe and location.',
    ],
    faqs: [
      {
        question: 'Can AI swap outfits while keeping my face and body?',
        answer:
          'Yes. Reference the exact face and proportions, specify the new garments and fit, and review hands, seams and collars for artifacts before sharing.',
      },
      {
        question: 'What is the old-money aesthetic in prompt terms?',
        answer:
          'Think quiet tailoring: navy blazer, cream knit, tailored trousers, leather loafers, heritage textures and muted warm colors in an understated setting.',
      },
    ],
    matchTerms: [
      "men's fashion",
      'mens fashion',
      'menswear',
      "men's suit",
      'mens suit',
      'streetwear',
      'blazer',
      'sneaker editorial',
      'men portrait',
      "men's portrait",
    ],
    seoKeywords: [
      "men's fashion ai prompt",
      'streetwear photo prompt',
      'mens suit prompt',
      'old money aesthetic prompt',
      'men portrait prompt',
    ],
    accentColor: '#0ea5e9',
  },
  {
    type: 'subject',
    slug: 'women',
    name: "Women's Fashion & Aesthetics",
    summary: 'Editorial fashion, red carpet gowns and aesthetic lookbooks',
    intro:
      'Women’s fashion and aesthetic prompts explore high-fashion editorials, vintage 70s film looks, soft natural “clean girl” styling, red-carpet evening gowns and streetwear lookbooks. Use a well-lit portrait or full-body reference and keep the identity-lock clause unchanged while specifying garment silhouette, fabric sheen, makeup restraint and location. The prompts work well for lookbooks, moodboards, brand campaigns and social content when you need variety without booking a studio.',
    howToUse: [
      'Upload a clear portrait or full-body reference with simple clothing.',
      'Pick an editorial, vintage or aesthetic direction and describe fabric and setting.',
      'Generate variations, check face and hands closely, and keep a consistent color palette.',
    ],
    faqs: [
      {
        question: 'How do I prompt the clean-girl aesthetic?',
        answer:
          'Ask for luminous natural skin, soft neutral makeup, sleek hair, minimal gold jewelry, cream or white wardrobe and soft morning daylight — avoid heavy glamour retouching.',
      },
      {
        question: 'Can I create red-carpet editorial images from a selfie?',
        answer:
          'Yes, though a waist-up reference gives better garment proportions. Specify structured satin or silk, soft flash photography and a step-and-repeat or marble architectural backdrop.',
      },
    ],
    matchTerms: [
      "women's fashion",
      'womens fashion',
      'womenswear',
      'clean girl aesthetic',
      'editorial fashion',
      'vintage 70s',
      'evening gown',
      'red carpet',
      'women portrait',
      "women's portrait",
      'high-fashion',
    ],
    seoKeywords: [
      "women's fashion prompt",
      'clean girl aesthetic prompt',
      'editorial fashion photo prompt',
      'vintage aesthetic prompt',
      'red carpet portrait prompt',
    ],
    accentColor: '#fb7185',
  },
  {
    type: 'subject',
    slug: 'couples',
    name: 'Couples',
    summary: 'Golden-hour couple photos, engagements and date-night portraits',
    intro:
      'Couple photo prompts create romantic, natural portraits for engagements, anniversaries, date nights and festive cards. The prompts preserve both faces and their relationship while suggesting styling such as coordinated neutral outfits, golden-hour backlight, cobblestone streets, studio backdrops or traditional celebration attire. Upload a clear photo of the two of you together, describe the setting and mood, and review eye lines and hand placement before printing or sharing.',
    howToUse: [
      'Upload a clear photo of both people together with faces visible.',
      'Choose a setting and mood, and describe coordinated outfits.',
      'Check both faces and hands carefully, then export portrait or landscape framing.',
    ],
    faqs: [
      {
        question: 'Can AI edit a couple photo from two separate pictures?',
        answer:
          'Modern editors can combine references, but starting with a photo where both faces are clear gives the most consistent result. Ask the model to preserve both identities explicitly.',
      },
      {
        question: 'What lighting flatters couple portraits most?',
        answer:
          'Soft golden-hour backlight with gentle rim glow or diffused window light creates warmth while keeping both faces evenly readable.',
      },
    ],
    matchTerms: [
      'couple photo',
      'couple portrait',
      'couple prompt',
      'golden-hour couple',
      'indian couple',
      'engagement',
      'date night',
      'anniversary',
    ],
    seoKeywords: [
      'couple photo prompt',
      'ai couple portrait prompt',
      'golden hour couple prompt',
      'engagement photo ai prompt',
      'romantic couple prompt',
    ],
    accentColor: '#f9a8d4',
  },
  {
    type: 'subject',
    slug: 'family',
    name: 'Family & Milestones',
    summary: 'Family portraits, maternity, baby milestones and graduations',
    intro:
      'Family and milestone prompts help preserve everyday moments in polished portraits: studio family-of-four setups, candid home mornings, maternity glow portraits, baby milestone photos, graduation and school portraits. Each prompt emphasises individual likeness, natural skin texture and harmonious wardrobe colors so group images feel cohesive. Upload a clear photo where every face is visible, describe family size and ages, and keep poses relaxed rather than stiff.',
    howToUse: [
      'Upload a well-lit group photo with every face clearly visible.',
      'Describe family members, outfits and setting, and ask to preserve each likeness.',
      'Review every face and hand at full resolution before printing or framing.',
    ],
    faqs: [
      {
        question: 'How do I keep everyone’s face consistent in a family portrait?',
        answer:
          'Use a source photo with all faces visible, explicitly ask to preserve each person’s identity, and avoid changing ages or facial structure during styling.',
      },
      {
        question: 'What wardrobe colors work best for family photos?',
        answer:
          'Coordinated muted tones — cream, olive, denim, camel, soft navy — photograph well together without matching outfits too literally.',
      },
    ],
    matchTerms: [
      'family portrait',
      'family of four',
      'family photo',
      'maternity',
      'baby milestone',
      'newborn',
      'graduation',
      'school portrait',
      'yearbook',
      'kids portrait',
    ],
    seoKeywords: [
      'family portrait ai prompt',
      'maternity photo prompt',
      'baby milestone photo prompt',
      'graduation portrait prompt',
      'family photo editing prompt',
    ],
    accentColor: '#fbbf24',
  },
  {
    type: 'subject',
    slug: 'pets',
    name: 'Pets',
    summary: 'Dog portraits, cat portraits and playful pet keepsakes',
    intro:
      'Pet portrait prompts celebrate dogs, cats, puppies and kittens with studio-quality lighting and natural fur detail. Create classic oil-painting-style pet portraits, editorial studio headshots, seasonal card images or playful adventure scenes while keeping breed, coat markings, eye color and ear shape faithful to your reference photo. Upload a clear pet photo at eye level for the best likeness, and avoid over-smoothing fur so whiskers and texture stay believable.',
    howToUse: [
      'Upload a sharp pet photo taken at eye level with visible markings.',
      'Choose studio, seasonal or painterly style and describe coat details.',
      'Check eyes, ears and paws for odd artifacts, then export square or portrait framing.',
    ],
    faqs: [
      {
        question: 'How do I keep my pet’s markings accurate in AI art?',
        answer:
          'Upload a clear reference and mention exact coat pattern, eye color and ear shape. Tell the model to preserve markings and natural fur texture.',
      },
      {
        question: 'Can I make a pet portrait for a holiday card?',
        answer:
          'Yes. Combine a pet studio prompt with a seasonal setting such as a warm fireplace, festive knit or snowy window light and leave space for a greeting.',
      },
    ],
    matchTerms: [
      'pet portrait',
      'dog portrait',
      'cat portrait',
      'puppy',
      'kitten',
      'dog photo',
      'cat photo',
      'pet photo',
    ],
    seoKeywords: [
      'pet portrait prompt',
      'dog portrait ai prompt',
      'cat portrait prompt',
      'pet photo editing prompt',
      'pet studio portrait prompt',
    ],
    accentColor: '#f97316',
  },
  {
    type: 'subject',
    slug: 'travel',
    name: 'Travel & Vacation',
    summary: 'European streets, beaches, mountain vistas and landmark edits',
    intro:
      'Travel photo prompts take your vacation snaps from ordinary to editorial: cobblestone European streets, tropical beaches at golden hour, mountain overlooks, café candid moments and landmark shots with distracting tourists removed. Each prompt keeps the traveller’s identity and clothing faithful while enhancing location mood, light and color. Upload a clear travel portrait, describe the destination atmosphere, and choose a wide aspect ratio for landscapes or portrait framing for social posts.',
    howToUse: [
      'Upload a clear travel portrait or landmark photo.',
      'Choose a destination scene and describe lighting, season and atmosphere.',
      'Keep identity faithful and remove distracting elements, then crop for social or print.',
    ],
    faqs: [
      {
        question: 'Can AI remove tourists from a landmark photo?',
        answer:
          'Yes. Ask to remove background crowds while preserving the architecture, lighting and the main subject. Review edge details around railings and signage.',
      },
      {
        question: 'How do I make travel photos look less like snapshots?',
        answer:
          'Describe golden-hour light, a cinematic color palette, lens perspective and atmosphere such as mist or warm stone. Keep composition natural.',
      },
    ],
    matchTerms: [
      'travel',
      'vacation',
      'beach',
      'cobblestone',
      'landmark',
      'mountain overlook',
      'café travel',
      'honeymoon',
      'street photography',
    ],
    seoKeywords: [
      'travel photo prompt',
      'european street photo prompt',
      'beach vacation ai prompt',
      'landmark portrait prompt',
      'travel photo editing prompt',
    ],
    accentColor: '#14b8a6',
  },

  // --------------------------------------------------------------------------
  // Occasion hubs
  // --------------------------------------------------------------------------
  {
    type: 'occasion',
    slug: 'christmas',
    name: 'Christmas & Holiday Cards',
    summary: 'Festive family cards, holiday portraits and cozy seasonal scenes',
    intro:
      'Christmas and holiday prompt ideas help you create cards, social posts and family keepsakes without a seasonal studio session. Explore cozy fireplace portraits, snowy window light, matching knit outfits, festive table scenes and elegant greeting-card layouts with space for your message. Publish and refresh seasonal pages six to eight weeks before December so search engines can index them in time. Upload clear reference photos and keep faces faithful while swapping outfits, backdrops and lighting.',
    howToUse: [
      'Upload a clear portrait or family photo with faces visible.',
      'Choose a cozy indoor or snowy outdoor scene and add outfit variables.',
      'Leave clean space for a holiday greeting and export at print card resolution.',
    ],
    faqs: [
      {
        question: 'When should Christmas prompt pages be published?',
        answer:
          'Publish and internally link seasonal hubs by early October, six to eight weeks before December, so they have time to be crawled and ranked before holiday search demand peaks.',
      },
      {
        question: 'How do I create a family holiday card with AI?',
        answer:
          'Upload a group photo, preserve every face, place the family in a warm festive scene and request clean negative space for your greeting. Add text in a design tool for crisp typography.',
      },
    ],
    matchTerms: [
      'christmas',
      'xmas',
      'holiday card',
      'festive',
      'santa',
      'snowy',
      'christmas card',
      'holiday portrait',
    ],
    seoKeywords: [
      'christmas ai photo prompts',
      'holiday card ai prompt',
      'christmas portrait prompt',
      'festive family photo prompt',
      'christmas card photo prompt',
    ],
    accentColor: '#ef4444',
  },
  {
    type: 'occasion',
    slug: 'new-year-2027',
    name: 'New Year 2027',
    summary: 'New Year 2027 posters, countdown portraits and vision boards',
    intro:
      'New Year 2027 prompts cover countdown party posters, elegant midnight portraits, sunrise “new year new me” visuals and 2027 vision-board collages. Use them for personal brand posts, event flyers, gym and coaching campaigns, restaurant menus and social countdowns. Keep typography short and exact, choose bold type-led layouts or clean photographic scenes, and update dates carefully so “2027” appears correctly. Publish ahead of December search spikes and pair with resolution, wellness and celebration prompts.',
    howToUse: [
      'Decide whether you want a poster, portrait or collage layout.',
      'Set the headline and year exactly, then describe palette and mood.',
      'Proofread the year and export square, story and print-friendly versions.',
    ],
    faqs: [
      {
        question: 'How do I get “2027” to render correctly in an AI poster?',
        answer:
          'Use GPT Image or Nano Banana, put “2027” in quotes within the prompt, keep surrounding text short, and regenerate if any digit is malformed.',
      },
      {
        question: 'What is a 2027 vision board prompt?',
        answer:
          'It is a collage-style layout combining goals, places, words and aspirational imagery in a clean grid. Describe the mood, palette and big theme rather than dozens of tiny details.',
      },
    ],
    matchTerms: [
      'new year 2027',
      'new year',
      '2027',
      'vision board',
      'countdown',
      'midnight',
      'resolution',
    ],
    seoKeywords: [
      'new year 2027 photo prompt',
      'new year 2027 poster prompt',
      '2027 vision board prompts',
      'new year countdown ai prompt',
      'new year portrait prompt',
    ],
    accentColor: '#eab308',
  },
  {
    type: 'occasion',
    slug: 'halloween',
    name: 'Halloween',
    summary: 'Costume portraits, spooky editorial scenes and pumpkin visuals',
    intro:
      'Halloween photo prompts deliver costume portraits, moody spooky editorials, pumpkin-patch scenes and playful monster-inspired transformations for October content. Keep the person’s identity faithful while changing styling, lighting and atmosphere using fog, candlelight, twilight skies and vintage horror-film color palettes. Use these ideas for party invitations, social posts and creator thumbnails. Start publishing in late August and early September to catch early costume-search traffic.',
    howToUse: [
      'Upload a clear portrait with good lighting for costume edits.',
      'Choose a spooky, folk-horror or playful autumn direction.',
      'Keep makeup and costume descriptive rather than relying on copyrighted characters.',
    ],
    faqs: [
      {
        question: 'How do I create a Halloween costume portrait without copyrighted characters?',
        answer:
          'Describe generic archetypes — vintage vampire, witch, ghostly bride, pumpkin-king or folk-horror stranger — and avoid naming studios, films or franchise characters.',
      },
      {
        question: 'What makes Halloween images look cinematic?',
        answer:
          'Use low-key candlelight or misty twilight, muted teal and amber grading, soft film grain and atmospheric haze. Keep faces readable rather than crushed by darkness.',
      },
    ],
    matchTerms: [
      'halloween',
      'costume portrait',
      'spooky',
      'pumpkin',
      'haunted',
      'witch',
      'autumn portrait',
    ],
    seoKeywords: [
      'halloween ai photo prompt',
      'halloween costume prompt',
      'spooky portrait prompt',
      'pumpkin patch photo prompt',
      'halloween invitation prompt',
    ],
    accentColor: '#f97316',
  },
  {
    type: 'occasion',
    slug: 'valentines-day',
    name: "Valentine's Day",
    summary: 'Couple portraits, romantic cards and February campaigns',
    intro:
      'Valentine’s Day prompt ideas cover romantic couple portraits, soft blush editorial scenes, floral studio sets, gift and jewelry product shots, and greeting-card layouts with room for a personal message. Use them for February social content, café and restaurant menus, florist campaigns and couple keepsakes. Keep styling elegant with soft window light, roses, silk ribbons and tonal red or blush palettes. Publish and refresh hubs by late December to catch January planning searches.',
    howToUse: [
      'Upload a clear couple photo or product reference.',
      'Choose a romantic studio, café or floral setting and palette.',
      'Generate a few options, preserve identities and add clean space for a card message.',
    ],
    faqs: [
      {
        question: 'When should Valentine’s Day prompts go live?',
        answer:
          'Publish by late December or early January, six weeks before February 14, and internally link from couple, gift and restaurant hubs.',
      },
      {
        question: 'How do I create a Valentine’s card around a couple photo?',
        answer:
          'Upload a clear photo, keep both faces faithful, set a soft romantic scene and leave clean negative space for your greeting. Add final typography in a design tool.',
      },
    ],
    matchTerms: [
      'valentine',
      'valentines',
      "valentine's",
      'romantic couple',
      'red saree',
      'date night',
      'roses',
      'love letter',
    ],
    seoKeywords: [
      "valentine's couple prompt",
      'valentine photo ai prompt',
      'romantic couple portrait prompt',
      'valentine card prompt',
      'valentines floral studio prompt',
    ],
    accentColor: '#e11d48',
  },
  {
    type: 'occasion',
    slug: 'eid-ramadan',
    name: 'Eid & Ramadan',
    summary: 'Eid greetings, Ramadan lantern scenes and modest fashion portraits',
    intro:
      'Eid and Ramadan prompt ideas support greeting posters, iftar table photography, lantern-lit interiors, mosque architecture and elegant modest-fashion portraits. The prompts celebrate warm gold and emerald palettes, crescent motifs, date fruit and lantern light while keeping people’s identity and clothing modest and accurate. Use them for brand greetings, café and halal restaurant menus, event flyers and seasonal social posts. Publish before Ramadan begins so pages rank during the month of planning and celebration.',
    howToUse: [
      'Choose a portrait, food or poster use case first.',
      'Describe lanterns, crescent details, dates and a warm gold or emerald palette.',
      'Keep greeting text short and proofread Arabic or script typography carefully.',
    ],
    faqs: [
      {
        question: 'How do I make an Eid greeting poster with AI?',
        answer:
          'Use a clean layout prompt with lanterns, crescent geometry and warm gold details, put the greeting in quotes, keep text short and proofread the result carefully before sharing.',
      },
      {
        question: 'Can I use these prompts for restaurant iftar menus?',
        answer:
          'Yes. Upload your actual dish photo and use an iftar table prompt with warm lantern light, dates and traditional tableware while keeping the food faithful.',
      },
    ],
    matchTerms: [
      'eid',
      'ramadan',
      'iftar',
      'lantern',
      'modest fashion',
      'crescent',
      'halal',
      'suhoor',
    ],
    seoKeywords: [
      'eid photo ai prompt',
      'ramadan poster prompt',
      'iftar food photography prompt',
      'eid greeting card prompt',
      'ramadan lantern prompt',
    ],
    accentColor: '#22c55e',
  },
  {
    type: 'occasion',
    slug: 'diwali',
    name: 'Diwali',
    summary: 'Diya lights, rangoli, festive portraits and greeting posters',
    intro:
      'Diwali prompt ideas bring together diya lamps, rangoli patterns, marigold garlands, warm gold light and elegant festive portraits for greeting cards, brand posts, restaurant campaigns and family memories. Upload a clear portrait or product photo, keep identity and details faithful, and describe a warm glowing palette with soft bokeh lights. Use the poster layouts for clean greeting typography and the portrait prompts for seasonal social content. Publish ahead of the festival season to capture early searches.',
    howToUse: [
      'Pick a portrait, product, food or greeting-poster direction.',
      'Describe diyas, rangoli, marigolds and a warm gold-and-maroon palette.',
      'Keep text minimal and proofread any greeting before exporting.',
    ],
    faqs: [
      {
        question: 'What colors work best in Diwali prompts?',
        answer:
          'Warm gold, marigold orange, deep maroon, emerald and terracotta pair well with glowing lamps and soft bokeh. Avoid muddy shadows so faces and rangoli detail stay readable.',
      },
      {
        question: 'Can I create a Diwali greeting card from a family photo?',
        answer:
          'Yes. Upload a clear group photo, preserve every face, set a warm festive interior with diyas and leave clean space for a greeting added in your design tool.',
      },
    ],
    matchTerms: [
      'diwali',
      'rangoli',
      'diya',
      'deepavali',
      'festival of lights',
      'marigold',
    ],
    seoKeywords: [
      'diwali photo prompt',
      'diwali greeting card ai prompt',
      'rangoli ai poster prompt',
      'diya portrait prompt',
      'diwali festival photography prompt',
    ],
    accentColor: '#f59e0b',
  },
  {
    type: 'occasion',
    slug: 'birthday',
    name: 'Birthdays & Celebrations',
    summary: 'Birthday invitations, party portraits and cake-smash photos',
    intro:
      'Birthday prompts cover party invitations, cake-smash portraits, milestone birthday posters, festive table scenes and playful studio portraits. Choose from editorial balloon backdrops, warm candle-lit celebrations and bold typographic invitation layouts with space for names, dates and venue details. Upload a clear portrait or dessert photo, keep faces and cake details faithful, and keep any generated text short and spelled exactly before inviting guests.',
    howToUse: [
      'Choose invitation, portrait or party-food layout.',
      'Describe theme, colors, age milestone and setting.',
      'Proofread name, date and age text carefully before sending or printing.',
    ],
    faqs: [
      {
        question: 'How do I make a birthday invitation with AI?',
        answer:
          'Prompt for a clean invitation layout with generous negative space, place your short headline in quotes, then add exact event details in a design tool for crisp typography.',
      },
      {
        question: 'What is a cake-smash photo prompt?',
        answer:
          'It is a playful studio portrait of a baby or toddler with a simple cake, soft pastel backdrop and natural messy icing detail. Keep the setting safe, warm and candid.',
      },
    ],
    matchTerms: [
      'birthday',
      'birthday invitation',
      'party invitation',
      'cake smash',
      'milestone birthday',
      'anniversary party',
    ],
    seoKeywords: [
      'birthday invitation ai prompt',
      'birthday photo prompt',
      'party invitation poster prompt',
      'cake smash photo prompt',
      'birthday portrait prompt',
    ],
    accentColor: '#ec4899',
  },
  {
    type: 'occasion',
    slug: 'back-to-school',
    name: 'Back-to-School & Graduation',
    summary: 'School portraits, graduation announcements and campus photos',
    intro:
      'Back-to-school and graduation prompts cover polished school portraits, cap-and-gown announcement photos, campus editorial scenes, teacher classroom visuals and playful first-day-of-school signs. Keep student identity and age faithful, specify uniform or casual wardrobe, and choose bright natural light or classic studio backdrops. Publish in mid-July to capture late-summer and autumn search demand, and pair with graduation and family subject hubs.',
    howToUse: [
      'Upload a clear portrait with natural lighting.',
      'Choose school portrait, campus scene or graduation announcement layout.',
      'Keep age and identity faithful, proofread any sign text, and export print or social sizes.',
    ],
    faqs: [
      {
        question: 'Can AI create a graduation announcement photo?',
        answer:
          'Yes. Upload a clear portrait, ask for a cap-and-gown editorial portrait with clean space for text, and add school names and dates in a design editor for accuracy.',
      },
      {
        question: 'How do I keep a school photo looking age-appropriate?',
        answer:
          'Ask the model to preserve the person’s exact age and natural skin texture, use simple wardrobe and lighting, and avoid heavy glamour retouching.',
      },
    ],
    matchTerms: [
      'back to school',
      'school portrait',
      'graduation',
      'yearbook',
      'campus',
      'first day of school',
      'student portrait',
    ],
    seoKeywords: [
      'back to school photo prompt',
      'school portrait ai prompt',
      'graduation announcement prompt',
      'graduation portrait prompt',
      'yearbook photo prompt',
    ],
    accentColor: '#3b82f6',
  },
];

const FACET_HUB_LOOKUP = new Map<string, CatalogFacetHubDefinition>();
for (const hub of CATALOG_FACET_HUBS) {
  FACET_HUB_LOOKUP.set(`${hub.type}:${hub.slug}`, hub);
}

export function isCatalogFacetType(raw: string | null | undefined): raw is CatalogFacetType {
  const key = String(raw || '').trim().toLowerCase();
  return CATALOG_FACET_TYPES.includes(key as CatalogFacetType);
}

export function listCatalogFacetHubs(type?: CatalogFacetType): CatalogFacetHubDefinition[] {
  if (!type) return [...CATALOG_FACET_HUBS];
  return CATALOG_FACET_HUBS.filter((hub) => hub.type === type);
}

export function getCatalogFacetHub(
  type: CatalogFacetType,
  slug: string | null | undefined
): CatalogFacetHubDefinition | null {
  const key = String(slug || '').trim().toLowerCase();
  if (!key) return null;
  return FACET_HUB_LOOKUP.get(`${type}:${key}`) ?? null;
}

export function getCatalogFacetHubBySlug(
  slug: string | null | undefined
): CatalogFacetHubDefinition | null {
  const key = String(slug || '').trim().toLowerCase();
  if (!key) return null;
  return CATALOG_FACET_HUBS.find((hub) => hub.slug === key) ?? null;
}

function promptFacetTags(
  prompt: PromptCatalogItemDto,
  type: CatalogFacetType
): string[] {
  switch (type) {
    case 'use-case':
      return prompt.useCaseTags ?? [];
    case 'style':
      return prompt.styleTags ?? [];
    case 'subject':
      return prompt.subjectTags ?? [];
    case 'occasion':
      return prompt.occasionTags ?? [];
  }
}

export function promptMatchesFacetHub(
  prompt: PromptCatalogItemDto,
  hub: CatalogFacetHubDefinition
): boolean {
  const explicit = new Set(
    promptFacetTags(prompt, hub.type).map((tag) => normalizeCatalogSlug(tag))
  );
  if (explicit.has(hub.slug)) return true;

  const haystack = [
    prompt.title,
    prompt.summary,
    prompt.promptText,
    prompt.usageNotes,
    prompt.categorySlug || '',
    prompt.categoryName || '',
    ...(prompt.useCaseTags ?? []),
    ...(prompt.styleTags ?? []),
    ...(prompt.subjectTags ?? []),
    ...(prompt.occasionTags ?? []),
    ...(prompt.modelTags ?? []),
  ]
    .join(' ')
    .toLowerCase();

  return hub.matchTerms.some((term) => haystack.includes(term.toLowerCase()));
}

export function listFacetHubMatches(
  prompts: PromptCatalogItemDto[],
  type?: CatalogFacetType
): Array<{ hub: CatalogFacetHubDefinition; prompts: PromptCatalogItemDto[]; indexable: boolean }> {
  return listCatalogFacetHubs(type).map((hub) => {
    const matched = prompts.filter((prompt) => promptMatchesFacetHub(prompt, hub));
    return {
      hub,
      prompts: matched,
      indexable: isFacetHubIndexable(hub, matched.length),
    };
  });
}

export function isFacetHubIndexable(
  hub: CatalogFacetHubDefinition,
  promptCount: number
): boolean {
  return (
    promptCount >= MIN_FACET_HUB_INDEXABLE_PROMPTS &&
    hub.intro.replace(/\s+/g, ' ').trim().length >= 200 &&
    hub.faqs.length >= 1
  );
}

/** Prompt types / formats the catalog can produce and label. */
export interface PromptTypeDefinition {
  value: PromptCatalogPromptType;
  label: string;
  summary: string;
}

export const PROMPT_TYPE_DEFINITIONS: readonly PromptTypeDefinition[] = [
  {
    value: 'identity-edit',
    label: 'Identity-Lock Personal Edit',
    summary:
      'Preserve face, hairline, skin tone and proportions while changing setting, wardrobe or lighting.',
  },
  {
    value: 'before-after',
    label: 'Before → After Transformation',
    summary:
      'Restoration, colorization, relighting, cleanup or enhancement with a before image.',
  },
  {
    value: 'style-transform',
    label: 'Viral Style Transformation',
    summary:
      '3D figurine, claymation, watercolor, graphite, anime, paper-cut or diorama restyles.',
  },
  {
    value: 'commercial-output',
    label: 'Commercial Output Prompt',
    summary:
      'Shopify/Amazon packshots, ad creatives, menu heroes, staging and packaging mockups.',
  },
  {
    value: 'typographic-ad',
    label: 'Typographic Poster / Ad',
    summary:
      'Bold headline posters, book covers, thumbnails, banners and sale creative.',
  },
  {
    value: 'seasonal-event',
    label: 'Seasonal / Event Prompt',
    summary:
      'Christmas, New Year 2027, Valentine’s, Halloween, Eid/Ramadan, Diwali and birthdays.',
  },
  {
    value: 'model-variant-set',
    label: 'Model-Variant Prompt Set',
    summary:
      'One concept with tuned prompt variants for ChatGPT, Gemini/Nano Banana, Midjourney and Flux.',
  },
  {
    value: 'workflow-recipe',
    label: 'Multi-Step Recipe / Workflow',
    summary:
      'Ordered multi-prompt recipes such as packshot → lifestyle scene → typographic ad.',
  },
  {
    value: 'prompt-pack',
    label: 'Prompt Pack / Collection',
    summary: 'Curated bundle of prompts around one outcome, seasonal event or audience.',
  },
  {
    value: 'visual-productivity',
    label: 'Visual Productivity Prompt',
    summary:
      'Infographics, diagrams, slide visuals and social carousels for text+image models.',
  },
];

export const PROMPT_TYPE_VALUES = PROMPT_TYPE_DEFINITIONS.map(
  (definition) => definition.value
) as [PromptCatalogPromptType, ...PromptCatalogPromptType[]];

export function isPromptCatalogPromptType(raw: unknown): raw is PromptCatalogPromptType {
  return (
    typeof raw === 'string' &&
    (PROMPT_TYPE_VALUES as string[]).includes(raw)
  );
}

/** Free tool pages (/tools/:slug). */
export interface CatalogToolDefinition {
  slug: string;
  name: string;
  h1: string;
  summary: string;
  intro: string;
  howToUse: string[];
  faqs: CatalogFaqItem[];
  seoKeywords: string[];
  accentColor: string;
}

export const CATALOG_TOOLS: readonly CatalogToolDefinition[] = [
  {
    slug: 'headshot-prompt-generator',
    name: 'AI Headshot Prompt Generator',
    h1: 'AI Headshot Prompt Generator',
    summary:
      'Build a tailored LinkedIn or founder headshot prompt by picking setting, lighting, wardrobe and backdrop.',
    intro:
      'The GPTX.VIP AI Headshot Prompt Generator turns a few clicks into a complete identity-preserving studio prompt for ChatGPT, Gemini, Nano Banana or Midjourney. Choose your use (LinkedIn, founder page, team directory, speaker bio), lighting style and wardrobe, then copy the finished prompt and attach a clear reference photo. The generated prompt always keeps facial likeness, hairline and natural skin texture intact while restyling the backdrop and light.',
    howToUse: [
      'Pick the headshot purpose, lighting style, backdrop and wardrobe.',
      'Copy the generated prompt and attach a clear front-facing reference photo.',
      'Generate 2–3 takes, review likeness, and export square or 4:5 crops.',
    ],
    faqs: [
      {
        question: 'Is this headshot prompt generator free?',
        answer:
          'Yes. Generate and copy as many headshot prompts as you need, then paste them into your preferred AI image editor.',
      },
      {
        question: 'Which photo should I upload with the generated prompt?',
        answer:
          'Use a sharp, front-facing photo with even lighting and no heavy filters. A plain background and neutral expression give the model the cleanest identity reference.',
      },
    ],
    seoKeywords: [
      'ai headshot prompt generator',
      'linkedin headshot prompt generator',
      'founder headshot prompt',
      'free ai headshot prompt',
    ],
    accentColor: '#34d399',
  },
  {
    slug: 'product-photo-prompt-generator',
    name: 'Product Photo Prompt Generator',
    h1: 'AI Product Photo Prompt Generator',
    summary:
      'Create a studio-ready product photography prompt with backdrop, lighting and campaign style.',
    intro:
      'The GPTX.VIP Product Photo Prompt Generator builds a complete commercial prompt for your product image: choose product category, surface, lighting mood and output placement, and the tool returns a copy-ready prompt with a label-preservation clause. Use it for Shopify heroes, Amazon listings, Meta ads and seasonal campaigns, then attach a clean phone photo of your product and generate. Every output keeps shape, color and printed packaging faithful to your reference.',
    howToUse: [
      'Choose your product type, surface, lighting and placement.',
      'Copy the generated prompt and attach a clear product photo.',
      'Generate variations, keep the label sharp, and export for your storefront size.',
    ],
    faqs: [
      {
        question: 'Can I use the generated prompt for Amazon or Shopify?',
        answer:
          'Yes. The prompt preserves your product and label; for marketplace white-background rules choose the clean studio backdrop option.',
      },
      {
        question: 'Which models work best with this product prompt?',
        answer:
          'ChatGPT (GPT Image) and Nano Banana handle product preservation and label text well. Gemini is great for fast restaging and lifestyle scenes.',
      },
    ],
    seoKeywords: [
      'product photo prompt generator',
      'ai product photography prompt generator',
      'shopify product image prompt',
      'ecommerce photo prompt tool',
    ],
    accentColor: '#d8ff38',
  },
  {
    slug: 'prompt-improver',
    name: 'AI Photo Prompt Improver',
    h1: 'AI Photo Prompt Improver',
    summary:
      'Upgrade a rough photo-editing idea into a detailed identity-safe, camera-aware prompt.',
    intro:
      'The GPTX.VIP Prompt Improver expands a short idea like “make my portrait look cinematic” into a structured photo-editing prompt with subject preservation, lighting, lens, environment, negative prompt and aspect-ratio guidance. Paste your rough idea, choose a target style and model, and copy the improved prompt into ChatGPT, Gemini or Nano Banana with your reference photo attached.',
    howToUse: [
      'Type your rough photo-editing idea in plain language.',
      'Choose a target look and AI model, then generate.',
      'Paste the improved prompt with your uploaded reference photo.',
    ],
    faqs: [
      {
        question: 'What makes a good AI photo editing prompt?',
        answer:
          'A clear preservation clause for the subject, specific lighting and lens language, one coherent setting, and a short negative prompt listing what to avoid.',
      },
      {
        question: 'Does the improver invent details I did not ask for?',
        answer:
          'It adds only standard photographic structure around your idea — lighting, lens, quality and preservation language. You can edit any generated clause before copying.',
      },
    ],
    seoKeywords: [
      'ai photo prompt improver',
      'prompt generator for ai photo editing',
      'improve chatgpt photo prompt',
      'ai image prompt builder',
    ],
    accentColor: '#38bdf8',
  },
];

export function getCatalogTool(slug: string | null | undefined): CatalogToolDefinition | null {
  const key = String(slug || '').trim().toLowerCase();
  return CATALOG_TOOLS.find((tool) => tool.slug === key) ?? null;
}
