import React, { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';

const DEFAULT_RATIO = 4 / 3;

/**
 * Accepts "3:4", "3/4", "3x4" or a plain numeric ratio such as "0.75" and
 * returns a usable width / height number. Invalid hints fall back silently.
 */
export function parseAspectRatio(
  value: string | null | undefined,
  fallback = DEFAULT_RATIO
): number {
  if (!value) return fallback;
  const raw = value.trim().toLowerCase();
  if (!raw || raw === 'auto') return fallback;
  const pair = raw.match(
    /^(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)$/
  );
  if (pair) {
    const width = Number(pair[1]);
    const height = Number(pair[2]);
    return width > 0 && height > 0 ? width / height : fallback;
  }
  const single = Number(raw);
  return Number.isFinite(single) && single > 0 ? single : fallback;
}

export type CatalogImageTone = 'light' | 'dark';

export interface CatalogImageFrameProps {
  src: string;
  alt: string;
  /** Optional hint such as "3:4" or "4:5" so the frame reserves space before load. */
  aspectRatio?: string | null;
  /** Used when no aspectRatio hint is available. */
  fallbackRatio?: number;
  /** Caps very tall images so a single card never dominates the viewport. */
  maxHeight?: number;
  /** Surface the frame sits on. Dark tone is used inside the prompt modal. */
  tone?: CatalogImageTone;
  /** Extra classes for the frame itself. */
  className?: string;
  /** Extra classes for the image element. */
  imageClassName?: string;
  loading?: 'eager' | 'lazy';
  children?: React.ReactNode;
}

/**
 * Shows the entire catalog image without cropping and adapts its frame to the
 * image's natural aspect ratio, whatever it is. The optional aspectRatio hint
 * reserves space before the image finishes loading. A shimmer covers the gap
 * while loading and a graceful fallback replaces broken images.
 */
export const CatalogImageFrame: React.FC<CatalogImageFrameProps> = ({
  src,
  alt,
  aspectRatio,
  fallbackRatio = DEFAULT_RATIO,
  maxHeight,
  tone = 'light',
  className = '',
  imageClassName = '',
  loading = 'lazy',
  children,
}) => {
  const [ratio, setRatio] = useState(() =>
    parseAspectRatio(aspectRatio, fallbackRatio)
  );
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(
    'loading'
  );
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setRatio(parseAspectRatio(aspectRatio, fallbackRatio));
    const img = imgRef.current;
    if (img?.complete) {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        setRatio(img.naturalWidth / img.naturalHeight);
        setStatus('loaded');
      } else {
        setStatus('error');
      }
    } else {
      setStatus('loading');
    }
  }, [src, aspectRatio, fallbackRatio]);

  const isDark = tone === 'dark';

  return (
    <span
      className={`relative flex w-full items-center justify-center overflow-hidden outline outline-1 -outline-offset-1 ${
        isDark
          ? 'bg-gradient-to-br from-zinc-900 via-zinc-950 to-black outline-white/10'
          : 'bg-gradient-to-br from-slate-50 via-slate-100 to-slate-200/70 outline-black/10'
      } ${className}`}
      style={{
        aspectRatio: String(ratio),
        maxHeight: maxHeight ? `${maxHeight}px` : undefined,
      }}
    >
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        onLoad={(event) => {
          const { naturalWidth, naturalHeight } = event.currentTarget;
          if (naturalWidth > 0 && naturalHeight > 0) {
            setRatio(naturalWidth / naturalHeight);
            setStatus('loaded');
          }
        }}
        onError={() => setStatus('error')}
        className={`h-full w-full object-contain transition-[opacity,transform] duration-300 ${
          status === 'loaded' ? 'opacity-100' : 'opacity-0'
        } ${imageClassName}`}
      />

      {status === 'loading' && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 animate-pulse ${
            isDark
              ? 'bg-gradient-to-br from-zinc-800/80 via-zinc-900/60 to-zinc-950/80'
              : 'bg-gradient-to-br from-slate-100 via-slate-200/60 to-slate-100'
          }`}
        />
      )}

      {status === 'error' && (
        <span
          className={`absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center ${
            isDark ? 'text-zinc-500' : 'text-slate-400'
          }`}
        >
          <ImageOff className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs font-medium">Preview unavailable</span>
        </span>
      )}

      {children}
    </span>
  );
};
