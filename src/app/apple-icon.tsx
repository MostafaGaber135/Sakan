import { brandIcon } from '@/lib/brand-icon';

const APPLE_ICON_SIZE = 180;

export const size = { width: APPLE_ICON_SIZE, height: APPLE_ICON_SIZE };
export const contentType = 'image/png';

export default function AppleIcon() {
  return brandIcon(APPLE_ICON_SIZE, { maskable: true });
}
