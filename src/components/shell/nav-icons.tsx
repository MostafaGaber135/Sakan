import {
  Activity,
  Building2,
  DoorClosed,
  Home,
  Megaphone,
  MessageCircle,
  Receipt,
  User,
  Users,
  Vote,
  Wallet,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { NavKey } from '@/lib/navigation';

export const NAV_ICONS: Record<NavKey, LucideIcon> = {
  dashboard: Home,
  members: Users,
  units: Building2,
  myUnit: DoorClosed,
  finance: Wallet,
  expenses: Receipt,
  maintenance: Wrench,
  assigned: Wrench,
  announcements: Megaphone,
  polls: Vote,
  chat: MessageCircle,
  activity: Activity,
  account: User,
};

export const DIRECTIONAL_NAV_KEYS: ReadonlySet<NavKey> = new Set(['announcements']);
