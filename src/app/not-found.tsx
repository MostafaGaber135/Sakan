import { SearchX } from 'lucide-react';
import { HOME_PATH } from '@/lib/paths';
import { ButtonLink } from '@/components/ui/button';
import { StatusScreen } from '@/components/ui/status-screen';

export default function NotFound() {
  return (
    <StatusScreen
      icon={SearchX}
      title="Page not found"
      body="This page doesn't exist, or you don't have access to it."
      action={
        <ButtonLink href={HOME_PATH} variant="primary">
          Your workspaces
        </ButtonLink>
      }
    />
  );
}
