'use client';

import { useParams } from 'next/navigation';
import { SearchX } from 'lucide-react';
import { workspacePath } from '@/lib/paths';
import { useDictionary } from '@/components/i18n/locale-provider';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';

/** Show the not-found message inside the app, so the sidebar stays. */
export default function WorkspaceNotFound() {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const text = useDictionary().status;

  return (
    <Card>
      <EmptyState
        icon={SearchX}
        title={text.notFoundTitle}
        body={text.notFoundBody}
        action={
          <ButtonLink href={workspacePath(workspaceId)} variant="primary">
            {text.backToDashboard}
          </ButtonLink>
        }
      />
    </Card>
  );
}
