import type { Dictionary } from './en';
import { core } from './ar/core';
import { labels } from './ar/labels';
import { auth } from './ar/auth';
import { workspaces } from './ar/workspaces';
import { profile } from './ar/profile';
import { dashboard } from './ar/dashboard';
import { members } from './ar/members';
import { units } from './ar/units';
import { finance } from './ar/finance';
import { expenses } from './ar/expenses';
import { statement } from './ar/statement';
import { maintenance } from './ar/maintenance';
import { community } from './ar/community';
import { activity } from './ar/activity';
import { search } from './ar/search';
import { emails } from './ar/emails';
import { chat } from './ar/chat';
import { assistant } from './ar/assistant';
import { share } from './ar/share';
import { privacy } from './ar/privacy';
import { demo } from './ar/demo';

export const ar: Dictionary = {
  ...core,
  labels,
  auth,
  workspaces,
  profile,
  dashboard,
  members,
  units,
  finance,
  expenses,
  statement,
  maintenance,
  community,
  activity,
  search,
  emails,
  chat,
  assistant,
  share,
  privacy,
  demo,
};
