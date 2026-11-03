'use client';

import { useState, useTransition } from 'react';
import { Copy } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { invitationPath } from '@/lib/paths';
import { deleteInvitationAction, renewInvitationAction } from '@/server/actions/invitation';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

type InvitationActionsProps = {
  workspaceId: string;
  invitationId: string;
  token: string;
  expired: boolean;
};

const COPIED_RESET_MS = 2000;

// Live invitations can be copied, resent or revoked; expired ones can be sent again or deleted.
export function InvitationActions({
  workspaceId,
  invitationId,
  token,
  expired,
}: InvitationActionsProps) {
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);
  const showToast = useToast();

  function run(action: () => Promise<FormState>) {
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        showToast({ tone: 'danger', title: result.error });
      } else if (result.message) {
        showToast({ tone: 'success', title: result.message });
      }
    });
  }

  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}${invitationPath(token)}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), COPIED_RESET_MS);
  }

  const renew = () => run(() => renewInvitationAction(workspaceId, invitationId));
  const remove = () => run(() => deleteInvitationAction(workspaceId, invitationId));

  if (expired) {
    return (
      <div className="flex items-center justify-end gap-1">
        <Button size="sm" onClick={renew} disabled={pending}>
          Send again
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="text-danger-text"
          onClick={remove}
          disabled={pending}
        >
          Delete
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-1">
      <Button variant="ghost" size="sm" icon={Copy} onClick={copyLink}>
        {copied ? 'Copied' : 'Copy link'}
      </Button>
      <Button variant="ghost" size="sm" onClick={renew} disabled={pending}>
        Resend
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="text-danger-text"
        onClick={remove}
        disabled={pending}
      >
        Revoke
      </Button>
    </div>
  );
}
