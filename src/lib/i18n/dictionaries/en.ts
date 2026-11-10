import { core } from './en/core';
import { labels } from './en/labels';
import { auth } from './en/auth';
import { workspaces } from './en/workspaces';
import { profile } from './en/profile';
import { dashboard } from './en/dashboard';

export const en = {
  ...core,
  labels,
  auth,
  workspaces,
  profile,
  dashboard,
};

export type Dictionary = typeof en;
