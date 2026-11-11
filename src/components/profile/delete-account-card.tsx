'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import type { FormState } from '@/lib/form-state';
import { deleteAccountAction } from '@/server/actions/profile';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useDictionary } from '@/components/i18n/locale-provider';

const INITIAL_STATE: FormState = {};
const CONFIRM_WORD = 'DELETE';

type DeleteAccountCardProps = {
  blockingWorkspace: { name: string; membersHref: string } | null;
};

export function DeleteAccountCard({ blockingWorkspace }: DeleteAccountCardProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(deleteAccountAction, INITIAL_STATE);
  const text = useDictionary().profile.deleteAccount;
  const error = state.error ?? state.fieldErrors?.password?.[0] ?? state.fieldErrors?.confirm?.[0];

  return (
    <Card
      id="delete-account"
      aria-labelledby="delete-heading"
      className="scroll-mt-20 border-[color-mix(in_srgb,var(--danger)_35%,transparent)]"
    >
      <CardHeader
        title={
          <span id="delete-heading" className="text-danger-text">
            {text.title}
          </span>
        }
      />
      <div className="flex flex-col gap-4 p-5">
        <p className="max-w-160 text-sm text-text-2">{text.body}</p>
        {blockingWorkspace && (
          <Alert
            tone="warning"
            title={text.lastAdminTitle(blockingWorkspace.name)}
            body={
              <>
                {text.lastAdminBefore}{' '}
                <Link href={blockingWorkspace.membersHref}>{text.lastAdminLink}</Link>{' '}
                {text.lastAdminAfter}
              </>
            }
          />
        )}
        <Button
          variant="destructive-soft"
          className="self-start"
          disabled={Boolean(blockingWorkspace)}
          onClick={() => setOpen(true)}
        >
          {text.button}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title={text.confirmTitle}
        body={text.confirmBody}
        confirmLabel={text.button}
        requireText={CONFIRM_WORD}
        requirePassword
        pending={pending}
        error={error}
        formAction={formAction}
      />
    </Card>
  );
}
