'use client';

import { useParams } from 'next/navigation';
import { SearchX } from 'lucide-react';
import { workspacePath } from '@/lib/paths';
import { useDictionary } from '@/components/i18n/locale-provider';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';

/** Something inside a workspace is missing: say so inside the app, with the sidebar still there. */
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
