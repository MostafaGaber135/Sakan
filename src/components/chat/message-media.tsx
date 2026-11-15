'use client';

import { useState } from 'react';
import { Download, ExternalLink, FileText } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { formatDuration, formatFileSize, servesInline } from '@/lib/chat-media';
import type { ThreadMedia } from '@/lib/chat-thread';
import { useDictionary } from '@/components/i18n/locale-provider';
import { ButtonLink } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

/** Media keeps a steady box while it loads, from the sizes stored with it. */
const MEDIA_MAX_HEIGHT_PX = 320;

function aspectStyle(media: ThreadMedia) {
  return media.width && media.height
    ? { aspectRatio: `${media.width} / ${media.height}` }
    : undefined;
}

function Photo({ media }: { media: ThreadMedia }) {
  const text = useDictionary().chat.media;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={text.viewPhoto}
        className="block overflow-hidden rounded-xl"
      >
        {/* Private, member-only files served by our own route; next/image would not add anything. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={media.url}
          alt=""
          loading="lazy"
          width={media.width ?? undefined}
          height={media.height ?? undefined}
          style={{ ...aspectStyle(media), maxHeight: MEDIA_MAX_HEIGHT_PX }}
          className="block h-auto max-w-full object-cover"
        />
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={media.fileName}
        size="lg"
        footer={
          <ButtonLink href={media.downloadUrl} icon={Download} download={media.fileName}>
            {text.download}
          </ButtonLink>
        }
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={media.url} alt="" className="mx-auto max-h-[70dvh] max-w-full object-contain" />
      </Modal>
    </>
  );
}

function FileCard({ media, mine }: { media: ThreadMedia; mine: boolean }) {
  const dictionary = useDictionary();
  const text = dictionary.chat.media;
  const linkClass = cx(
    'inline-flex items-center gap-1 text-sm font-medium underline-offset-2 hover:underline',
    mine ? 'text-on-accent' : 'text-accent-text',
  );
  return (
    <div className="flex min-w-56 items-center gap-3">
      <span
        className={cx(
          'grid size-10 shrink-0 place-items-center rounded-lg',
          mine ? 'bg-on-accent/15' : 'bg-surface',
        )}
      >
        <FileText size={20} strokeWidth={1.75} aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span dir="auto" className="truncate font-medium">
          {media.fileName}
        </span>
        <span className="text-xs opacity-80">
          {formatFileSize(media.sizeBytes, dictionary.ui.sizeUnits)}
        </span>
        <span className="mt-1 flex gap-3">
          {servesInline(media.contentType) && (
            <a href={media.url} target="_blank" rel="noopener" className={linkClass}>
              <ExternalLink size={13} strokeWidth={1.75} aria-hidden />
              {text.open}
            </a>
          )}
          <a href={media.downloadUrl} download={media.fileName} className={linkClass}>
            <Download size={13} strokeWidth={1.75} aria-hidden />
            {text.download}
          </a>
        </span>
      </span>
    </div>
  );
}

export function MessageMedia({ media, mine }: { media: ThreadMedia; mine: boolean }) {
  const text = useDictionary().chat.media;
  switch (media.kind) {
    case 'IMAGE':
      return <Photo media={media} />;
    case 'VIDEO':
      return (
        <video
          src={media.url}
          controls
          playsInline
          preload="metadata"
          style={{ ...aspectStyle(media), maxHeight: MEDIA_MAX_HEIGHT_PX }}
          className="block max-w-full rounded-xl bg-black"
        />
      );
    case 'AUDIO':
      return (
        <span className="flex flex-col gap-1">
          <audio src={media.url} controls preload="metadata" className="w-64 max-w-full" />
          <span className="text-xs opacity-80">
            {text.voice}
            {media.durationMs ? ` · ${formatDuration(media.durationMs)}` : ''}
          </span>
        </span>
      );
    case 'FILE':
      return <FileCard media={media} mine={mine} />;
  }
}
