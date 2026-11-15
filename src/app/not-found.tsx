import { SearchX } from 'lucide-react';
import { HOME_PATH } from '@/lib/paths';
import { ButtonLink } from '@/components/ui/button';
import { StatusScreen } from '@/components/ui/status-screen';
import { getDictionary } from '@/server/i18n';

export default async function NotFound() {
  const dictionary = await getDictionary();
  const text = dictionary.status;
  return (
    <StatusScreen
      icon={SearchX}
      brand={dictionary.common.brand}
      title={text.notFoundTitle}
      body={text.notFoundBody}
      action={
        <ButtonLink href={HOME_PATH} variant="primary">
          {text.yourWorkspaces}
        </ButtonLink>
      }
    />
  );
}
