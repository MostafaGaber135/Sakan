import { Building2, Users } from 'lucide-react';
import { cx } from '@/lib/class-names';
import { Avatar } from '@/components/ui/avatar';

export type ChatAvatarLook = {
  kind: 'person' | 'group' | 'building';
  name: string;
  src: string | null;
};

const GROUP_ICONS = { group: Users, building: Building2 };

type ChatAvatarSize = 'md' | 'xl';

const ICON_FRAME: Record<ChatAvatarSize, { box: string; icon: number }> = {
  md: { box: 'size-8', icon: 15 },
  xl: { box: 'size-[72px]', icon: 30 },
};

export function ChatAvatar({ look, size = 'md' }: { look: ChatAvatarLook; size?: ChatAvatarSize }) {
  if (look.kind === 'person' || look.src) {
    return <Avatar name={look.name} src={look.src} size={size} />;
  }
  const Icon = GROUP_ICONS[look.kind];
  const frame = ICON_FRAME[size];
  return (
    <span
      aria-hidden
      className={cx(
        'grid shrink-0 place-items-center rounded-full bg-accent-subtle text-accent-text',
        frame.box,
      )}
    >
      <Icon size={frame.icon} strokeWidth={1.75} />
    </span>
  );
}
