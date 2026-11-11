import { MessageCircle } from 'lucide-react';
import { getDictionary } from '@/server/i18n';
import { EmptyState } from '@/components/ui/empty-state';

export default async function ChatIndexPage() {
  const text = (await getDictionary()).chat;

  return (
    <div className="grid flex-1 place-items-center p-6">
      <EmptyState icon={MessageCircle} title={text.title} body={text.pickChat} />
    </div>
  );
}
