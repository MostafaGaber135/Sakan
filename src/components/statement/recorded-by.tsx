import { Avatar } from '@/components/ui/avatar';

export const SYSTEM_ACTOR_NAME = 'Sakan (automatic)';

type RecordedByProps = {
  user: { name: string; avatarUrl: string | null } | null;
  deletedName: string;
};

// Cron entries have no author and show the Sakan mark; anonymised accounts show "Deleted user".
export function RecordedBy({ user, deletedName }: RecordedByProps) {
  if (!user) {
    return (
      <span className="flex items-center gap-2">
        <Avatar name={SYSTEM_ACTOR_NAME} kind="system" size="sm" />
        {SYSTEM_ACTOR_NAME}
      </span>
    );
  }
  const deleted = user.name === deletedName;
  return (
    <span className="flex items-center gap-2">
      <Avatar name={user.name} src={user.avatarUrl} size="sm" kind={deleted ? 'deleted' : 'user'} />
      <span className={deleted ? 'text-text-3' : undefined}>{user.name}</span>
    </span>
  );
}
