'use client';

import { useRef, useState, type DragEvent } from 'react';
import { AlertCircle, Image as ImageIcon, Trash2, Upload } from 'lucide-react';
import { cx } from '@/lib/class-names';
import {
  describeRejectedFile,
  detectImageType,
  formatFileSize,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_MEGABYTES,
} from '@/lib/files';
import { Button } from './button';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';

const ACCEPTED_TYPES = 'image/jpeg,image/png,image/webp';
const HEADER_BYTES = 16;

type Picked = { name: string; size: number; type: string; previewUrl: string };

type FileUploadProps = {
  name: string;
  id?: string;
  label?: string;
  compact?: boolean;
  disabled?: boolean;
};

async function readHeader(file: File) {
  return new Uint8Array(await file.slice(0, HEADER_BYTES).arrayBuffer());
}

export function FileUpload({
  name,
  id,
  label,
  compact = false,
  disabled,
}: FileUploadProps) {
  const inputId = id ?? `${name}-file`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [error, setError] = useState<string | null>(null);
  const text = useDictionary().ui;

  async function accept(file: File | undefined) {
    if (!file) {
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      reject(`The image must be ${MAX_IMAGE_MEGABYTES} MB or smaller.`);
      return;
    }
    const header = await readHeader(file);
    const contentType = detectImageType(header);
    if (!contentType) {
      reject(`We detected ${describeRejectedFile(header)}. Upload a JPG, PNG or WebP image.`);
      return;
    }
    setError(null);
    setPicked({
      name: file.name,
      size: file.size,
      type: contentType,
      previewUrl: URL.createObjectURL(file),
    });
  }

  function reject(message: string) {
    setPicked(null);
    setError(message);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  }

  function clear() {
    setPicked(null);
    setError(null);
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setDragging(false);
    const files = event.dataTransfer.files;
    if (inputRef.current && files.length > 0) {
      inputRef.current.files = files;
      void accept(files[0]);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        name={name}
        accept={ACCEPTED_TYPES}
        disabled={disabled}
        className="sr-only"
        id={inputId}
        onChange={(event) => void accept(event.target.files?.[0])}
      />
      {picked ? (
        <div className="flex items-center gap-3 rounded-md border border-border bg-surface px-2.5 py-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={picked.previewUrl}
            alt=""
            className="size-10 shrink-0 rounded-sm object-cover"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{picked.name}</p>
            <p className="text-xs text-text-3">
              {formatFileSize(picked.size)} · {text.checked(picked.type)}
            </p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            icon={Trash2}
            aria-label={text.removeFile}
            onClick={clear}
          />
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cx(
            'flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-dashed bg-surface text-center text-text-2',
            compact ? 'flex-row px-4 py-3 text-base' : 'flex-col p-5',
            dragging && 'border-solid border-accent bg-accent-subtle',
            error ? 'border-danger' : !dragging && 'border-border-strong',
          )}
        >
          {error ? (
            <AlertCircle size={18} strokeWidth={1.75} aria-hidden className="text-danger-text" />
          ) : compact ? (
            <Upload size={16} strokeWidth={1.75} aria-hidden />
          ) : (
            <ImageIcon size={18} strokeWidth={1.75} aria-hidden />
          )}
          <span className={compact ? '' : 'text-base font-medium text-text'}>
            {dragging ? text.releaseToUpload : (label ?? text.dropImage)}{' '}
            {!dragging && <span className="font-medium text-accent-text">{text.browse}</span>}
          </span>
          {!compact && (
            <span className="text-xs text-text-3">
              {text.imageTypes(MAX_IMAGE_MEGABYTES)}
            </span>
          )}
        </label>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger-text">
          <Message text={error} />
        </p>
      )}
    </div>
  );
}
