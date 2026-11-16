'use client';

import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Check, Pencil, Reply, SendHorizontal, X } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import type { ThreadMessage } from '@/lib/chat-thread';
import { MESSAGE_MAX_LENGTH } from '@/lib/chat';
import { COMPOSER_EMOJIS, insertAtCursor } from '@/lib/reactions';
import {
  editMessageAction,
  sendLocationAction,
  sendMessageAction,
  typingAction,
} from '@/server/actions/chat';
import { useRealtime } from './realtime';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Message } from '@/components/i18n/message';
import { Button } from '@/components/ui/button';
import { EmojiPicker } from '@/components/ui/emoji-picker';
import { FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/input';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useToast } from '@/components/ui/toast';
import { kindForFile } from '@/lib/media-prep';
import { AttachButton } from './attach-button';
import { LocationDraftBar, useChosenLocation, type FoundLocation } from './location-draft';
import { LocationPicker } from './location-picker';
import { MediaDraftBar, type MediaDraft } from './media-draft';
import { useMediaSender } from './use-media-sender';
import { VoiceRecorder, type VoiceNote } from './voice-recorder';

export type ComposerMode =
  { type: 'reply'; message: ThreadMessage } | { type: 'edit'; message: ThreadMessage } | null;

type ChatComposerProps = {
  workspaceId: string;
  chatId: string;
  mode: ComposerMode;
  onCancelMode: () => void;
  /** Shows the message in the thread straight away, before the server confirms it. */
  onSending: (body: string, replyTo: ThreadMessage | null) => void;
};

const INITIAL_STATE: FormState = {};

/** Others hear "is typing" at most this often while someone keeps typing. */
const TYPING_EVERY_MS = 3000;

function ModeBanner({ mode, onCancel }: { mode: NonNullable<ComposerMode>; onCancel: () => void }) {
  const text = useDictionary().chat.composerModes;
  const Icon = mode.type === 'edit' ? Pencil : Reply;
  const title = mode.type === 'edit' ? text.editing : text.replyingTo(mode.message.authorName);
  return (
    <div className="flex items-center gap-2 rounded-md border-s-4 border-accent bg-surface-2 px-2.5 py-1.5">
      <Icon size={14} strokeWidth={1.75} aria-hidden className="shrink-0 text-accent-text" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-accent-text">{title}</p>
        <p dir="auto" className="truncate text-sm text-text-2">
          {mode.message.body}
        </p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label={text.cancel}
        className="grid size-7 place-items-center rounded-full text-text-3 hover:bg-surface hover:text-text"
      >
        <X size={15} strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}

export function ChatComposer({
  workspaceId,
  chatId,
  mode,
  onCancelMode,
  onSending,
}: ChatComposerProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const modeRef = useRef(mode);
  const dictionary = useDictionary();
  const text = dictionary.chat.composer;
  const showToast = useToast();
  const media = useMediaSender(workspaceId, chatId);
  const [draft, setDraft] = useState<MediaDraft | null>(null);
  const [hasText, setHasText] = useState(false);
  const [recording, setRecording] = useState(false);
  const currentLocation = useChosenLocation();
  // The map loads the first time the picker opens, then stays for the next time.
  const [pickerOpened, setPickerOpened] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const realtime = useRealtime();
  const lastTypingSent = useRef(0);
  const [sendingLocation, setSendingLocation] = useState(false);

  useEffect(() => {
    modeRef.current = mode;
    const field = bodyRef.current;
    if (!field || !mode) {
      return;
    }
    if (mode.type === 'edit') {
      field.value = mode.message.body;
    }
    field.focus();
  }, [mode]);

  const [state, formAction, pending] = useActionState(
    async (previous: FormState, formData: FormData) => {
      const current = modeRef.current;
      if (current?.type === 'edit') {
        return editMessageAction(workspaceId, chatId, current.message.id, previous, formData);
      }
      const body = String(formData.get('body') ?? '').trim();
      if (body) {
        onSending(body, current?.type === 'reply' ? current.message : null);
      }
      clearComposer();
      const result = await sendMessageAction(workspaceId, chatId, previous, formData);
      if (!result.success && bodyRef.current) {
        bodyRef.current.value = body;
        setHasText(Boolean(body));
      }
      return result;
    },
    INITIAL_STATE,
  );
  const error = state.fieldErrors?.body?.[0] ?? state.error;

  useActionSuccess(state, () => {
    if (modeRef.current?.type === 'edit') {
      clearComposer();
    }
    bodyRef.current?.focus();
  });

  function clearComposer() {
    formRef.current?.reset();
    setHasText(false);
    onCancelMode();
  }

  function replyToId() {
    const current = modeRef.current;
    return current?.type === 'reply' ? current.message.id : undefined;
  }

  async function sendAttachment(file: File, kind: MediaDraft['kind'], durationMs?: number) {
    const caption = bodyRef.current?.value.trim() ?? '';
    const error = await media.send(file, kind, { caption, replyToId: replyToId(), durationMs });
    if (error) {
      showToast({ tone: 'danger', title: error });
      return;
    }
    setDraft(null);
    clearComposer();
  }

  async function sendLocation() {
    if (currentLocation.state.status !== 'ready') {
      return;
    }
    setSendingLocation(true);
    const result = await sendLocationAction(workspaceId, chatId, {
      ...currentLocation.state.location,
      replyToId: replyToId(),
    });
    setSendingLocation(false);
    if (result.error) {
      showToast({ tone: 'danger', title: result.error });
      return;
    }
    currentLocation.clear();
    clearComposer();
  }

  function shareLocation() {
    setDraft(null);
    setPickerOpened(true);
    setPickerOpen(true);
  }

  function chooseLocation(location: FoundLocation) {
    currentLocation.choose(location);
    setPickerOpen(false);
    bodyRef.current?.focus();
  }

  function tellOthersTyping() {
    const socketId = realtime.socketId();
    const now = Date.now();
    if (!realtime.connected || !socketId || now - lastTypingSent.current < TYPING_EVERY_MS) {
      return;
    }
    lastTypingSent.current = now;
    void typingAction(workspaceId, chatId, socketId).catch(() => undefined);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    if (currentLocation.state.status === 'ready') {
      event.preventDefault();
      if (!sendingLocation) {
        void sendLocation();
      }
      return;
    }
    if (!draft) {
      return;
    }
    event.preventDefault();
    if (!media.progress) {
      void sendAttachment(draft.file, draft.kind);
    }
  }

  function onPick(file: File, asDocument: boolean) {
    currentLocation.clear();
    setDraft({ file, kind: kindForFile(file, asDocument) });
    bodyRef.current?.focus();
  }

  function onVoiceNote(note: VoiceNote) {
    void sendAttachment(note.file, 'AUDIO', note.durationMs);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Escape' && modeRef.current) {
      event.preventDefault();
      clearComposer();
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      formRef.current?.requestSubmit();
    }
  }

  function addEmoji(emoji: string) {
    const field = bodyRef.current;
    if (!field) {
      return;
    }
    const next = insertAtCursor(field.value, field.selectionStart, field.selectionEnd, emoji);
    field.value = next.text;
    field.focus();
    field.setSelectionRange(next.caret, next.caret);
  }

  function cancelMode() {
    clearComposer();
  }

  const editing = mode?.type === 'edit';
  const busy = media.progress !== null || sendingLocation;
  const locationReady = currentLocation.state.status === 'ready';
  const canSend = editing || hasText || draft !== null || locationReady;

  return (
    <>
      <form
        ref={formRef}
        action={formAction}
        onSubmit={onSubmit}
        className="flex flex-col gap-1.5 border-t border-border px-3 py-2"
      >
        {mode && <ModeBanner mode={mode} onCancel={cancelMode} />}
        <LocationDraftBar state={currentLocation.state} onRemove={currentLocation.clear} />
        {draft && (
          <MediaDraftBar draft={draft} progress={media.progress} onRemove={() => setDraft(null)} />
        )}
        {!draft && media.progress && (
          <p className="text-xs text-text-3" aria-live="polite">
            {dictionary.chat.media.uploading(media.progress.percent)}
          </p>
        )}
        {mode?.type === 'reply' && <input type="hidden" name="replyToId" value={mode.message.id} />}
        <div className="flex items-end gap-2">
          <div className={recording ? 'hidden' : 'flex items-end gap-1'}>
            <EmojiPicker
              emojis={COMPOSER_EMOJIS}
              side="above"
              label={dictionary.comments.addEmoji}
              onPick={addEmoji}
            />
            {!editing && (
              <AttachButton disabled={busy} onPick={onPick} onShareLocation={shareLocation} />
            )}
          </div>
          <label htmlFor="chat-message" className="sr-only">
            {text.label}
          </label>
          <Textarea
            id="chat-message"
            ref={bodyRef}
            name="body"
            dir="auto"
            rows={1}
            required={!draft && !locationReady}
            autoComplete="off"
            maxLength={MESSAGE_MAX_LENGTH}
            placeholder={draft ? dictionary.chat.media.captionPlaceholder : text.placeholder}
            onInput={(event) => {
              setHasText(event.currentTarget.value.trim() !== '');
              tellOthersTyping();
            }}
            hidden={recording}
            aria-describedby="chat-message-hint"
            invalid={Boolean(error)}
            onKeyDown={onKeyDown}
            className="max-h-32 min-h-10! flex-1 resize-none!"
          />
          {canSend ? (
            <Button
              type="submit"
              variant="primary"
              icon={editing ? Check : SendHorizontal}
              iconOnly
              disabled={busy}
              loading={(pending && editing) || busy}
              aria-label={editing ? dictionary.chat.composerModes.save : text.send}
              className={editing ? undefined : 'icon-flip'}
            />
          ) : (
            <VoiceRecorder
              disabled={busy}
              onRecorded={onVoiceNote}
              onRecordingChange={setRecording}
            />
          )}
        </div>
        <p id="chat-message-hint" className="hidden text-xs text-text-3 md:block">
          {text.hint}
        </p>
        {error && (
          <FieldError>
            <Message text={error} />
          </FieldError>
        )}
      </form>
      {pickerOpened && (
        <LocationPicker
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onChoose={chooseLocation}
        />
      )}
    </>
  );
}
