'use client';

import { useRef } from 'react';
import { FileText, Image as ImageIcon, MapPin, Paperclip } from 'lucide-react';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Menu, MenuButton } from '@/components/ui/menu';

type AttachButtonProps = {
  disabled: boolean;
  onPick: (file: File, asDocument: boolean) => void;
  onShareLocation: () => void;
};

export function AttachButton({ disabled, onPick, onShareLocation }: AttachButtonProps) {
  const dictionary = useDictionary();
  const text = dictionary.chat.media;
  const locationText = dictionary.chat.location;
  const mediaInput = useRef<HTMLInputElement>(null);
  const documentInput = useRef<HTMLInputElement>(null);

  function picked(input: HTMLInputElement | null, asDocument: boolean) {
    const file = input?.files?.[0];
    if (input) {
      input.value = '';
    }
    if (file) {
      onPick(file, asDocument);
    }
  }

  return (
    <>
      <input
        ref={mediaInput}
        type="file"
        accept="image/*,video/*"
        hidden
        onChange={(event) => picked(event.currentTarget, false)}
      />
      <input
        ref={documentInput}
        type="file"
        hidden
        onChange={(event) => picked(event.currentTarget, true)}
      />
      <Menu
        className="top-auto bottom-[calc(100%+6px)]"
        trigger={(props) => (
          <button
            type="button"
            {...props}
            disabled={disabled}
            aria-label={text.attach}
            title={text.attach}
            className="grid size-8 place-items-center rounded-sm text-text-3 hover:bg-surface-2 hover:text-text disabled:opacity-50"
          >
            <Paperclip size={18} strokeWidth={1.75} aria-hidden />
          </button>
        )}
      >
        <MenuButton icon={ImageIcon} onClick={() => mediaInput.current?.click()}>
          {text.photoOrVideo}
        </MenuButton>
        <MenuButton icon={FileText} onClick={() => documentInput.current?.click()}>
          {text.document}
        </MenuButton>
        <MenuButton icon={MapPin} onClick={onShareLocation}>
          {locationText.share}
        </MenuButton>
      </Menu>
    </>
  );
}
