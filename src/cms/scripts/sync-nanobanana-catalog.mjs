import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CMS_DIR = join(__dirname, '..');
const TMP_DIR = join(CMS_DIR, '.wrangler', 'tmp-catalog-media');
const BUCKET_NAME = 'gptxvip-media';
const D1_NAME = 'gptxvip';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const CATEGORIES = [
  {
    slug: 'ecommerce-product-photography',
    name: 'E-Commerce & Product Photography',
    description:
      'High-converting studio product heroes, luxury skincare podiums, crisp softbox packshots, and dramatic macro lighting prompts built for online stores.',
    badgeText: 'E-Commerce & Ads',
    accentColor: '#d8ff38',
    sortOrder: 1,
    featured: true,
    sourceCategory: 'commercial-product',
    sourceOffset: 0,
    seoTitle: 'E-Commerce & Product Photography AI Prompts | GPTX.VIP',
    seoDescription:
      'Copy studio-grade AI product photography prompts for Shopify, Amazon, skincare, footwear, and commercial ad campaigns.',
    seoKeywords: [
      'ecommerce product photography prompt',
      'ai product photo prompt',
      'studio packshot prompt',
      'nano banana product prompt',
    ],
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
    sortOrder: 2,
    featured: true,
    sourceCategory: 'food',
    sourceOffset: 0,
    seoTitle: 'Food & Culinary Photography AI Prompts | GPTX.VIP',
    seoDescription:
      'Generate mouth-watering restaurant menus, café flat-lays, and delivery app photos with curated AI food prompts.',
    seoKeywords: [
      'ai food photography prompt',
      'restaurant menu photo prompt',
      'nano banana food prompt',
      'culinary flatlay ai prompt',
    ],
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
    sortOrder: 3,
    featured: true,
    sourceCategory: 'portrait-photography',
    sourceOffset: 0,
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
    sortOrder: 4,
    featured: true,
    sourceCategory: 'brand-design',
    sourceOffset: 0,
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
    sortOrder: 5,
    featured: false,
    sourceCategory: 'portrait-photography',
    sourceOffset: 4,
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
      {
        slug: 'crisp-editorial-beauty-closeup',
        title: 'Clean High-Key Magazine Close-Up',
        summary: 'Airy alabaster backdrop with feathered beauty-dish skin rendering.',
        promptText:
          'Preserve authentic facial identity, freckles, and natural expression from the uploaded portrait. High-key editorial close-up against a clean warm off-white seamless paper backdrop. Feathered large softbox key light creating luminous eye catchlights, natural lip and skin texture, shot on 85mm medium format.',
        negativePrompt: 'overexposed forehead, waxy smoothing, deformed ears, watermark',
        modelTags: ['Nano Banana', 'Gemini', 'ChatGPT'],
        aspectRatio: '4:5',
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
    sortOrder: 6,
    featured: false,
    sourceCategory: 'creative-visuals',
    sourceOffset: 0,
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
        usageNotes: 'Works great for SaaS hero art, product launch teasers, and posters.',
        featured: false,
        seoTitle: 'Surreal Chrome & Glass Key Visual Prompt',
        seoDescription: 'Minimalist refractive glass and chrome 3D editorial key visual prompt.',
      },
    ],
  },
];

function sqlStr(val) {
  if (val === null || val === undefined) return 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

function isWebpBytes(buf) {
  return (
    buf.length >= 4096 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  );
}

async function fetchCategoryImageUrls(sourceCategory) {
  const url = `https://www.nanobananapro.org/prompts?category=${encodeURIComponent(sourceCategory)}`;
  const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
  }
  const html = (await res.text()).replace(/\\"/g, '"');
  const matches = html.match(/https:\/\/i\.nanobananapro\.org\/public\/prompts\/[0-9]+\/0\.webp/g) || [];
  return Array.from(new Set(matches));
}

async function downloadValidWebp(url, destPath) {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Referer: 'https://www.nanobananapro.org/' },
  });
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (!isWebpBytes(buf)) return null;
  writeFileSync(destPath, buf);
  return buf.byteLength;
}

function runWrangler(args) {
  const wranglerBin = join(CMS_DIR, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
  execFileSync(process.execPath, [wranglerBin, ...args], {
    cwd: CMS_DIR,
    stdio: 'inherit',
  });
}

async function main() {
  mkdirSync(TMP_DIR, { recursive: true });
  const nowIso = new Date().toISOString();
  const collectionId = 'col-prompt-catalog-previews';

  // Cache scraped URL lists per sourceCategory so portrait-photography is fetched once
  const urlCache = new Map();
  const usedUrls = new Set();
  const manifest = [];
  const sqlLines = [
    '-- Auto-generated by src/cms/scripts/sync-nanobanana-catalog.mjs',
    `INSERT INTO cms_media_collections (id, slug, name, description, color, source_type, created_by, created_at, updated_at)
     VALUES (${sqlStr(collectionId)}, 'prompt-catalog-previews', 'Prompt Catalog Previews', 'Curated AI prompt preview images sourced for GPTX.VIP /catalog libraries.', '#d8ff38', 'app_builtin', 'sync-script', ${sqlStr(nowIso)}, ${sqlStr(nowIso)})
     ON CONFLICT(slug) DO UPDATE SET name = excluded.name, description = excluded.description, updated_at = excluded.updated_at;`,
  ];

  for (const cat of CATEGORIES) {
    if (!urlCache.has(cat.sourceCategory)) {
      console.log(`Fetching category listing: ${cat.sourceCategory} ...`);
      const urls = await fetchCategoryImageUrls(cat.sourceCategory);
      console.log(`  Found ${urls.length} candidate prompt image URLs.`);
      urlCache.set(cat.sourceCategory, urls);
    }
    const candidates = urlCache.get(cat.sourceCategory);
    const catDir = join(TMP_DIR, cat.slug);
    mkdirSync(catDir, { recursive: true });

    let cursor = cat.sourceOffset || 0;
    const assigned = [];

    for (const prompt of cat.prompts) {
      let pickedUrl = null;
      let byteSize = 0;
      const localPath = join(catDir, `${prompt.slug}.webp`);

      while (cursor < candidates.length) {
        const candidate = candidates[cursor++];
        if (usedUrls.has(candidate)) continue;
        const size = await downloadValidWebp(candidate, localPath);
        if (size) {
          pickedUrl = candidate;
          byteSize = size;
          usedUrls.add(candidate);
          break;
        }
      }

      if (!pickedUrl) {
        throw new Error(`Could not find enough valid WebP images for category ${cat.slug} / prompt ${prompt.slug}`);
      }

      const objectKey = `gallery/catalog/${cat.slug}/${prompt.slug}.webp`;
      const publicUrl = `/media/${objectKey}`;
      console.log(`  Uploading ${objectKey} (${Math.round(byteSize / 1024)} KB) ...`);
      runWrangler([
        'r2',
        'object',
        'put',
        `${BUCKET_NAME}/${objectKey}`,
        `--file=${localPath}`,
        '--content-type=image/webp',
        '--cache-control=public, max-age=31536000, immutable',
        '--remote',
      ]);

      const assetId = `asset-${cat.slug}-${prompt.slug}`.slice(0, 80);
      sqlLines.push(
        `INSERT INTO cms_media_assets (id, object_key, public_url, filename, original_filename, mime_type, original_mime_type, converted_to_webp, byte_size, original_byte_size, width, height, alt_text, caption, tags_json, collection_id, conversion_method, source_type, uploaded_by, created_at, updated_at)
         VALUES (${sqlStr(assetId)}, ${sqlStr(objectKey)}, ${sqlStr(publicUrl)}, ${sqlStr(`${prompt.slug}.webp`)}, ${sqlStr(`${prompt.slug}.webp`)}, 'image/webp', 'image/webp', 1, ${byteSize}, ${byteSize}, NULL, NULL, ${sqlStr(prompt.title)}, ${sqlStr(prompt.summary)}, ${sqlStr(JSON.stringify([cat.slug, 'catalog', 'nanobanana']))}, (SELECT id FROM cms_media_collections WHERE slug = 'prompt-catalog-previews' LIMIT 1), 'remote_import', 'app_builtin', 'sync-script', ${sqlStr(nowIso)}, ${sqlStr(nowIso)})
         ON CONFLICT(object_key) DO UPDATE SET public_url = excluded.public_url, byte_size = excluded.byte_size, original_byte_size = excluded.original_byte_size, alt_text = excluded.alt_text, caption = excluded.caption, updated_at = excluded.updated_at;`
      );

      assigned.push({ prompt, sourceUrl: pickedUrl, objectKey, publicUrl, byteSize });
      manifest.push({
        categorySlug: cat.slug,
        promptSlug: prompt.slug,
        sourceUrl: pickedUrl,
        objectKey,
        publicUrl,
        byteSize,
      });
    }

    const cover = assigned[0];
    const catId = `cat-${cat.slug}`;
    sqlLines.push(
      `INSERT INTO prompt_categories (id, slug, name, description, badge_text, accent_color, cover_image_url, cover_image_alt, sort_order, featured, status, seo_title, seo_description, seo_keywords_json, canonical_url, og_image_url, robots, source_type, created_by, created_at, updated_at)
       VALUES (${sqlStr(catId)}, ${sqlStr(cat.slug)}, ${sqlStr(cat.name)}, ${sqlStr(cat.description)}, ${sqlStr(cat.badgeText)}, ${sqlStr(cat.accentColor)}, ${sqlStr(cover.publicUrl)}, ${sqlStr(cat.name)}, ${cat.sortOrder}, ${cat.featured ? 1 : 0}, 'published', ${sqlStr(cat.seoTitle)}, ${sqlStr(cat.seoDescription)}, ${sqlStr(JSON.stringify(cat.seoKeywords))}, ${sqlStr(`https://gptx.vip/catalog/${cat.slug}`)}, ${sqlStr(cover.publicUrl)}, 'index, follow', 'app_builtin', 'sync-script', ${sqlStr(nowIso)}, ${sqlStr(nowIso)})
       ON CONFLICT(slug) DO UPDATE SET name = excluded.name, description = excluded.description, badge_text = excluded.badge_text, accent_color = excluded.accent_color, cover_image_url = excluded.cover_image_url, cover_image_alt = excluded.cover_image_alt, sort_order = excluded.sort_order, featured = excluded.featured, status = 'published', seo_title = excluded.seo_title, seo_description = excluded.seo_description, seo_keywords_json = excluded.seo_keywords_json, canonical_url = excluded.canonical_url, og_image_url = excluded.og_image_url, updated_at = excluded.updated_at;`
    );

    for (const item of assigned) {
      const p = item.prompt;
      const pId = `prm-${p.slug}`;
      sqlLines.push(
        `INSERT INTO prompt_catalog_items (id, category_id, slug, title, summary, prompt_text, negative_prompt, model_tags_json, aspect_ratio, preview_image_url, preview_image_alt, before_image_url, usage_notes, copy_count, featured, status, seo_title, seo_description, seo_keywords_json, canonical_url, og_image_url, robots, source_type, created_by, created_at, updated_at)
         VALUES (${sqlStr(pId)}, (SELECT id FROM prompt_categories WHERE slug = ${sqlStr(cat.slug)} LIMIT 1), ${sqlStr(p.slug)}, ${sqlStr(p.title)}, ${sqlStr(p.summary)}, ${sqlStr(p.promptText)}, ${sqlStr(p.negativePrompt)}, ${sqlStr(JSON.stringify(p.modelTags))}, ${sqlStr(p.aspectRatio)}, ${sqlStr(item.publicUrl)}, ${sqlStr(p.title)}, NULL, ${sqlStr(p.usageNotes)}, 0, ${p.featured ? 1 : 0}, 'published', ${sqlStr(p.seoTitle)}, ${sqlStr(p.seoDescription)}, ${sqlStr(JSON.stringify(cat.seoKeywords))}, ${sqlStr(`https://gptx.vip/catalog/${cat.slug}/${p.slug}`)}, ${sqlStr(item.publicUrl)}, 'index, follow', 'app_builtin', 'sync-script', ${sqlStr(nowIso)}, ${sqlStr(nowIso)})
         ON CONFLICT(slug) DO UPDATE SET category_id = excluded.category_id, title = excluded.title, summary = excluded.summary, prompt_text = excluded.prompt_text, negative_prompt = excluded.negative_prompt, model_tags_json = excluded.model_tags_json, aspect_ratio = excluded.aspect_ratio, preview_image_url = excluded.preview_image_url, preview_image_alt = excluded.preview_image_alt, usage_notes = excluded.usage_notes, featured = excluded.featured, status = 'published', seo_title = excluded.seo_title, seo_description = excluded.seo_description, seo_keywords_json = excluded.seo_keywords_json, canonical_url = excluded.canonical_url, og_image_url = excluded.og_image_url, updated_at = excluded.updated_at;`
      );
    }
  }

  const sqlPath = join(TMP_DIR, 'sync_catalog.sql');
  const manifestPath = join(TMP_DIR, 'manifest.json');
  writeFileSync(sqlPath, sqlLines.join('\n\n'), 'utf8');
  writeFileSync(manifestPath, JSON.stringify({ syncedAt: nowIso, count: manifest.length, items: manifest }, null, 2), 'utf8');

  console.log(`\nExecuting D1 sync SQL (${manifest.length} prompts, ${CATEGORIES.length} categories)...`);
  runWrangler(['d1', 'execute', D1_NAME, '--remote', '--yes', `--file=${sqlPath}`]);

  // Clean up downloaded binary .webp files while preserving manifest.json
  for (const cat of CATEGORIES) {
    const catDir = join(TMP_DIR, cat.slug);
    if (existsSync(catDir)) rmSync(catDir, { recursive: true, force: true });
  }
  console.log(`\nDONE! Uploaded ${manifest.length} WebP images to R2 (${BUCKET_NAME}) and synced D1 (${D1_NAME}).`);
}

main().catch((err) => {
  console.error('SYNC FAILED:', err);
  process.exit(1);
});
