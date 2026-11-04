import { brandIcon } from '@/lib/brand-icon';

const ICON_SIZES = [32, 192, 512] as const;

export function generateImageMetadata() {
  return ICON_SIZES.map((size) => ({
    id: String(size),
    contentType: 'image/png',
    size: { width: size, height: size },
  }));
}

export default async function Icon({ id }: { id: Promise<string | number> }) {
  return brandIcon(Number(await id));
}
