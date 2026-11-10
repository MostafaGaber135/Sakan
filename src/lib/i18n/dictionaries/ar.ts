import type { Dictionary } from './en';
import { core } from './ar/core';
import { labels } from './ar/labels';
import { auth } from './ar/auth';
import { workspaces } from './ar/workspaces';
import { profile } from './ar/profile';
import { dashboard } from './ar/dashboard';

export const ar: Dictionary = {
  ...core,
  labels,
  auth,
  workspaces,
  profile,
  dashboard,
};
