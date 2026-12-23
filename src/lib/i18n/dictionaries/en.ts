import { core } from './en/core';
import { labels } from './en/labels';
import { auth } from './en/auth';
import { workspaces } from './en/workspaces';
import { profile } from './en/profile';
import { dashboard } from './en/dashboard';
import { members } from './en/members';
import { units } from './en/units';
import { finance } from './en/finance';
import { expenses } from './en/expenses';
import { statement } from './en/statement';
import { maintenance } from './en/maintenance';
import { community } from './en/community';
import { activity } from './en/activity';
import { search } from './en/search';
import { emails } from './en/emails';
import { chat } from './en/chat';
import { assistant } from './en/assistant';
import { share } from './en/share';
import { privacy } from './en/privacy';
import { demo } from './en/demo';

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

export type Dictionary = typeof en;
