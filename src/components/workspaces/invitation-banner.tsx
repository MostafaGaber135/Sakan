'use client';

import { useTransition } from 'react';
import { Mail } from 'lucide-react';
import type { FormState } from '@/lib/form-state';
import { acceptInvitationAction, declineInvitationAction } from '@/server/actions/invitation';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useDictionary } from '@/components/i18n/locale-provider';

type InvitationBannerProps = {
  token: string;
  title: string;
  meta: string;
};

export function InvitationBanner({ token, title, meta }: InvitationBannerProps) {
  const showToast = useToast();
  const [accepting, startAccepting] = useTransition();
  const [declining, startDeclining] = useTransition();
  const text = useDictionary().workspaces.invitation;

  function run(action: (token: string) => Promise<FormState>, start: typeof startAccepting) {
    start(async () => {
      const result = await action(token);
      if (result.error) {
        showToast({ tone: 'danger', title: result.error });
      }
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-3 border-b border-border bg-info-subtle px-5 py-3">
      <Mail size={18} strokeWidth={1.75} aria-hidden className="shrink-0 text-info-text" />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-medium">{title}</span>
        <span className="text-xs text-text-2">{meta}</span>
      </div>
      <div className="flex gap-2">
        <Button
          variant="ghost"
          size="sm"
          loading={declining}
          disabled={accepting}
          onClick={() => run(declineInvitationAction, startDeclining)}
        >
          {text.decline}
        </Button>
        <Button
          size="sm"
          loading={accepting}
          disabled={declining}
          onClick={() => run(acceptInvitationAction, startAccepting)}
        >
          {text.accept}
        </Button>
      </div>
    </li>
  );
}
