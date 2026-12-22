import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { cmsApiClient } from '../../services/cmsApiClient';
import type { PromptCatalogItemDto } from '../../shared/mediaAndCatalogContracts';

function copyTextFallback(text: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-9999px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

async function writeTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the legacy fallback below.
    }
  }
  return copyTextFallback(text);
}

export function usePromptCopy(
  onCopyCountUpdate?: (promptId: string, copyCount: number) => void
) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const resetTimerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    },
    []
  );

  const handleCopyPrompt = useCallback(
    async (prompt: PromptCatalogItemDto) => {
      const copied = await writeTextToClipboard(prompt.promptText);
      if (!copied) {
        toast.error('Could not copy prompt. Select the text and copy manually.');
        return;
      }

      setCopiedId(prompt.id);
      toast.success('Prompt copied. Paste it with your reference photo.');
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = window.setTimeout(() => setCopiedId(null), 1800);

      const res = await cmsApiClient
        .trackPromptCopy(prompt.slug)
        .catch(() => null);
      if (res) {
        onCopyCountUpdate?.(prompt.id, res.copyCount);
      }
    },
    [onCopyCountUpdate]
  );

  return { copiedId, handleCopyPrompt };
}
