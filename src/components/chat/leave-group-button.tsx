'use client';

import { useActionState, useState } from 'react';
import { LogOut } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { leaveGroupAction } from '@/server/actions/chat';
import { useDictionary } from '@/components/i18n/locale-provider';
import { useTranslateMessage } from '@/components/i18n/message';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

const INITIAL_STATE: FormState = {};

export function LeaveGroupButton({ workspaceId, chatId }: { workspaceId: string; chatId: string }) {
  const text = useDictionary().chat.leave;
  const translate = useTranslateMessage();
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(
    leaveGroupAction.bind(null, workspaceId, chatId),
    INITIAL_STATE,
  );

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        icon={LogOut}
        iconOnly
        aria-label={text.action}
        title={text.action}
        onClick={() => setOpen(true)}
      />
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={text.title}
        body={text.body}
        confirmLabel={text.confirm}
        pending={pending}
        error={state.error && translate(state.error)}
        formAction={formAction}
      />
    </>
  );
}
