import React, { useCallback, useEffect, useState } from 'react';
import {
  Copy,
  ExternalLink,
  FolderKanban,
  Gauge,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  CatalogSeoAuditSummaryDto,
  CmsMediaAssetDto,
  PromptCatalogItemDto,
  PromptCatalogPromptType,
  PromptCategoryDto,
  PromptDifficulty,
  PromptPackDto,
  PromptStatus,
} from '../../shared/mediaAndCatalogContracts';
import { PROMPT_TYPE_DEFINITIONS } from '../../shared/catalogFacets';
import { cmsApiClient } from '../../services/cmsApiClient';
import { AdminMediaGalleryPanel } from './AdminMediaGalleryPanel';

type CatalogSubTab = 'categories' | 'prompts' | 'packs' | 'mockup';

const inputClass =
  'min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white';
const textareaClass =
  'w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-xs text-white';
const splitCsv = (value: string): string[] =>
  value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

export const AdminPromptCatalogPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<CatalogSubTab>('categories');
  const [categories, setCategories] = useState<PromptCategoryDto[]>([]);
  const [prompts, setPrompts] = useState<PromptCatalogItemDto[]>([]);
  const [seoAudit, setSeoAudit] = useState<CatalogSeoAuditSummaryDto | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Category editor state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catName, setCatName] = useState('');
  const [catSlug, setCatSlug] = useState('');
  const [catBadge, setCatBadge] = useState('AI Photo Prompts');
  const [catAccent, setCatAccent] = useState('#d8ff38');
  const [catDesc, setCatDesc] = useState('');
  const [catCoverUrl, setCatCoverUrl] = useState('');
  const [catCoverAlt, setCatCoverAlt] = useState('');
  const [catStatus, setCatStatus] = useState<PromptStatus>('published');
  const [catFeatured, setCatFeatured] = useState(true);
  const [catSeoTitle, setCatSeoTitle] = useState('');
  const [catSeoDesc, setCatSeoDesc] = useState('');
  const [catSeoKeywords, setCatSeoKeywords] = useState('');
  const [catRobots, setCatRobots] = useState('index, follow');

  // Prompt editor state
  const [editingPromptId, setEditingPromptId] = useState<string | null>(null);
  const [promptCategoryId, setPromptCategoryId] = useState('');
  const [promptTitle, setPromptTitle] = useState('');
  const [promptSlug, setPromptSlug] = useState('');
  const [promptSummary, setPromptSummary] = useState('');
  const [promptText, setPromptText] = useState('');
  const [promptNegative, setPromptNegative] = useState('');
  const [promptModelsText, setPromptModelsText] = useState(
    'ChatGPT, Gemini, Midjourney, Nano Banana'
  );
  const [promptAspectRatio, setPromptAspectRatio] = useState('3:4');
  const [promptPreviewUrl, setPromptPreviewUrl] = useState('');
  const [promptPreviewAlt, setPromptPreviewAlt] = useState('');
  const [promptUsageNotes, setPromptUsageNotes] = useState('');
  const [promptStatus, setPromptStatus] = useState<PromptStatus>('published');
  const [promptFeatured, setPromptFeatured] = useState(false);
  const [promptSeoTitle, setPromptSeoTitle] = useState('');
  const [promptSeoDesc, setPromptSeoDesc] = useState('');
  const [promptSeoKeywords, setPromptSeoKeywords] = useState('');

  // Prompt v2 metadata (facet tags, prompt type, FAQ, model variants)
  const [promptType, setPromptType] =
    useState<PromptCatalogPromptType>('identity-edit');
  const [promptDifficulty, setPromptDifficulty] =
    useState<PromptDifficulty>('intermediate');
  const [promptRequiresUpload, setPromptRequiresUpload] = useState(true);
  const [promptTestedModelVersion, setPromptTestedModelVersion] = useState('');
  const [promptAuthorName, setPromptAuthorName] = useState(
    'GPTX Editorial Team'
  );
  const [promptInputRequirements, setPromptInputRequirements] = useState('');
  const [promptUseCaseTags, setPromptUseCaseTags] = useState('');
  const [promptStyleTags, setPromptStyleTags] = useState('');
  const [promptSubjectTags, setPromptSubjectTags] = useState('');
  const [promptOccasionTags, setPromptOccasionTags] = useState('');
  const [promptFaqJson, setPromptFaqJson] = useState('[]');
  const [promptVariantsJson, setPromptVariantsJson] = useState('[]');

  // Prompt pack editor state
  const [packs, setPacks] = useState<PromptPackDto[]>([]);
  const [editingPackId, setEditingPackId] = useState<string | null>(null);
  const [packTitle, setPackTitle] = useState('');
  const [packSlug, setPackSlug] = useState('');
  const [packSummary, setPackSummary] = useState('');
  const [packDescription, setPackDescription] = useState('');
  const [packBadge, setPackBadge] = useState('Prompt Pack');
  const [packAccent, setPackAccent] = useState('#d8ff38');
  const [packStatus, setPackStatus] = useState<PromptStatus>('published');
  const [packFeatured, setPackFeatured] = useState(false);
  const [packSortOrder, setPackSortOrder] = useState('0');
  const [packCoverUrl, setPackCoverUrl] = useState('');
  const [packPromptSlugs, setPackPromptSlugs] = useState('');
  const [packSeoTitle, setPackSeoTitle] = useState('');
  const [packSeoDesc, setPackSeoDesc] = useState('');
  const [packSeoKeywords, setPackSeoKeywords] = useState('');

  // R2 Gallery Picker modal target
  const [pickerTarget, setPickerTarget] = useState<
    'categoryCover' | 'promptPreview' | null
  >(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [cats, items, packItems, audit] = await Promise.all([
        cmsApiClient.listAdminPromptCategories(),
        cmsApiClient.listAdminCatalogPrompts(),
        cmsApiClient.listAdminPromptPacks().catch(() => []),
        cmsApiClient.getCatalogSeoAudit(),
      ]);
      setCategories(cats);
      setPrompts(items);
      setPacks(packItems);
      setSeoAudit(audit);
      if (cats.length > 0 && !promptCategoryId) {
        setPromptCategoryId(cats[0].id);
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to load prompt catalog'
      );
    } finally {
      setLoading(false);
    }
  }, [promptCategoryId]);

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetCategoryForm = () => {
    setEditingCatId(null);
    setCatName('');
    setCatSlug('');
    setCatBadge('AI Photo Prompts');
    setCatAccent('#d8ff38');
    setCatDesc('');
    setCatCoverUrl('');
    setCatCoverAlt('');
    setCatStatus('published');
    setCatFeatured(true);
    setCatSeoTitle('');
    setCatSeoDesc('');
    setCatSeoKeywords('');
    setCatRobots('index, follow');
  };

  const selectCategory = (cat: PromptCategoryDto) => {
    setEditingCatId(cat.id);
    setCatName(cat.name);
    setCatSlug(cat.slug);
    setCatBadge(cat.badgeText);
    setCatAccent(cat.accentColor);
    setCatDesc(cat.description);
    setCatCoverUrl(cat.coverImageUrl ?? '');
    setCatCoverAlt(cat.coverImageAlt ?? '');
    setCatStatus(cat.status);
    setCatFeatured(cat.featured);
    setCatSeoTitle(cat.seoTitle ?? '');
    setCatSeoDesc(cat.seoDescription ?? '');
    setCatSeoKeywords(cat.seoKeywords.join(', '));
    setCatRobots(cat.robots || 'index, follow');
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) {
      toast.error('Category name is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: catName.trim(),
        slug: catSlug.trim() || undefined,
        badgeText: catBadge.trim() || 'AI Photo Prompts',
        accentColor: catAccent.trim() || '#d8ff38',
        description: catDesc.trim(),
        coverImageUrl: catCoverUrl.trim() || null,
        coverImageAlt: catCoverAlt.trim() || null,
        status: catStatus,
        featured: catFeatured,
        seoTitle: catSeoTitle.trim() || null,
        seoDescription: catSeoDesc.trim() || null,
        seoKeywords: catSeoKeywords
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        robots: catRobots.trim() || 'index, follow',
      };
      const saved = editingCatId
        ? await cmsApiClient.updatePromptCategory(editingCatId, payload)
        : await cmsApiClient.createPromptCategory(payload);
      toast.success(`Saved category /catalog/${saved.slug}`);
      resetCategoryForm();
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const resetPromptForm = () => {
    setEditingPromptId(null);
    setPromptTitle('');
    setPromptSlug('');
    setPromptSummary('');
    setPromptText('');
    setPromptNegative('');
    setPromptModelsText('ChatGPT, Gemini, Midjourney, Nano Banana');
    setPromptAspectRatio('3:4');
    setPromptPreviewUrl('');
    setPromptPreviewAlt('');
    setPromptUsageNotes('');
    setPromptStatus('published');
    setPromptFeatured(false);
    setPromptSeoTitle('');
    setPromptSeoDesc('');
    setPromptSeoKeywords('');
    setPromptType('identity-edit');
    setPromptDifficulty('intermediate');
    setPromptRequiresUpload(true);
    setPromptTestedModelVersion('');
    setPromptAuthorName('GPTX Editorial Team');
    setPromptInputRequirements('');
    setPromptUseCaseTags('');
    setPromptStyleTags('');
    setPromptSubjectTags('');
    setPromptOccasionTags('');
    setPromptFaqJson('[]');
    setPromptVariantsJson('[]');
  };

  const selectPrompt = (p: PromptCatalogItemDto) => {
    setEditingPromptId(p.id);
    setPromptCategoryId(p.categoryId);
    setPromptTitle(p.title);
    setPromptSlug(p.slug);
    setPromptSummary(p.summary);
    setPromptText(p.promptText);
    setPromptNegative(p.negativePrompt);
    setPromptModelsText(p.modelTags.join(', '));
    setPromptAspectRatio(p.aspectRatio);
    setPromptPreviewUrl(p.previewImageUrl ?? '');
    setPromptPreviewAlt(p.previewImageAlt ?? '');
    setPromptUsageNotes(p.usageNotes);
    setPromptStatus(p.status);
    setPromptFeatured(p.featured);
    setPromptSeoTitle(p.seoTitle ?? '');
    setPromptSeoDesc(p.seoDescription ?? '');
    setPromptSeoKeywords(p.seoKeywords.join(', '));
    setPromptType(p.promptType);
    setPromptDifficulty(p.difficulty);
    setPromptRequiresUpload(p.requiresUpload);
    setPromptTestedModelVersion(p.testedModelVersion);
    setPromptAuthorName(p.authorName);
    setPromptInputRequirements(p.inputRequirements);
    setPromptUseCaseTags(p.useCaseTags.join(', '));
    setPromptStyleTags(p.styleTags.join(', '));
    setPromptSubjectTags(p.subjectTags.join(', '));
    setPromptOccasionTags(p.occasionTags.join(', '));
    setPromptFaqJson(JSON.stringify(p.faq, null, 2));
    setPromptVariantsJson(JSON.stringify(p.modelVariants, null, 2));
  };

  const handleSavePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptCategoryId || !promptTitle.trim() || !promptText.trim()) {
      toast.error('Category, prompt title, and prompt text are required');
      return;
    }
    let parsedFaq: unknown;
    let parsedVariants: unknown;
    try {
      parsedFaq = promptFaqJson.trim() ? JSON.parse(promptFaqJson) : [];
      parsedVariants = promptVariantsJson.trim()
        ? JSON.parse(promptVariantsJson)
        : [];
      if (!Array.isArray(parsedFaq) || !Array.isArray(parsedVariants)) {
        throw new Error('Expected arrays');
      }
    } catch {
      toast.error('FAQ and model variants must be valid JSON arrays');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        categoryId: promptCategoryId,
        slug: promptSlug.trim() || undefined,
        title: promptTitle.trim(),
        summary: promptSummary.trim(),
        promptText: promptText.trim(),
        negativePrompt: promptNegative.trim(),
        modelTags: promptModelsText
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean),
        aspectRatio: promptAspectRatio.trim() || '3:4',
        previewImageUrl: promptPreviewUrl.trim() || null,
        previewImageAlt: promptPreviewAlt.trim() || null,
        usageNotes: promptUsageNotes.trim(),
        promptType,
        difficulty: promptDifficulty,
        requiresUpload: promptRequiresUpload,
        testedModelVersion: promptTestedModelVersion.trim(),
        authorName: promptAuthorName.trim() || 'GPTX Editorial Team',
        inputRequirements: promptInputRequirements.trim(),
        useCaseTags: splitCsv(promptUseCaseTags),
        styleTags: splitCsv(promptStyleTags),
        subjectTags: splitCsv(promptSubjectTags),
        occasionTags: splitCsv(promptOccasionTags),
        faq: parsedFaq,
        modelVariants: parsedVariants,
        status: promptStatus,
        featured: promptFeatured,
        seoTitle: promptSeoTitle.trim() || null,
        seoDescription: promptSeoDesc.trim() || null,
        seoKeywords: promptSeoKeywords
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const saved = editingPromptId
        ? await cmsApiClient.updateCatalogPrompt(editingPromptId, payload)
        : await cmsApiClient.createCatalogPrompt(payload);
      toast.success(`Saved prompt "${saved.title}"`);
      resetPromptForm();
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const resetPackForm = () => {
    setEditingPackId(null);
    setPackTitle('');
    setPackSlug('');
    setPackSummary('');
    setPackDescription('');
    setPackBadge('Prompt Pack');
    setPackAccent('#d8ff38');
    setPackStatus('published');
    setPackFeatured(false);
    setPackSortOrder('0');
    setPackCoverUrl('');
    setPackPromptSlugs('');
    setPackSeoTitle('');
    setPackSeoDesc('');
    setPackSeoKeywords('');
  };

  const selectPack = (pack: PromptPackDto) => {
    setEditingPackId(pack.id);
    setPackTitle(pack.title);
    setPackSlug(pack.slug);
    setPackSummary(pack.summary);
    setPackDescription(pack.description);
    setPackBadge(pack.badgeText);
    setPackAccent(pack.accentColor);
    setPackStatus(pack.status);
    setPackFeatured(pack.featured);
    setPackSortOrder(String(pack.sortOrder));
    setPackCoverUrl(pack.coverImageUrl ?? '');
    setPackPromptSlugs(pack.promptSlugs.join(', '));
    setPackSeoTitle(pack.seoTitle ?? '');
    setPackSeoDesc(pack.seoDescription ?? '');
    setPackSeoKeywords(pack.seoKeywords.join(', '));
  };

  const handleSavePack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packTitle.trim()) {
      toast.error('Pack title is required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: packTitle.trim(),
        slug: packSlug.trim() || undefined,
        summary: packSummary.trim(),
        description: packDescription.trim(),
        badgeText: packBadge.trim() || 'Prompt Pack',
        accentColor: packAccent.trim() || '#d8ff38',
        status: packStatus,
        featured: packFeatured,
        sortOrder: Number(packSortOrder) || 0,
        coverImageUrl: packCoverUrl.trim() || null,
        promptSlugs: splitCsv(packPromptSlugs),
        seoTitle: packSeoTitle.trim() || null,
        seoDescription: packSeoDesc.trim() || null,
        seoKeywords: splitCsv(packSeoKeywords),
      };
      const saved = editingPackId
        ? await cmsApiClient.updatePromptPack(editingPackId, payload)
        : await cmsApiClient.createPromptPack(payload);
      toast.success(`Saved prompt pack /catalog/packs/${saved.slug}`);
      resetPackForm();
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleSeedMockup = async () => {
    setSaving(true);
    try {
      const res = await cmsApiClient.seedPromptCatalogMockup();
      toast.success(
        `Seeded ${res.categoriesCreated} categories, ${res.promptsCreated} prompts and ${res.packsCreated} packs`
      );
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Seed failed');
    } finally {
      setSaving(false);
    }
  };

  const handleAssetPicked = (asset: CmsMediaAssetDto) => {
    if (pickerTarget === 'categoryCover') {
      setCatCoverUrl(asset.publicUrl);
      if (!catCoverAlt && asset.altText) setCatCoverAlt(asset.altText);
    } else if (pickerTarget === 'promptPreview') {
      setPromptPreviewUrl(asset.publicUrl);
      if (!promptPreviewAlt && asset.altText) setPromptPreviewAlt(asset.altText);
    }
    setPickerTarget(null);
    toast.success(`Attached R2 image ${asset.filename}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#d8ff38]">
            <Layers className="h-3.5 w-3.5" />
            <span>GPTX.VIP /catalog — AI Prompt Libraries</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-white">
            Prompt Catalog Studio ({categories.length} categories · {prompts.length}{' '}
            prompts)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSeedMockup()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 text-xs font-bold text-[#d8ff38] hover:bg-zinc-800 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Seed PromptPlum Starter Libraries</span>
          </button>
          <a
            href="/catalog"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#d8ff38] px-3.5 text-xs font-bold text-black hover:bg-[#e5ff6e]"
          >
            <span>Open /catalog</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-zinc-200 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['categories', `Categories (${categories.length})`],
              ['prompts', `Prompts (${prompts.length})`],
              ['packs', `Packs (${packs.length})`],
              ['mockup', 'Initial Mockup & SEO Preview'],
            ] as Array<[CatalogSubTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-bold cursor-pointer ${
                subTab === id
                  ? 'bg-[#d8ff38] text-black'
                  : 'border border-zinc-800 bg-zinc-900/60 text-zinc-300 hover:bg-zinc-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {seoAudit && (
          <div className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs">
            <Gauge className="h-3.5 w-3.5 text-[#d8ff38]" />
            <span className="text-zinc-400">Catalog SEO Score:</span>
            <span className="font-mono font-bold text-[#d8ff38]">
              {seoAudit.overallScore}/100
            </span>
          </div>
        )}
      </div>

      {pickerTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-zinc-800 bg-[#09090b] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-sm font-bold text-white">
                Pick Image from Cloudflare R2 Gallery
              </div>
              <button
                type="button"
                onClick={() => setPickerTarget(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <AdminMediaGalleryPanel compact onPickImage={handleAssetPicked} />
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-xs text-zinc-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading Prompt Catalog…
        </div>
      ) : subTab === 'categories' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="xl:col-span-2 space-y-2.5">
            {categories.map((cat) => (
              <div
                key={cat.id}
                onClick={() => selectCategory(cat)}
                className={`rounded-2xl border p-4 cursor-pointer transition-colors ${
                  editingCatId === cat.id
                    ? 'border-[#d8ff38] bg-[#d8ff38]/10'
                    : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: cat.accentColor }}
                      />
                      <span className="text-sm font-bold text-white">
                        {cat.name}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#d8ff38]">
                      /catalog/{cat.slug} · {cat.promptCount ?? 0} prompts
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void cmsApiClient
                        .deletePromptCategory(cat.id)
                        .then(() => {
                          toast.success('Category deleted');
                          void loadAll();
                        });
                    }}
                    className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSaveCategory}
            className="xl:col-span-3 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <FolderKanban className="h-4 w-4 text-[#d8ff38]" />
                <span>
                  {editingCatId
                    ? 'Edit Prompt Category'
                    : 'Create Prompt Category (/catalog/:slug)'}
                </span>
              </div>
              {editingCatId && (
                <button
                  type="button"
                  onClick={resetCategoryForm}
                  className="text-xs text-[#d8ff38] hover:underline cursor-pointer"
                >
                  + New Category
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                type="text"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category Name (e.g. Cinematic Portraits)"
                className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
              <input
                type="text"
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                placeholder="Slug (auto-generated if blank)"
                className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-white"
              />
              <input
                type="text"
                value={catBadge}
                onChange={(e) => setCatBadge(e.target.value)}
                placeholder="Badge label"
                className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={catAccent}
                  onChange={(e) => setCatAccent(e.target.value)}
                  className="h-[40px] w-12 rounded-xl border border-zinc-700 bg-zinc-950 p-1"
                />
                <select
                  value={catStatus}
                  onChange={(e) => setCatStatus(e.target.value as PromptStatus)}
                  className="min-h-[40px] flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                >
                  <option value="published">Published (Live)</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <textarea
              rows={2}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Library description shown on /catalog"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-xs text-white"
            />

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={catCoverUrl}
                onChange={(e) => setCatCoverUrl(e.target.value)}
                placeholder="Cover image URL (/media/gallery/...)"
                className="min-h-[40px] flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => setPickerTarget('categoryCover')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs font-bold text-[#d8ff38] hover:bg-zinc-800 cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Pick from R2 Gallery</span>
              </button>
            </div>

            <div className="border-t border-zinc-800 pt-3 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#d8ff38]">
                Category SEO Settings
              </div>
              <input
                type="text"
                value={catSeoTitle}
                onChange={(e) => setCatSeoTitle(e.target.value)}
                placeholder="SEO Title override"
                className="min-h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
              <textarea
                rows={2}
                value={catSeoDesc}
                onChange={(e) => setCatSeoDesc(e.target.value)}
                placeholder="SEO Meta Description (120-160 chars)"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-xs text-white"
              />
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={catSeoKeywords}
                  onChange={(e) => setCatSeoKeywords(e.target.value)}
                  placeholder="Keywords (comma-separated)"
                  className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                />
                <select
                  value={catRobots}
                  onChange={(e) => setCatRobots(e.target.value)}
                  className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                >
                  <option value="index, follow">index, follow</option>
                  <option value="noindex, follow">noindex, follow</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catFeatured}
                  onChange={(e) => setCatFeatured(e.target.checked)}
                  className="accent-[#d8ff38]"
                />
                <span>Featured on /catalog hub</span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#d8ff38] px-5 text-xs font-bold text-black cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{editingCatId ? 'Update Category' : 'Create Category'}</span>
              </button>
            </div>
          </form>
        </div>
      ) : subTab === 'prompts' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="xl:col-span-2 space-y-2.5 max-h-[720px] overflow-y-auto pr-1">
            {prompts.map((p) => (
              <div
                key={p.id}
                onClick={() => selectPrompt(p)}
                className={`rounded-2xl border p-4 cursor-pointer transition-colors ${
                  editingPromptId === p.id
                    ? 'border-[#d8ff38] bg-[#d8ff38]/10'
                    : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">{p.title}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#d8ff38]">
                      {p.categoryName || p.categorySlug} · {p.aspectRatio} ·{' '}
                      {p.copyCount} copies
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void cmsApiClient
                        .deleteCatalogPrompt(p.id)
                        .then(() => {
                          toast.success('Prompt deleted');
                          void loadAll();
                        });
                    }}
                    className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleSavePrompt}
            className="xl:col-span-3 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Plus className="h-4 w-4 text-[#d8ff38]" />
                <span>
                  {editingPromptId ? 'Edit Prompt Item' : 'Add Prompt to /catalog'}
                </span>
              </div>
              {editingPromptId && (
                <button
                  type="button"
                  onClick={resetPromptForm}
                  className="text-xs text-[#d8ff38] hover:underline cursor-pointer"
                >
                  + New Prompt
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                required
                value={promptCategoryId}
                onChange={(e) => setPromptCategoryId(e.target.value)}
                className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                type="text"
                value={promptTitle}
                onChange={(e) => setPromptTitle(e.target.value)}
                placeholder="Prompt Title"
                className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
              <input
                type="text"
                value={promptSlug}
                onChange={(e) => setPromptSlug(e.target.value)}
                placeholder="Slug (auto if blank)"
                className="min-h-[40px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 font-mono text-xs text-white"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={promptAspectRatio}
                  onChange={(e) => setPromptAspectRatio(e.target.value)}
                  placeholder="3:4"
                  className="min-h-[40px] w-24 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                />
                <select
                  value={promptStatus}
                  onChange={(e) =>
                    setPromptStatus(e.target.value as PromptStatus)
                  }
                  className="min-h-[40px] flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
            </div>

            <input
              type="text"
              value={promptSummary}
              onChange={(e) => setPromptSummary(e.target.value)}
              placeholder="One-line summary"
              className="min-h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
            />

            <textarea
              required
              rows={5}
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder="Full AI photo editing prompt (e.g. Preserve exact facial features...)"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white"
            />

            <input
              type="text"
              value={promptNegative}
              onChange={(e) => setPromptNegative(e.target.value)}
              placeholder="Negative prompt / avoid terms (optional)"
              className="min-h-[38px] w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={promptModelsText}
                onChange={(e) => setPromptModelsText(e.target.value)}
                placeholder="Model compatibility (ChatGPT, Gemini, Midjourney)"
                className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
              <input
                type="text"
                value={promptUsageNotes}
                onChange={(e) => setPromptUsageNotes(e.target.value)}
                placeholder="Photo upload tip / usage note"
                className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
            </div>

            <div className="space-y-2.5 border-t border-zinc-800 pt-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#d8ff38]">
                Prompt Type, Facets &amp; Model Metadata
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={promptType}
                  onChange={(e) =>
                    setPromptType(e.target.value as PromptCatalogPromptType)
                  }
                  className={inputClass}
                >
                  {PROMPT_TYPE_DEFINITIONS.map((definition) => (
                    <option key={definition.value} value={definition.value}>
                      {definition.label}
                    </option>
                  ))}
                </select>
                <select
                  value={promptDifficulty}
                  onChange={(e) =>
                    setPromptDifficulty(e.target.value as PromptDifficulty)
                  }
                  className={inputClass}
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
                <input
                  type="text"
                  value={promptTestedModelVersion}
                  onChange={(e) => setPromptTestedModelVersion(e.target.value)}
                  placeholder="Tested model version (e.g. GPT Image 1.5)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={promptAuthorName}
                  onChange={(e) => setPromptAuthorName(e.target.value)}
                  placeholder="Author name"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={promptInputRequirements}
                  onChange={(e) => setPromptInputRequirements(e.target.value)}
                  placeholder="Input requirements (photo quality, lighting, etc.)"
                  className={`${inputClass} sm:col-span-2`}
                />
                <input
                  type="text"
                  value={promptUseCaseTags}
                  onChange={(e) => setPromptUseCaseTags(e.target.value)}
                  placeholder="Use-case tags (ai-headshots, social-ads…)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={promptStyleTags}
                  onChange={(e) => setPromptStyleTags(e.target.value)}
                  placeholder="Style tags (studio-lighting, film-look…)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={promptSubjectTags}
                  onChange={(e) => setPromptSubjectTags(e.target.value)}
                  placeholder="Subject tags (men, women, couples, pets…)"
                  className={inputClass}
                />
                <input
                  type="text"
                  value={promptOccasionTags}
                  onChange={(e) => setPromptOccasionTags(e.target.value)}
                  placeholder="Occasion tags (christmas, halloween, diwali…)"
                  className={inputClass}
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={promptRequiresUpload}
                  onChange={(e) => setPromptRequiresUpload(e.target.checked)}
                  className="accent-[#d8ff38]"
                />
                <span>Requires a reference photo upload</span>
              </label>
              <textarea
                rows={3}
                value={promptFaqJson}
                onChange={(e) => setPromptFaqJson(e.target.value)}
                placeholder='FAQ JSON: [{"question":"…","answer":"…"}]'
                className={`${textareaClass} font-mono`}
              />
              <textarea
                rows={3}
                value={promptVariantsJson}
                onChange={(e) => setPromptVariantsJson(e.target.value)}
                placeholder='Model variants JSON: [{"modelSlug":"chatgpt","promptText":"…"}]'
                className={`${textareaClass} font-mono`}
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={promptPreviewUrl}
                onChange={(e) => setPromptPreviewUrl(e.target.value)}
                placeholder="Preview result image URL (/media/gallery/...)"
                className="min-h-[40px] flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => setPickerTarget('promptPreview')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs font-bold text-[#d8ff38] hover:bg-zinc-800 cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                <span>Pick from R2 Gallery</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 border-t border-zinc-800 pt-3">
              <input
                type="text"
                value={promptSeoTitle}
                onChange={(e) => setPromptSeoTitle(e.target.value)}
                placeholder="SEO Title"
                className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
              <input
                type="text"
                value={promptSeoKeywords}
                onChange={(e) => setPromptSeoKeywords(e.target.value)}
                placeholder="SEO Keywords (comma-separated)"
                className="min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
              <input
                type="text"
                value={promptSeoDesc}
                onChange={(e) => setPromptSeoDesc(e.target.value)}
                placeholder="SEO Meta Description"
                className="sm:col-span-2 min-h-[38px] rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-xs text-white"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={promptFeatured}
                  onChange={(e) => setPromptFeatured(e.target.checked)}
                  className="accent-[#d8ff38]"
                />
                <span>Featured prompt</span>
              </label>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#d8ff38] px-5 text-xs font-bold text-black cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{editingPromptId ? 'Update Prompt' : 'Publish Prompt'}</span>
              </button>
            </div>
          </form>
        </div>
      ) : subTab === 'packs' ? (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          <div className="xl:col-span-2 max-h-[720px] space-y-2.5 overflow-y-auto pr-1">
            {packs.map((pack) => (
              <div
                key={pack.id}
                onClick={() => selectPack(pack)}
                className={`cursor-pointer rounded-2xl border p-4 transition-colors ${
                  editingPackId === pack.id
                    ? 'border-[#d8ff38] bg-[#d8ff38]/10'
                    : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-white">
                      {pack.title}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-[#d8ff38]">
                      /catalog/packs/{pack.slug} ·{' '}
                      {pack.promptCount ?? pack.promptSlugs.length} prompts
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      void cmsApiClient.deletePromptPack(pack.id).then(() => {
                        toast.success('Prompt pack deleted');
                        void loadAll();
                      });
                    }}
                    className="cursor-pointer rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
            {packs.length === 0 && (
              <p className="rounded-2xl border border-dashed border-zinc-700 p-6 text-center text-xs text-zinc-400">
                No prompt packs yet. Create one on the right or seed starter
                libraries.
              </p>
            )}
          </div>

          <form
            onSubmit={handleSavePack}
            className="xl:col-span-3 space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900/60 p-6"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Plus className="h-4 w-4 text-[#d8ff38]" />
                <span>
                  {editingPackId
                    ? 'Edit Prompt Pack'
                    : 'Create Prompt Pack (/catalog/packs/:slug)'}
                </span>
              </div>
              {editingPackId && (
                <button
                  type="button"
                  onClick={resetPackForm}
                  className="cursor-pointer text-xs text-[#d8ff38] hover:underline"
                >
                  + New Pack
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                required
                type="text"
                value={packTitle}
                onChange={(e) => setPackTitle(e.target.value)}
                placeholder="Pack title"
                className={inputClass}
              />
              <input
                type="text"
                value={packSlug}
                onChange={(e) => setPackSlug(e.target.value)}
                placeholder="Slug (auto if blank)"
                className={`${inputClass} font-mono`}
              />
              <input
                type="text"
                value={packBadge}
                onChange={(e) => setPackBadge(e.target.value)}
                placeholder="Badge label"
                className={inputClass}
              />
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={packAccent}
                  onChange={(e) => setPackAccent(e.target.value)}
                  className="h-[40px] w-12 rounded-xl border border-zinc-700 bg-zinc-950 p-1"
                />
                <select
                  value={packStatus}
                  onChange={(e) => setPackStatus(e.target.value as PromptStatus)}
                  className={`${inputClass} flex-1`}
                >
                  <option value="published">Published (Live)</option>
                  <option value="draft">Draft</option>
                  <option value="archived">Archived</option>
                </select>
                <input
                  type="number"
                  value={packSortOrder}
                  onChange={(e) => setPackSortOrder(e.target.value)}
                  placeholder="Order"
                  className={`${inputClass} w-24`}
                />
              </div>
            </div>

            <input
              type="text"
              value={packSummary}
              onChange={(e) => setPackSummary(e.target.value)}
              placeholder="Short summary"
              className={`${inputClass} w-full`}
            />
            <textarea
              rows={3}
              value={packDescription}
              onChange={(e) => setPackDescription(e.target.value)}
              placeholder="Pack description"
              className={textareaClass}
            />
            <input
              type="text"
              value={packCoverUrl}
              onChange={(e) => setPackCoverUrl(e.target.value)}
              placeholder="Cover image URL (/media/gallery/...)"
              className={`${inputClass} w-full`}
            />
            <textarea
              rows={3}
              value={packPromptSlugs}
              onChange={(e) => setPackPromptSlugs(e.target.value)}
              placeholder="Prompt slugs (comma-separated, in display order)"
              className={`${textareaClass} font-mono`}
            />

            <div className="grid grid-cols-1 gap-2 border-t border-zinc-800 pt-3 sm:grid-cols-2">
              <input
                type="text"
                value={packSeoTitle}
                onChange={(e) => setPackSeoTitle(e.target.value)}
                placeholder="SEO title"
                className={inputClass}
              />
              <input
                type="text"
                value={packSeoKeywords}
                onChange={(e) => setPackSeoKeywords(e.target.value)}
                placeholder="SEO keywords (comma-separated)"
                className={inputClass}
              />
              <input
                type="text"
                value={packSeoDesc}
                onChange={(e) => setPackSeoDesc(e.target.value)}
                placeholder="SEO meta description"
                className={`${inputClass} sm:col-span-2`}
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={packFeatured}
                  onChange={(e) => setPackFeatured(e.target.checked)}
                  className="accent-[#d8ff38]"
                />
                <span>Featured pack</span>
              </label>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl bg-[#d8ff38] px-5 text-xs font-bold text-black"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{editingPackId ? 'Update Pack' : 'Create Pack'}</span>
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Initial Mockup Preview inspired by PromptPlum /libraries */
        <div className="rounded-3xl border border-zinc-800 bg-zinc-950 p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
            <div>
              <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#d8ff38]">
                PromptPlum-Style Interactive Mockup Preview
              </span>
              <h3 className="mt-1 text-lg font-bold text-white">
                How `gptx.vip/catalog` renders your live Libraries &amp; Prompts
              </h3>
            </div>
            <a
              href="/catalog"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              <span>View Public `/catalog`</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-black"
                    style={{ backgroundColor: cat.accentColor }}
                  >
                    {cat.badgeText}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-400">
                    {cat.promptCount ?? 0} prompts
                  </span>
                </div>
                <div className="text-base font-bold text-white">{cat.name}</div>
                <p className="text-xs text-zinc-400">{cat.description}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {prompts.slice(0, 6).map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-mono text-[#d8ff38]">
                      {p.categoryName}
                    </span>
                    <span className="text-zinc-500">{p.aspectRatio}</span>
                  </div>
                  <div className="text-sm font-bold text-white">{p.title}</div>
                  <p className="line-clamp-3 rounded-xl bg-zinc-950 p-2.5 font-mono text-[11px] text-zinc-300">
                    {p.promptText}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(p.promptText);
                    toast.success('Prompt copied');
                  }}
                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-[#d8ff38] text-xs font-bold text-black cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy Prompt</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
