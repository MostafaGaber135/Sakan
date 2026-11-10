import type { ThemePreference } from '@/lib/theme';

export type WorkspaceOption = {
  id: string;
  name: string;
  detail: string;
};

export type ShellUser = {
  name: string;
  email: string;
  avatarUrl: string | null;
  theme: ThemePreference;
  unreadNotifications: number;
};
