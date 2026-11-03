import type { ThemePreference } from '@/lib/theme';

export type WorkspaceOption = {
  id: string;
  name: string;
  /** "Admin · 12 units" or "Resident · Unit A-301" */
  detail: string;
};

export type ShellUser = {
  name: string;
  email: string;
  avatarUrl: string | null;
  theme: ThemePreference;
};
