import { Avatar } from '@/components/ui/avatar';

type RecordedByProps = {
  user: { name: string; avatarUrl: string | null } | null;
  deletedName: string;
  systemName: string;
  deletedLabel: string;
};

export function RecordedBy({ user, deletedName, systemName, deletedLabel }: RecordedByProps) {
  if (!user) {
    return (
      <span className="flex items-center gap-2">
        <Avatar name={systemName} kind="system" size="sm" />
        {systemName}
      </span>
    );
  }
  const deleted = user.name === deletedName;
  return (
    <span className="flex items-center gap-2">
      <Avatar name={user.name} src={user.avatarUrl} size="sm" kind={deleted ? 'deleted' : 'user'} />
      <span className={deleted ? 'text-text-3' : undefined}>
        {deleted ? deletedLabel : user.name}
      </span>
    </span>
  );
}
