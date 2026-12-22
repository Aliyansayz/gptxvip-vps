import React, { useMemo, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { CatalogToolDefinition } from '../../shared/catalogFacets';

const LABEL_CLASS =
  'block font-mono text-xs font-bold uppercase tracking-[0.08em] text-slate-500';
const FIELD_CLASS =
  'mt-1.5 min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3 text-sm text-slate-900 focus:border-[#343edb] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#343edb]/30';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectFieldProps {
  id: string;
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
}

const SelectField: React.FC<SelectFieldProps> = ({
  id,
  label,
  value,
  options,
  onChange,
}) => (
  <div>
    <label htmlFor={id} className={LABEL_CLASS}>
      {label}
    </label>
    <select
      id={id}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={FIELD_CLASS}
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </div>
);

const PromptOutput: React.FC<{ text: string; negative?: string }> = ({
  text,
  negative,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-2xl border border-black/10 bg-slate-50/80 p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-slate-500">
          Generated prompt
        </h3>
        <button
          type="button"
          onClick={() => {
            void handleCopy();
          }}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#343edb] focus-visible:ring-offset-2 sm:min-h-9 ${
            copied
              ? 'bg-emerald-600 text-white'
              : 'bg-[#09090b] text-[#d8ff38] hover:bg-zinc-800'
          }`}
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <p className="max-w-[75ch] whitespace-pre-wrap break-words font-mono text-[0.8125rem] leading-[1.65] text-slate-700">
        {text}
      </p>
      {negative && (
        <p className="mt-3 max-w-[75ch] whitespace-pre-wrap break-words rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs leading-[1.6] text-rose-800">
          <strong className="font-bold">Negative:</strong> {negative}
        </p>
      )}
    </div>
  );
};

const HeadshotGenerator: React.FC = () => {
  const [purpose, setPurpose] = useState('LinkedIn profile');
  const [lighting, setLighting] = useState('soft window daylight');
  const [backdrop, setBackdrop] = useState('warm gray seamless studio');
  const [wardrobe, setWardrobe] = useState('tailored navy blazer');

  const prompt = useMemo(
    () =>
      `Professional ${purpose} headshot. Preserve the subject's exact facial identity, hairline, skin tone, glasses and natural features from the reference photo. ${lighting}, ${backdrop} backdrop, wearing ${wardrobe}. Sharp focus on the eyes, natural skin texture with visible pores, flattering 85mm portrait lens at f/2.0, high-end editorial studio photography, 1:1 square crop.`,
    [backdrop, lighting, purpose, wardrobe]
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id="headshot-purpose"
          label="Headshot purpose"
          value={purpose}
          onChange={setPurpose}
          options={[
            { value: 'LinkedIn profile', label: 'LinkedIn profile' },
            { value: 'founder page', label: 'Founder / about page' },
            { value: 'team directory', label: 'Team directory' },
            { value: 'speaker bio', label: 'Speaker bio' },
            { value: 'actor casting', label: 'Actor casting' },
          ]}
        />
        <SelectField
          id="headshot-lighting"
          label="Lighting"
          value={lighting}
          onChange={setLighting}
          options={[
            { value: 'soft window daylight', label: 'Soft window daylight' },
            { value: 'warm tungsten studio', label: 'Warm tungsten studio' },
            { value: 'high-key beauty-dish', label: 'High-key beauty dish' },
            { value: 'dramatic Rembrandt', label: 'Dramatic Rembrandt' },
            { value: 'golden-hour outdoor', label: 'Golden-hour outdoor' },
          ]}
        />
        <SelectField
          id="headshot-backdrop"
          label="Backdrop"
          value={backdrop}
          onChange={setBackdrop}
          options={[
            { value: 'warm gray seamless studio', label: 'Warm gray seamless' },
            { value: 'blurred modern office', label: 'Blurred modern office' },
            { value: 'city skyline bokeh', label: 'City skyline bokeh' },
            { value: 'dark charcoal studio', label: 'Dark charcoal studio' },
            { value: 'neutral outdoor bokeh', label: 'Neutral outdoor bokeh' },
          ]}
        />
        <SelectField
          id="headshot-wardrobe"
          label="Wardrobe"
          value={wardrobe}
          onChange={setWardrobe}
          options={[
            { value: 'tailored navy blazer', label: 'Tailored navy blazer' },
            { value: 'cream knit sweater', label: 'Cream knit sweater' },
            { value: 'black turtleneck', label: 'Black turtleneck' },
            { value: 'white clinical coat', label: 'White clinical coat' },
            { value: 'smart-casual denim', label: 'Smart-casual denim' },
          ]}
        />
      </div>
      <PromptOutput
        text={prompt}
        negative="airbrushed skin, waxy face, distorted glasses, changed identity, extra fingers, watermark"
      />
    </div>
  );
};

const ProductPhotoGenerator: React.FC = () => {
  const [product, setProduct] = useState('skincare bottle');
  const [surface, setSurface] = useState('white marble plinth');
  const [lighting, setLighting] = useState('soft studio softbox');
  const [placement, setPlacement] = useState('Shopify hero');

  const prompt = useMemo(
    () =>
      `Commercial product photograph of a ${product} on a ${surface}, ${lighting}. Preserve the exact product shape, color, label text and packaging details from the reference image. Styled for ${placement} with generous negative space, realistic contact shadow, crisp focus, high-end advertising photography, 4:5 vertical composition.`,
    [lighting, placement, product, surface]
  );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id="product-type"
          label="Product"
          value={product}
          onChange={setProduct}
          options={[
            { value: 'skincare bottle', label: 'Skincare bottle' },
            { value: 'sneaker', label: 'Sneaker' },
            { value: 'coffee bag', label: 'Coffee bag' },
            { value: 'luxury watch', label: 'Luxury watch' },
            { value: 'headphones', label: 'Headphones' },
            { value: 'ceramic mug', label: 'Ceramic mug' },
          ]}
        />
        <SelectField
          id="product-surface"
          label="Surface"
          value={surface}
          onChange={setSurface}
          options={[
            { value: 'white marble plinth', label: 'White marble plinth' },
            { value: 'warm oak table', label: 'Warm oak table' },
            { value: 'wet stone slab', label: 'Wet stone slab' },
            { value: 'sand dune', label: 'Sand dune' },
            { value: 'seamless studio white', label: 'Seamless studio white' },
          ]}
        />
        <SelectField
          id="product-lighting"
          label="Lighting"
          value={lighting}
          onChange={setLighting}
          options={[
            { value: 'soft studio softbox', label: 'Soft studio softbox' },
            { value: 'dramatic rim light', label: 'Dramatic rim light' },
            { value: 'golden-hour sunlight', label: 'Golden-hour sunlight' },
            { value: 'moody dark luxury', label: 'Moody dark luxury' },
            { value: 'bright airy daylight', label: 'Bright airy daylight' },
          ]}
        />
        <SelectField
          id="product-placement"
          label="Placement"
          value={placement}
          onChange={setPlacement}
          options={[
            { value: 'Shopify hero', label: 'Shopify hero' },
            { value: 'Amazon listing', label: 'Amazon listing' },
            { value: 'Meta ad', label: 'Meta ad' },
            { value: 'Instagram post', label: 'Instagram post' },
          ]}
        />
      </div>
      <PromptOutput
        text={prompt}
        negative="changed label, distorted logo, floating product, harsh hotspot, clutter, watermark"
      />
    </div>
  );
};

const PromptImprover: React.FC = () => {
  const [idea, setIdea] = useState('Make my portrait look cinematic');
  const [style, setStyle] = useState('cinematic portrait');
  const [model, setModel] = useState('ChatGPT (GPT Image)');

  const prompt = useMemo(() => {
    const cleanIdea = idea.trim() || 'A portrait of me';
    return `${cleanIdea}. Preserve the subject's exact facial identity, hairline, skin tone and body proportions from the reference photo. Style: ${style}. Describe specific lighting, lens, environment and color-grade language, natural skin texture and photoreal detail. Optimized for ${model}: concise clauses, an explicit identity-preservation sentence, and a short negative prompt. Negative prompt: changed identity, plastic skin, extra fingers, warped background, watermark.`;
  }, [idea, model, style]);

  return (
    <div className="space-y-5">
      <div>
        <label htmlFor="improver-idea" className={LABEL_CLASS}>
          Your rough idea
        </label>
        <textarea
          id="improver-idea"
          value={idea}
          onChange={(event) => setIdea(event.target.value)}
          rows={3}
          className={`${FIELD_CLASS} py-2.5`}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id="improver-style"
          label="Target look"
          value={style}
          onChange={setStyle}
          options={[
            { value: 'cinematic portrait', label: 'Cinematic portrait' },
            { value: 'editorial fashion', label: 'Editorial fashion' },
            { value: 'product photography', label: 'Product photography' },
            { value: 'studio headshot', label: 'Studio headshot' },
            { value: 'vintage film', label: 'Vintage film' },
            { value: '3D collectible', label: '3D collectible' },
          ]}
        />
        <SelectField
          id="improver-model"
          label="Target model"
          value={model}
          onChange={setModel}
          options={[
            { value: 'ChatGPT (GPT Image)', label: 'ChatGPT (GPT Image)' },
            { value: 'Gemini', label: 'Gemini' },
            { value: 'Nano Banana', label: 'Nano Banana' },
            { value: 'Midjourney', label: 'Midjourney' },
          ]}
        />
      </div>
      <PromptOutput text={prompt} />
    </div>
  );
};

export interface CatalogToolWorkbenchProps {
  tool: CatalogToolDefinition;
}

export const CatalogToolWorkbench: React.FC<CatalogToolWorkbenchProps> = ({
  tool,
}) => {
  return (
    <section
      aria-labelledby="tool-workbench-heading"
      className="rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-7"
    >
      <h2
        id="tool-workbench-heading"
        className="text-xl font-bold tracking-[-0.02em] text-slate-950"
      >
        Build your prompt
      </h2>
      <p className="mt-1 max-w-[65ch] text-sm leading-[1.6] text-pretty text-slate-600">
        Choose a few options, then copy the finished prompt into your favorite
        AI image editor with a reference photo attached.
      </p>
      <div className="mt-5">
        {tool.slug === 'headshot-prompt-generator' ? (
          <HeadshotGenerator />
        ) : tool.slug === 'product-photo-prompt-generator' ? (
          <ProductPhotoGenerator />
        ) : (
          <PromptImprover />
        )}
      </div>
    </section>
  );
};
