'use client';

import { useEffect, useMemo } from 'react';
import { FileText, Film, X } from 'lucide-react';
import { formatFileSize, type MediaKind } from '@/lib/chat-media';
import { useDictionary } from '@/components/i18n/locale-provider';
import type { SendProgress } from './use-media-sender';

export type MediaDraft = { file: File; kind: MediaKind };

/** A local preview of a picked photo, released when the draft changes. */
function usePreviewUrl(draft: MediaDraft) {
  const url = useMemo(
    () => (draft.kind === 'IMAGE' ? URL.createObjectURL(draft.file) : null),
    [draft],
  );
  useEffect(
    () => () => {
      if (url) {
        URL.revokeObjectURL(url);
      }
    },
    [url],
  );
  return url;
}

function progressLabel(
  progress: NonNullable<SendProgress>,
  text: ReturnType<typeof useDictionary>['chat']['media'],
) {
  return progress.phase === 'compressing'
    ? text.compressing(progress.percent)
    : text.uploading(progress.percent);
}

type MediaDraftBarProps = {
  draft: MediaDraft;
  progress: SendProgress;
  onRemove: () => void;
};

export function MediaDraftBar({ draft, progress, onRemove }: MediaDraftBarProps) {
  const dictionary = useDictionary();
  const text = dictionary.chat.media;
  const sizeUnits = dictionary.ui.sizeUnits;
  const previewUrl = usePreviewUrl(draft);
  const Icon = draft.kind === 'VIDEO' ? Film : FileText;

  return (
    <div className="flex items-center gap-3 rounded-md bg-surface-2 p-2">
      {previewUrl ? (
        // A local object URL of the picked file; next/image cannot optimise it.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={previewUrl} alt="" className="size-12 shrink-0 rounded object-cover" />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded bg-surface text-text-3">
          <Icon size={20} strokeWidth={1.75} aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p dir="auto" className="truncate text-sm font-medium">
          {draft.file.name}
        </p>
        <p className="text-xs text-text-3" aria-live="polite">
          {progress ? progressLabel(progress, text) : formatFileSize(draft.file.size, sizeUnits)}
        </p>
        {progress && (
          <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface">
            <div
              className="h-full bg-accent transition-[width]"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        )}
      </div>
      {!progress && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={text.removeAttachment}
          className="grid size-7 place-items-center rounded-full text-text-3 hover:bg-surface hover:text-text"
        >
          <X size={15} strokeWidth={1.75} aria-hidden />
        </button>
      )}
    </div>
  );
}
