# GPTX.VIP SEO Strategy — Prompt Catalog (2026)

**Prepared:** 2026-12-22
**Scope:** `/catalog`, `/blog`, model hubs, new prompt/catalog types
**Data sources:** Live GPTX.VIP MCP audit (SEO suite, catalog, articles, redirects, 404s, IndexNow, media, plugins) + rendered/raw HTML checks + direct competitor research (PromptPlum, YouMind, God of Prompt, AIPRM, PromptFolder, PromptDrive, OpenArt).

---

## 1. Executive Summary

GPTX.VIP has a clean, metadata-complete catalog (100/100 catalog SEO audit) but is competing in a market where the direct leader, **PromptPlum**, already has **1,720 prompts and 300+ library pages**, and **YouMind** has **30,000+ prompts** across model, media and use-case hubs.

GPTX currently has **6 categories and 27 prompts**. The metadata is not the bottleneck — **scale, crawlability, taxonomy, and search-intent coverage are**.

### The 5 things that matter most
1. **Fix the SPA SEO shell (P0).** Every URL — `/`, `/catalog`, a category, a prompt, a blog post — currently returns the same static HTML: same title, same description, same `canonical="https://gptx.vip/"`, only 1 JSON-LD block, and no rendered content. Prompt/category/blog pages must get route-specific titles, canonicals, OG tags, JSON-LD, real `<a href>` links and 404 statuses at the edge or via prerender.
2. **Build the model + use-case hub layer.** "Gemini photo editing prompts" and "ChatGPT photo editing prompts" are the #1 entry keywords in this niche. GPTX only has a client-side filter chip; it needs indexable hubs: `/catalog/model/gemini`, `/catalog/model/chatgpt`, `/catalog/model/nano-banana`, etc.
3. **Expand from 27 → 300+ quality prompts in 90 days** with a consistent production template (before/after image, identity-lock clause, tested model version, per-model variant, FAQ, related prompts).
4. **Attack under-served high-intent clusters:** identity/personal photo edits (AI headshots, LinkedIn, couples, family, pets, outfit transfer), seasonal/occasion hubs, photo restoration, real estate staging, typography/ad posters, and 3D/toy transformations.
5. **Turn on discoverability infrastructure:** Google/Bing verification, IndexNow, trend/seasonal pages, Pinterest distribution, free tools, and guides that internally link to every hub and prompt.

---

## 2. Live GPTX.VIP Audit (via GPTX MCP + raw HTML)

### 2.1 Catalog state
| Metric | Live value |
|---|---|
| Prompt categories | 6 (all published, all featured) |
| Published prompts | 27 |
| Prompts per category | E-commerce 4 · Food 7 · Cinematic 4 · Editorial 4 · Headshots 4 · Digital art 4 |
| Catalog SEO audit score | 100/100 (metadata complete) |
| Prompts with before-image | 3 of 27 (the 3 matcha/doughnut poster prompts) |
| Prompts with `usageNotes` | All 27, usually 1 sentence |
| Total recorded copies (`copyCount`) | 0 across all prompts |
| Model tags used | ChatGPT, Gemini, Nano Banana, Midjourney, Flux, plus `GPT IMG-2` and `insMind` on 3 prompts |
| UI model filter chips | `all`, ChatGPT, Gemini, Midjourney, Nano Banana, Flux (does **not** include `GPT IMG-2` / `insMind`) |
| Published blog articles | 1 (`9-products-images-ai-prompt`, Dec 20 2026) — **orphaned** (0 inbound internal links) |
| Sitemap URLs | 47 (includes `/workspace`, `/resources/usecases`, `/guide`, `/code_concepts/general`, legal pages) |
| Redirects / 404 logs / IndexNow logs | 0 / 0 / 0 |
| IndexNow | **Disabled**, no key |
| Search verification | Pinterest set; **Google, Bing, Yandex blank** |
| SEO suite | Enabled (robots editor, dynamic sitemap with images, redirects, 404 monitor, breadcrumb + FAQ schema flags) |
| Media collections | 3 (`ai-prompts-for-photography` 9, `food-prompt` 8, `prompt-catalog-previews` 24) |

### 2.2 Critical issues found
1. **All routes serve the same HTML head.** Raw fetch of `/`, `/catalog`, `/catalog/ecommerce-product-photography`, a prompt URL, and the blog article all return: title `GPTX.VIP — Curated AI Photo Editing & Visual Prompt Catalog`, description = homepage description, `canonical = https://gptx.vip/`, and only the homepage `WebSite/Organization/WebApplication` JSON-LD. No prompt text or article body is in the initial HTML.
2. **Catalog navigation is JS buttons, not crawlable `<a href>` links.** Category/prompt navigation uses `history.pushState` on `<button>`s, so crawlers get no HTML link graph for the catalog.
3. **Category keywords are duplicated across prompts.** Every prompt inside a category shares the same `seoKeywords` array (e.g., all 4 e-commerce prompts carry the same 4 keywords), creating cannibalization and missing long-tail coverage.
4. **Titles are art-directed, not query-matched.** Examples: "Anamorphic Neon Rain Close-Up", "Charcoal Studio Rembrandt Key Light", "Obsidian Macro Luxury Product Hero" — searchers use phrases like "ChatGPT cinematic portrait prompt" or "founder LinkedIn headshot prompt".
5. **Taxonomy inconsistency.** 3 prompts have `GPT IMG-2` and `insMind` model tags that are absent from the UI filter list; no canonical model slugs.
6. **Thin trust signals.** 24 of 27 prompts have no before-image; no author/byline; no "last tested" date; no model-version tested; no visible "how we test" page.
7. **Blog is a single orphan.** No guides feeding the catalog; no comparison/alternatives pages; no seasonal content.
8. **Indexing plumbing incomplete.** GOOGLE/BING verification blank, IndexNow off, sitemap includes unrelated/thin app pages, lastmod values do not reflect real content changes.
9. **Cloudflare-managed robots.txt blocks ClaudeBot, GPTBot, Google-Extended, Anthropic-ai, etc.** (`Content-Signal: search=yes, ai-train=no, use=reference`). Search engines are allowed, but AI-answer crawlers are restricted — a deliberate decision must be made if GPTX wants citations in ChatGPT/Gemini answers.
10. **No copy/usage signal.** All `copyCount` are 0. Either traffic is near zero or copy tracking is not wired to the UI path — verify before relying on "trending/popular" sorting.

---

## 3. Competitor Landscape — GPT & Gemini Prompt Websites

> Directly fetched on 2026-12-22. Numbers are what the live pages displayed.

| Competitor | Scale & positioning | URL / taxonomy patterns | SEO strengths | Where GPTX can beat them |
|---|---|---|---|---|
| **PromptPlum** (direct clone target) | 1,720 prompts; Gemini 1,612 tool prompts, ChatGPT 177; free + one-time Premium | `/library/<facet>/` (300+ libraries: men's-fashion 430, gemini-prompt 354, portraits 308, chatgpt-photo-prompts 162, christmas 44, linkedin-profile-picture 35…), `/tools/gemini/`, `/tools/chatgpt/`, `/prompt/<slug>/` | "350+ Best Gemini AI Photo Editing Prompts 2026 (Trending & Popular)" titles; CollectionPage + CreativeWork JSON-LD; model hub pages; trend/seasonal prompts (Christmas, New Year 2027, Doctor Doom); creator bylines; one-click copy; identity-match prompts; social on Pinterest/Instagram/Threads/Telegram/WhatsApp | PromptPlum's libraries are mostly very broad fashion/portrait tags with thin intros. GPTX can win commercial/use-case and "tested before/after + model-specific variant" queries, and has an existing CMS/SEO suite for faster programmatic scale. |
| **YouMind** | 30,000+ prompts; Image 36,601 / Video 13,960 / Webpage 851 | `/prompts`, `/prompts/<slug>`, model hubs `/nano-banana-pro-prompts` (15,868), `/gpt-image-2-prompts` (18,153), curated packs `/prompts-pack/<slug>`, `/tools/image-to-prompt` | Three-axis taxonomy: **media × model × use-case/style**; model hub titles like "Nano Banana Pro Prompts: 10,000+ Free Examples"; weekly "Hottest This Week"; curated packs (Christmas cards, 2027 Vision Board, AI art posters); daily freshness; AI prompt search | YouMind is a broad AI workspace; photo-editing depth is shallow per niche. GPTX can be the specialist for "photo edit prompts with before/after proof" and own specific commercial outcomes. |
| **God of Prompt** | 8,000+ prompts, 21 categories, 49 products/toolkits, 100k+ subscribers | `/prompt-library`, faceted `/prompt-library/tool/gemini`, `/category/marketing`, `/for/entrepreneurs`, strong `/blog` + `/guides` + programmatic "best AI tools/skills/MCPs" listicles | Multi-facet library by tool/category/audience; 6 JSON-LD blocks incl. CollectionPage + BreadcrumbList; guides and comparison content; email funnel; "preferred source on Google" | Text/business prompts are its focus; visual prompts are secondary. GPTX can mirror the facet + guide engine in the visual niche. |
| **AIPRM** | 5,400+ public prompts, 2M+ users, Chrome extension | `/prompts/`, category/use-case prompt pages, 18 hreflang locales, `/ai-glossary/`, `/versus/`, statistics/research hubs | Best-in-class technical SEO: hreflang, breadcrumb schema, **research/statistics link magnets** ("AI statistics", "OpenAI statistics"), comparison pages, glossary, tutorials | AIPRM is text prompts for ChatGPT/Claude, not visual. GPTX can use the same link-bait tactics (tools, data studies) in photo prompts. |
| **PromptFolder** | AI prompt manager + public prompt pages + free tools | `/u/<user>/<id>/` public prompt pages, `/chatgpt-prompt-helper/`, `/midjourney-prompt-helper/`, `/chatgpt-detector/`, `/youtube-summarizer/`, `/learn/` | Free tools as top-of-funnel link magnets; prompt manager utility; blog | Tools are generic; GPTX can build photo-specific tools (headshot/product/restoration prompt builders). |
| **PromptDrive** | Prompt collaboration SaaS + free prompt library | WordPress `/prompt-library/`, blog | B2B collaboration angle; content marketing; Google Workspace-style office SEO | Not a consumer photo-prompt destination. |
| **OpenArt** | AI creator studio (Nano Banana Pro, GPT Image, Seedance, Kling) | `/suite/...`, templates feed, arena leaderboard, blog | Product-led SEO around every model launch; templates/use-case cards (Product Ads, Real Estate, UGC Ads, Short Film) | It is a generator, not a copy-paste prompt catalog. GPTX can rank for "prompt" queries and send users to their tools. |

### 3.1 What competitors do that GPTX does not
- **Model hub pages** as primary landing pages (Gemini, ChatGPT, Nano Banana, GPT Image, Midjourney, Flux).
- **Hundreds of long-tail library pages** (subject / style / aesthetic / occasion / profession), not 6 broad categories.
- **Curated prompt packs** (seasonal, goal-based bundles) that earn links and convert.
- **Count + year + benefit in title tags** ("350+ Best Gemini AI Photo Editing Prompts 2026").
- **Identity-preserving personal-photo prompts** (face-match, couple, baby, outfit transfer) — the dominant demand in this niche.
- **Trend/seasonal publishing cadence** (New Year 2027, Christmas, Halloween, movie/trend tie-ins).
- **Free tools** (image-to-prompt, prompt generator) and **strong guides/blog** with internal links.
- **Research/statistics pages and comparison pages** as link magnets (AIPRM).
- **Pinterest + short-video distribution** (PromptPlum runs Pinterest/Instagram/Threads/Telegram/WhatsApp).

### 3.2 Patterns to copy vs. avoid
**Copy:** model hubs, faceted libraries with unique intros, prompt packs, seasonal hubs, before/after visuals, one-click copy, creator/editor bylines, free tools, guide cluster, research link bait, Pinterest distribution.

**Avoid:** 300 thin library pages with duplicated intros (PromptPlum's weakness); tag spam; unsupported trademark styles; prompts without proof/tests; glossary/about pages with zero relation to catalog.

---

## 4. Positioning & Keyword Strategy

### 4.1 Positioning
**"The tested, before/after AI photo-editing prompt library for ChatGPT and Gemini — copy, paste, get the exact look."**

Wedge vs. competitors:
- PromptPlum = volume of looks, little proof.
- YouMind = broad AI workspace (image + video + web).
- God of Prompt/AIPRM = text/business prompts.
- **GPTX = visual proof + model-specific variants + commercial outcomes (product, food, headshot, ads).**

### 4.2 Keyword clusters and owning page types

| Cluster | Example queries | Owner page type |
|---|---|---|
| Model + photo editing | gemini photo editing prompts, chatgpt photo editing prompts, nano banana prompts, gpt image prompts, flux image prompts, midjourney photo prompts | **Model hubs** `/catalog/model/<model>` |
| Commercial / e-commerce | AI product photography prompt, ChatGPT product photo prompt, Shopify product image prompt, AI food photography prompt, restaurant menu photo prompt, virtual staging prompt | Category + **use-case hubs** `/catalog/use-case/<slug>` |
| Identity / personal edits | AI headshot prompt, LinkedIn profile photo prompt, founder headshot prompt, couple photo prompt, family portrait AI prompt, pet portrait prompt, outfit transfer prompt, old photo restoration prompt | Use-case hubs + category libraries |
| Styles / transformations | cinematic portrait prompt, 35mm film prompt, 3D figurine prompt, claymation photo prompt, watercolor portrait prompt, action figure box prompt, anime photo prompt, paper cut art prompt | **Style hubs** `/catalog/style/<style>` |
| Subject / audience | men's fashion prompt, women's fashion prompt, men's portrait prompt, couple prompt, family prompt, travel photo prompt | **Subject libraries** `/catalog/subject/<subject>` |
| Occasion / seasonal | Christmas AI photo prompts, New Year 2027 photo prompt, Halloween AI photo prompt, Valentine's couple prompt, Eid poster prompt, Diwali photo prompt, birthday invitation prompt | **Occasion hubs** `/catalog/occasion/<occasion>` |
| Bundles / outcomes | product photography prompt pack, founder headshot prompt pack, Christmas card prompt pack, 2027 vision board prompts | **Pack pages** `/catalog/packs/<slug>` |
| Tools / tasks | product photo prompt generator, AI headshot prompt generator, image to prompt, prompt improver | **Tool pages** `/tools/<slug>` |
| Informational / commercial research | best ChatGPT image prompts 2026, how to edit photos with Gemini, how to keep face consistent in Nano Banana, best AI photo prompt library, PromptPlum alternatives | **Guides / blog** `/guides/<slug>` or `/blog/<slug>` |

### 4.3 Keyword rules for every page
- One **primary keyword** per page, mapped to one URL; no two catalogs/hubs/guides target the same head term.
- Title tag formula for hubs: `{N}+ {Primary Keyword} ({Year}) — Tested & Copy-Ready | GPTX.VIP` (keep ≤ 60–65 chars; put count/year in H1 if title overflows).
- Title formula for prompts: `{Outcome} AI Prompt for {Model}` + optional `({Style})`; keep the art-directed name as H1/creative subtitle, not as the only title.
- Meta description: lead with the outcome + model + "copy in one click" + proof ("tested", "before/after").
- Each prompt gets a **unique** keyword set; category/hub owns the head term, prompts own long-tail variants.

---

## 5. Site Architecture & Catalog Types to Build

### 5.1 Recommended URL architecture
```
/                                                    → catalog-first homepage
/catalog                                             → all libraries + model hubs + trending
/catalog/model/:model                                → ChatGPT, Gemini, Nano Banana, GPT Image, Midjourney, Flux
/catalog/use-case/:useCase                           → product-photography, ai-headshots, social-ads, real-estate…
/catalog/style/:style                                → cinematic, 3d-figurine, watercolor, poster-design…
/catalog/subject/:subject                            → men, women, couple, family, pets, travel
/catalog/occasion/:occasion                          → christmas, new-year-2027, halloween, valentines-day…
/catalog/packs/:slug                                 → curated bundles (cross-category)
/catalog/:category                                   → keep existing 6 as "flagship libraries" (canonical)
/catalog/:category/:promptSlug                       → single canonical prompt page
/catalog/new  and  /catalog/trending                 → freshness pages (auto-updated)
/tools/:toolSlug                                     → free generators / utilities
/guides/:slug  (or /blog/:slug)                      → how-to + comparisons linking to hubs/prompts
```

**Facet indexation rules (avoid index bloat):**
- Publish/index a facet hub only when it has **≥ 8 quality prompts**, a **unique 200–350 word intro**, FAQ block, curated ordering and at least 3 internal links from other hubs/guides.
- Below threshold: `noindex, follow`, omit from sitemap. Never index query-param filters (`?model=`).
- Prompt URLs stay single-canonical; hubs list prompt cards and link to the canonical prompt URL.

### 5.2 New catalog types (page templates) — priority order

| # | Catalog type | Template contents | Why it wins |
|---|---|---|---|
| 1 | **Model Hub** (`/catalog/model/:model`) | H1 "{Model} Photo Editing Prompts (N)", intro on how the model handles reference photos/editing, best prompts grid, prompt-variant tab per prompt, "how to use with {model}" 3-step block, FAQ, links to use-case hubs | Captures "gemini photo editing prompts", "chatgpt photo editing prompts", "nano banana prompts" — the highest-intent head terms |
| 2 | **Use-Case Hub** (`/catalog/use-case/:slug`) | Job-to-be-done intro, before/after gallery, outcome checklist, prompts sorted by quality, related guide, FAQ | Matches commercial intent ("product photography prompt", "headshot prompt") and converts |
| 3 | **Style / Subject Library** (`/catalog/style/:slug`, `/catalog/subject/:slug`) | Style explanation + "what to type", sample gallery, parameters/aspect ratios, prompt list | Mirrors PromptPlum's 300+ library playbook but with proof and unique intros |
| 4 | **Occasion Hub** (`/catalog/occasion/:slug`) | Countdown/seasonal intro, trending prompts, gift/event use cases, "publish 6–8 weeks before the event" | Captures spikes (Christmas, New Year 2027, Halloween, Valentine's, Eid, Diwali) |
| 5 | **Prompt Pack / Collection** (`/catalog/packs/:slug`) | Bundle story, 8–12 prompts, "copy all", before/after hero, price/free, bundle schema | YouMind's pack strategy; higher dwell time, email capture and backlink asset |
| 6 | **Prompt Detail v2** (upgrade existing) | H1 outcome title, before/after slider or two-image block, prompt box with **per-model variants** (ChatGPT/Gemini/Nano Banana/…), input requirements, tested model+version+date, negative prompt, editable variables, step-by-step, copy counter, FAQ, related prompts, author byline, breadcrumbs | Fixes thin content, matches query intent, increases copy rate and internal link graph |
| 7 | **Trending / New** (`/catalog/new`, `/catalog/trending`) | Auto-generated "new this week", "most copied", "trending styles" | Freshness signals + repeat visits (YouMind "Hottest This Week") |
| 8 | **Free Tool page** (`/tools/:slug`) | Interactive generator/utility with unique intro, how-to, examples linking to matching prompts | Link magnet (image-to-prompt, headshot prompt generator, product-photo prompt generator, prompt improver) |
| 9 | **Guide / Comparison** (`/guides/:slug`, `/blog/:slug`) | How-to with screenshots, "best … prompts 2026" listicles, "PromptPlum alternatives", "ChatGPT vs Gemini photo editing" comparisons, FAQ + breadcrumb schema | Captures informational queries and funnels to hubs; fixes the orphan-blog problem |
| 10 | **Creator/Author pages** (later, phase 3) | Public contributor profile + submitted prompts, moderation queue | UGC scale like PromptPlum/AIPRM — only after moderation/QA is ready |
| 11 | **Localized catalog hubs** (later) | `/es/catalog/...`, `/hi/catalog/...`, hreflang | AIPRM ranks in 18 locales; big expansion lever once English core is stable |
| 12 | **Video / motion prompt catalog** (later) | Separate `/catalog/video/...` or `/video-prompts` catalog type | Adjacent expansion (Veo/Sora/Kling) after photo prompt authority is established |

### 5.3 Data model additions needed to support these types
- `prompt_facets` / tags with typed dimensions: `model`, `use_case`, `style`, `subject`, `occasion`, `output_type`, `input_type` (`photo+text` vs `text-only`).
- `prompt_model_variants` (prompt_id, model_slug, model_display_name, prompt_text, negative_prompt, aspect_ratio, tested_version, tested_at, notes). Keep `prompt_catalog_items.prompt_text` as the default/fallback.
- `prompt_packs` + `prompt_pack_items`.
- Prompt fields: `requires_upload` (bool), `difficulty`, `output_use`, `before_image_url` (make required for publish), `tested_at`, `tested_model_version`, `author_name`, `faq_json`, `related_prompt_ids`.
- `catalog_hub_pages` or derive hubs from facets with per-hub SEO fields (title, description, intro HTML, FAQ, hero image, robots, canonical).
- Consistent model slugs (`chatgpt`, `gemini`, `nano-banana`, `gpt-image`, `midjourney`, `flux`) and normalize legacy `GPT IMG-2` / `insMind` tags.
- Copy/open event analytics (copy button, "open in ChatGPT", "open in Gemini") to power trending sort and prove engagement.

---

## 6. New Prompt Types & Categories to Produce

### 6.1 Prompt formats (types of prompts, not topics)
1. **Identity-lock personal edits** — "Use the uploaded photo as the strict facial identity reference, keep face/proportions/skin tone/hairline…" (headshots, couples, family, baby, passport, yearbook, outfit transfer).
2. **Before → After transformations** — old photo restoration, colorization, background/object removal, sky replacement, relighting, denoise/upscale, day-to-night. Always include before image.
3. **Viral style transformations** — 3D figurine/action figure box, claymation, paper-cut, watercolor, graphite sketch, anime/illustration, miniature diorama, pixel art, poster collage. (Avoid relying on trademarked studio names in titles; describe the visual style.)
4. **Commercial output prompts** — Shopify/Amazon packshots, Meta/TikTok ad creatives, menu photos, real-estate listing/staging, Etsy product scenes, packaging mockups.
5. **Typographic poster/ad prompts** — bold headline posters, book covers, YouTube thumbnails, Pinterest pins, sale banners (GPTX already has matcha/doughnut poster prompts — turn this into a pillar).
6. **Seasonal/event prompts** — Christmas cards, New Year 2027, Valentine's, Halloween, Eid/Ramadan, Diwali, birthdays, back-to-school.
7. **Model-variant prompt sets** — one concept with tuned prompt versions for ChatGPT (GPT Image), Gemini/Nano Banana, Midjourney, Flux; show a compatibility matrix.
8. **Multi-step recipes/workflows** — "3-prompt product ad recipe: clean packshot → lifestyle scene → typographic ad".
9. **Prompt packs/collections** — 8–12 prompts around one outcome or season.
10. **Visual-productivity prompts** (bridge to Gemini/ChatGPT text+image): infographics, diagrams, slide visuals, social carousels — later phase, only if it doesn't dilute the photo-editing wedge.

### 6.2 12 new categories to launch (with slugs, why, and example prompts)

| Priority | Category (slug) | Target queries | Example prompts to add first |
|---|---|---|---|
| P0 | **AI Headshots & Profile Photos** (`ai-headshots-profile-photos`, or rename/expand current executive headshots) | AI headshot prompt, LinkedIn profile photo prompt, founder headshot prompt, team headshot prompt | Founder LinkedIn headshot, corporate team portrait, actor headshot, graduation portrait, dating-profile photo, passport-style photo |
| P0 | **Couples, Family & Pet Portraits** (`couples-family-pet-portraits`) | couple photo prompt, family portrait AI prompt, pet portrait prompt, maternity photo prompt | Indian couple red saree, golden-hour couple, family of four studio, dog portrait, cat portrait, baby milestone photo |
| P0 | **Poster, Ad & Typography Design** (`poster-ad-typography-design`) | AI poster prompt, product ad poster prompt, typographic poster prompt, YouTube thumbnail prompt | Matcha poster (move existing here), doughnut ad poster, book cover, sale banner, YouTube thumbnail, podcast cover |
| P0 | **Photo Restoration & Enhancement** (`photo-restoration-enhancement`) | old photo restoration prompt, colorize black and white photo prompt, AI photo enhancer prompt, remove background prompt | Restore 1950s family photo, colorize B&W portrait, remove photobomber/object, replace dull sky, fix low-light phone photo |
| P0 | **Seasonal & Event Prompts** (`seasonal-event-prompts`) | Christmas AI photo prompts, New Year 2027 photo prompt, Halloween photo prompt, Valentine's couple prompt | Christmas card portrait, New Year 2027 sunrise poster, Halloween costume portrait, Valentine's couple poster, Eid greeting poster, Diwali portrait |
| P1 | **Men's Fashion & Street Style** (`mens-fashion-street-style`) | men's fashion AI prompt, streetwear photo prompt, men's suit prompt, old money aesthetic prompt | Street-style walking shot, old-money blazer portrait, sneaker editorial, leather jacket urban night, smart-casual office look |
| P1 | **Women's Fashion & Aesthetics** (`womens-fashion-aesthetics`) | women's fashion prompt, clean girl aesthetic prompt, editorial fashion photo prompt, vintage aesthetic prompt | High-fashion editorial, vintage 70s film look, soft-girl/natural aesthetic, evening gown red carpet, streetwear lookbook |
| P1 | **Real Estate & Interior Design** (`real-estate-interior-design`) | virtual staging prompt, real estate photo prompt, interior design AI prompt, renovation before after prompt | Empty room virtual staging, twilight exterior listing photo, kitchen renovation visualization, interior mood board, architectural render |
| P1 | **Travel & Vacation Photos** (`travel-vacation-photos`) | travel photo prompt, European street photo prompt, beach vacation AI prompt, landmark portrait prompt | European cobblestone street, tropical beach golden hour, mountain overlook, café travel candid, landmark "no tourists" edit |
| P1 | **3D Figurine & Collectible Styles** (`3d-figurine-collectible-styles`) | 3D figurine prompt, action figure box prompt, claymation prompt, miniature diorama prompt | Action figure in blister box, claymation character, miniature world diorama, blind-box toy, LEGO-style brick portrait (describe as "toy brick") |
| P2 | **Social Media Visuals & Creator Pack** (`social-media-creator-visuals`) | YouTube thumbnail prompt, Pinterest pin prompt, podcast cover prompt, Instagram carousel prompt | MrBeast-style thumbnail (describe style without name), Pinterest recipe pin, podcast cover, quote carousel cover, Twitch banner |
| P2 | **Infographics, Slides & Diagrams** (`infographics-slides-diagrams`) | infographic prompt Gemini, diagram prompt ChatGPT, presentation visual prompt | SaaS infographic, process flow diagram, data-viz slide, educational explainer graphic, roadmap visual |

**Expand existing 6 categories too:** E-commerce → jewelry, watches, cosmetics, Amazon white-background packshot, fashion flat-lay; Food → menu hero, delivery-app image, dessert poster, drink ad; Cinematic → film look variants (35mm, 16mm, neon noir, golden hour); Editorial → magazine cover, brand kit, packaging sets; Headshots → LinkedIn, team, speaker bio.

### 6.3 Prompt quality standard (E-E-A-T)
Every published prompt must have:
- **Outcome title** (query-matched) + creative subtitle.
- **Before + after images** (or two generated variants), WebP, descriptive alt text.
- **Tested-on metadata**: model + version, date tested, aspect ratio, input requirements (photo quality/angles, text-only vs photo+text).
- **Prompt text** with identity-lock / preservation clause, bracketed variables, explicit output constraints, and **per-model variants** (at least ChatGPT + Gemini/Nano Banana for the top 50 prompts).
- **Negative prompt / pitfalls** and **usage notes** (3–5 practical bullets, not one sentence).
- **FAQ (3 questions)** and **related prompts** (4 links) + links to parent hubs.
- **Author byline** (GPTX editorial team / named editor) and a public "How we test prompts" page linked in the footer.

---

## 7. Technical SEO Fixes (P0 → P1)

### P0 — Fix immediately
1. **Per-route SSR / prerendered head + body.**
   - Inject route-specific `<title>`, `<meta description>`, `<link canonical>`, OG/Twitter tags, and JSON-LD at the Cloudflare edge (or prerender static pages at build) for `/catalog`, `/catalog/:category`, `/catalog/:category/:prompt`, `/blog/:slug`, `/guides/:slug`, future hubs.
   - Include the prompt text, summary, category, before/after `img` tags, and internal links in the initial HTML so crawlers and AI retrievers see it.
   - Set canonical per route (remove the homepage canonical from all other routes).
2. **Real `<a href>` links** for category cards, prompt cards, breadcrumbs, related prompts, footer. Keep JS modal for UX, but let the prompt URL be shareable and crawlable.
3. **Real 404s** for unknown category/prompt/blog slugs (status 404 + helpful page), not HTTP 200 SPA shell.
4. **Search Console + Bing Webmaster verification** via SEO Suite settings; submit `/sitemap.xml`; **enable IndexNow** (generate key, auto-ping on publish/update). Confirm robots.txt serves the intended content (currently Cloudflare managed block + custom).
5. **Decide AI crawler policy.** Cloudflare-managed robots blocks GPTBot/ClaudeBot/Google-Extended. For AI-answer visibility (GEO), allow search/answer agents (`OAI-SearchBot`, `PerplexityBot`, `Googlebot`) and consider `Content-Signal: ai-input=yes, ai-train=no` instead of blanket disallow for training-only is acceptable, but confirm which agents retrieve answers.
6. **Fix model taxonomy:** add canonical model slugs + filter list sync (`GPT IMG-2`, `insMind` normalized), and make model filter links real URLs (`/catalog/model/...`).

### P1 — Next 30 days
7. **Structured data upgrade:**
   - Hubs: `CollectionPage` + `ItemList` + `BreadcrumbList`.
   - Prompt: `CreativeWork` (keep) + `BreadcrumbList` + `HowTo` steps (Step 1 upload photo, Step 2 paste prompt, Step 3 generate) with `tool`/`supply`; `ImageObject` for before/after.
   - Tools: `WebApplication`/`SoftwareApplication`.
   - Guides: `Article`/`BlogPosting` + `FAQPage` + `BreadcrumbList`.
8. **Sitemap cleanup:** remove or noindex pages that aren't part of the search strategy (`/workspace`, `/resources/usecases`, `/guide`, `/code_concepts/general`, legal pages stay if needed) or keep them but don't mix crawl budget; add new hubs/packs/tools as they launch; ensure accurate `lastmod`.
9. **Internal linking engine:** each prompt links to parent category + 2 model hubs + 1–2 use-case hubs + 4 related prompts; each hub links to sibling hubs and matching guide; blog posts link to 3–5 prompts and vice versa. Add breadcrumb nav on every catalog page.
10. **Image SEO:** descriptive filenames + alt text (e.g., "Luxury skincare travertine podium AI product photo before and after"), image sitemap (already supported), WebP, width/height attributes, lazy-load below fold, `fetchpriority=high` for hero.
11. **Copy event tracking:** wire copy button + "open in ChatGPT/Gemini" clicks to the existing copy endpoint/analytics; show "most copied" on trending pages.
12. **Page speed:** run Lighthouse on `/catalog` and a prompt page; defer non-critical JS; current SPA loads a large bundle for simple catalog browsing.

---

## 8. Content & Distribution Engine

### 8.1 Publishing cadence (90 days)
- **Weeks 1–2 (fix + foundation):** SSR/meta/canonical/404, `<a>` links, verification + IndexNow, model slugs, sitemap cleanup, "How we test" page, bylines, fix duplicate keywords, add before images to 24 legacy prompts or demote them.
- **Weeks 3–6 (build hubs + 60 prompts):** launch 3 model hubs (ChatGPT, Gemini, Nano Banana) + 4 use-case hubs (product photography, headshots, food, posters/ads) + 2 seasonal hubs (New Year 2027, Valentine's) + 2 packs; add 12 new categories; publish 60 prompts with before/after + model variants; publish 6 guides.
- **Weeks 7–12 (scale + distribute):** reach 300+ prompts, 20+ hubs/libraries, 4 packs, 2 tools (headshot prompt generator, product-photo prompt generator), 12–15 guides/listicles/alternatives pages; Pinterest + social launch; first data study ("We tested 300 photo prompts on ChatGPT vs Gemini vs Nano Banana"); start email weekly "new prompts".

### 8.2 Seasonal calendar (publish 6–8 weeks ahead)
- **Jan–Feb:** New Year 2027, Valentine's, Super Bowl ads, Lunar New Year.
- **Mar–May:** spring travel, graduation, Mother's Day, Ramadan/Eid, wedding season.
- **Jun–Aug:** summer vacation, Father's Day, back-to-school, wedding couples.
- **Sep–Nov:** Halloween, Diwali, Black Friday/Cyber Monday product ads, Thanksgiving.
- **Dec:** Christmas cards, holiday portraits, New Year 2027 countdown.

### 8.3 Distribution & backlinks
- **Pinterest** (domain verified): 3–5 pins per new prompt with before/after, boards per library, link canonical prompt URL. PromptPlum actively uses Pinterest for this niche.
- **Short video:** Instagram Reels/TikTok/YouTube Shorts — 15s before→after with prompt on screen; link in bio to hub.
- **Reddit/X/Threads:** genuine participation in r/ChatGPT, r/GeminiAI, r/StableDiffusion, r/PhotoshopRequest-adjacent communities — share weekly free packs, not spam.
- **Free tools as link magnets:** image-to-prompt, headshot prompt generator, product photo prompt generator, prompt improver.
- **Data study / research page:** "AI Photo Prompt Benchmark 2026" — test prompts across ChatGPT/Gemini/Nano Banana, publish methodology + results + charts. Pitch to AI newsletters/blogs; citable by AI answers.
- **Comparison pages:** "Best AI photo prompt libraries (2026)", "PromptPlum alternatives", "ChatGPT vs Gemini for photo editing prompts", "GPTX vs PromptPlum".
- **Guest content/podcasts:** AI creator newsletters, design/marketing blogs; offer exclusive seasonal pack.
- **AEO/GEO:** answer-first 40–60 word intros under H1, clear tables/lists, entity-rich wording (model names + versions + dates), FAQ blocks, `/llms.txt` pointing to hub + prompt URLs, consistent "GPTX.VIP" entity and Organization schema (`sameAs` social profiles).

---

## 9. KPIs & Measurement

| KPI | Baseline (Dec 22, 2026) | 90-day target | 6-month target |
|---|---|---|---|
| Indexed catalog URLs | Unknown (GSC not verified) | 150+ indexed | 600+ indexed |
| Published prompts | 27 | 300 | 1,000+ |
| Indexable hub/library/pack/tool pages | 0 | 30 | 100+ |
| Guides / blog posts | 1 (orphan) | 12 | 40 |
| Organic clicks / month | Unknown (no GSC) | establish baseline + 3× | 25k+ |
| Ranking keywords (top 10) | Unknown | 50+ | 500+ |
| Prompt copy events / month | 0 recorded | 1,000+ | 10,000+ |
| Pinterest monthly outbound clicks | 0 | 500+ | 5,000+ |
| Referring domains | Unknown | +10 | +50 |

**Tracking setup:**
- Google Search Console + Bing Webmaster Tools verified, sitemap submitted.
- Weekly GSC review by cluster: impressions/clicks/CTR/position for model hubs, use-case hubs, prompts, guides; query → page mismatch fixes.
- Event tracking: `prompt_copy`, `open_in_model` (ChatGPT/Gemini), `pack_view`, `tool_use`, `newsletter_signup`.
- Monthly SEO audit via MCP `run_sitewide_seo_audit` + `get_catalog_seo_audit`; 404/redirect review; broken-link/internal-link check.
- Indexation ratio: submitted vs indexed; prune/noindex thin pages monthly.

---

## 10. Immediate Action Checklist (this week)

1. Fix edge/prerender meta + canonical + JSON-LD for `/catalog*` and `/blog/*`; return 404 for missing slugs.
2. Replace catalog `<button>` navigation with real `<a href>` links and server-rendered prompt/category listing.
3. Set Google + Bing verification and enable IndexNow via MCP (`update_seo_suite_settings`, `submit_indexnow_urls`).
4. Normalize model slugs/tags; fix duplicate keyword arrays per category; refresh legacy titles to outcome/query-led titles.
5. Add before-images + 3-bullet usage notes + FAQ for all 27 prompts (or noindex the thinnest until upgraded).
6. Create first 3 model hubs + 3 use-case hubs (product photography, headshots, poster/ads) with unique intros and FAQ.
7. Launch 3 new P0 categories (Headshots & Profile Photos, Couples/Family/Pets, Photo Restoration & Enhancement) with 5 prompts each via MCP `create_prompt_category` + `create_catalog_prompt`.
8. Publish 3 guides and link them from every relevant category/prompt (fix orphan article).
9. Add Pinterest pin plan + short-video plan for top 10 prompts.
10. Create "How we test prompts" page + editorial byline block to build E-E-A-T.

---

## 11. Implementation Status (first pass shipped)

- **Edge SEO renderer (Worker):** `/catalog`, `/catalog/:category`, `/catalog/:category/:prompt`, `/catalog/model/:slug`, `/catalog/new`, `/catalog/trending`, `/blog`, `/blog/:slug` now return route-specific `<title>`, description, keywords, canonical, Open Graph/Twitter tags, JSON-LD (`CollectionPage` / `CreativeWork` / `BreadcrumbList` / `Article` / `FAQPage`) and crawlable prerendered body HTML via `src/cms/src/services/spaHtmlRenderer.ts`. `run_worker_first` updated for `/catalog*`, `/blog*` and canonical alias paths.
- **Canonical URL architecture:** `/catalog/model/:slug` model hubs (`chatgpt`, `gemini`, `nano-banana`, `gpt-image`, `midjourney`, `flux`, `insmind`), `/catalog/new`, `/catalog/trending`; 301 redirects from `/catalog/models/:slug`, `/catalog/:wrong-category/:prompt`, `/catalog/:promptSlug`, `/prompts/:slug`, `/prompt/:slug`, `/models/:slug`, and trailing slashes. Reserved first segments are blocked for category slugs.
- **Real 404s:** Unknown catalog/blog routes return HTTP 404 with `X-Robots-Tag: noindex, nofollow`, prerendered not-found content, and 404 logging.
- **Crawlable SPA links:** Catalog cards, library cards, category chips, model chips, discovery links, modal category/model tags and blog cards/related links are real `<a href>` elements with SPA click interception; client-side navigation also syncs head metadata and JSON-LD.
- **APIs + sitemap:** Added public `/api/catalog/models` and `/api/catalog/models/:slug`; `sitemap.xml` now includes model hubs, new/trending hubs, and excludes prompts belonging to noindex categories.
- **Still pending from checklist:** Google/Bing verification + IndexNow enablement, content enrichment (before images, FAQs, unique hub intros), additional facet hubs (`use-case`, `style`, `subject`, `occasion`, `packs`), `/tools/:slug`, `/guides/:slug`, and the 90-day publishing cadence.
