'use client';

import { threadPermissions, type ThreadMessage } from '@/lib/chat-thread';
import type { DeleteScope } from '@/server/actions/chat';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

type DeleteMessageDialogProps = {
  message: ThreadMessage | null;
  pending: boolean;
  onClose: () => void;
  onDelete: (message: ThreadMessage, scope: DeleteScope) => void;
};

export function DeleteMessageDialog({
  message,
  pending,
  onClose,
  onDelete,
}: DeleteMessageDialogProps) {
  const text = useDictionary().chat.deleteDialog;
  const forEveryone = message ? threadPermissions(message, new Date()).canDeleteForEveryone : false;

  return (
    <Modal open={message !== null} onClose={onClose} title={text.title} showClose={false}>
      {message && (
        <div className="flex flex-col gap-2">
          {forEveryone && (
            <Button
              variant="destructive"
              block
              disabled={pending}
              onClick={() => onDelete(message, 'everyone')}
            >
              {text.forEveryone}
            </Button>
          )}
          <Button
            variant="destructive-soft"
            block
            disabled={pending}
            onClick={() => onDelete(message, 'me')}
          >
            {text.forMe}
          </Button>
          <Button variant="ghost" block onClick={onClose}>
            {text.cancel}
          </Button>
        </div>
      )}
    </Modal>
  );
}
