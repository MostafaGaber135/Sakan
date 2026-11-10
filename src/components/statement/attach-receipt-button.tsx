'use client';

import { Message } from '@/components/i18n/message';
import { useActionState, useState } from 'react';
import { Paperclip } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { uploadReceiptAction } from '@/server/actions/maintenance';
import { Button } from '@/components/ui/button';
import { FileUpload } from '@/components/ui/file-upload';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useActionSuccess } from '@/components/ui/use-action-success';
import { useDictionary } from '@/components/i18n/locale-provider';

const INITIAL_STATE: FormState = {};

export function AttachReceiptButton({
  workspaceId,
  ledgerEntryId,
}: {
  workspaceId: string;
  ledgerEntryId: string;
}) {
  const [open, setOpen] = useState(false);
  const showToast = useToast();
  const dictionary = useDictionary();
  const text = dictionary.statement.attach;
  const [state, formAction, pending] = useActionState(
    uploadReceiptAction.bind(null, workspaceId, ledgerEntryId),
    INITIAL_STATE,
  );

  useActionSuccess(state, () => {
    setOpen(false);
    showToast({ tone: 'success', title: text.done });
  });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-sm font-medium text-accent-text hover:underline"
      >
        <Paperclip size={14} strokeWidth={1.75} aria-hidden />
        {text.button}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={text.title}>
        <form action={formAction} className="flex flex-col gap-4">
          <FileUpload name="photo" label={dictionary.ui.dropReceipt} />
          {state.error && (
            <p className="text-sm text-danger-text">
              <Message text={state.error} />
            </p>
          )}
          <div className="-mx-6 -mb-5 flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-3.5 sm:rounded-b-lg">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {dictionary.common.cancel}
            </Button>
            <Button type="submit" variant="primary" loading={pending}>
              {text.submit}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
