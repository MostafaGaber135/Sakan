import { core } from './en/core';
import { labels } from './en/labels';
import { auth } from './en/auth';
import { workspaces } from './en/workspaces';
import { profile } from './en/profile';
import { dashboard } from './en/dashboard';
import { members } from './en/members';
import { units } from './en/units';
import { finance } from './en/finance';

export const en = {
  ...core,
  labels,
  auth,
  workspaces,
  profile,
  dashboard,
  members,
  units,
  finance,
};

export type Dictionary = typeof en;
