import { Building2, Users } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';

export type ChatAvatarLook = {
  kind: 'person' | 'group' | 'building';
  name: string;
  src: string | null;
};

const GROUP_ICONS = { group: Users, building: Building2 };

export function ChatAvatar({ look }: { look: ChatAvatarLook }) {
  if (look.kind === 'person') {
    return <Avatar name={look.name} src={look.src} />;
  }
  const Icon = GROUP_ICONS[look.kind];
  return (
    <span
      aria-hidden
      className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text"
    >
      <Icon size={15} strokeWidth={1.75} />
    </span>
  );
}
