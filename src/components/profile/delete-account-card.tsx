'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import type { FormState } from '@/lib/form-state';
import { deleteAccountAction } from '@/server/actions/profile';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

const INITIAL_STATE: FormState = {};
const CONFIRM_WORD = 'DELETE';

type DeleteAccountCardProps = {
  blockingWorkspace: { name: string; membersHref: string } | null;
};

export function DeleteAccountCard({ blockingWorkspace }: DeleteAccountCardProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(deleteAccountAction, INITIAL_STATE);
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
            Delete account
          </span>
        }
      />
      <div className="flex flex-col gap-4 p-5">
        <p className="max-w-160 text-sm text-text-2">
          Your name, email, photo, sessions and memberships are removed for good. Payments, expenses
          and comments you recorded stay in each building&apos;s books under “Deleted user”, so the
          ledger still adds up.
        </p>
        {blockingWorkspace && (
          <Alert
            tone="warning"
            title={`You're the last admin of ${blockingWorkspace.name}.`}
            body={
              <>
                A workspace needs at least one admin.{' '}
                <Link href={blockingWorkspace.membersHref}>Make someone else an admin</Link> first,
                then come back.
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
          Delete my account
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onClose={() => setOpen(false)}
        title="Delete your account?"
        body="This can't be undone. You leave every workspace and are signed out everywhere."
        confirmLabel="Delete my account"
        requireText={CONFIRM_WORD}
        requirePassword
        pending={pending}
        error={error}
        formAction={formAction}
      />
    </Card>
  );
}
