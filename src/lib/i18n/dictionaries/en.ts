import { core } from './en/core';
import { labels } from './en/labels';

export const en = {
  ...core,
  labels,
};

export type Dictionary = typeof en;
