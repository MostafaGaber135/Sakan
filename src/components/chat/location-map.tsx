import { MapPin } from 'lucide-react';
import { MAP_ATTRIBUTION, mapTiles, type Coordinates } from '@/lib/chat-location';

type LocationMapProps = { point: Coordinates; width: number; height: number };

/** A still map built from a few tiles, with a pin on the shared point. */
export function LocationMap({ point, width, height }: LocationMapProps) {
  const tiles = mapTiles(point, width, height);
  return (
    <span
      className="relative block overflow-hidden rounded-xl bg-surface-2"
      style={{ width, height, maxWidth: '100%' }}
    >
      {tiles.map((tile) => (
        // Map tiles from OpenStreetMap, laid out by hand; next/image would not add anything.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={tile.key}
          src={tile.url}
          alt=""
          width={256}
          height={256}
          loading="lazy"
          draggable={false}
          className="absolute max-w-none select-none"
          style={{ left: tile.left, top: tile.top }}
        />
      ))}
      <MapPin
        aria-hidden
        size={30}
        strokeWidth={2}
        className="absolute fill-danger text-white drop-shadow"
        style={{ left: width / 2 - 15, top: height / 2 - 30 }}
      />
      <span
        dir="ltr"
        className="absolute end-1 bottom-1 rounded bg-white/80 px-1 text-[10px] text-black"
      >
        {MAP_ATTRIBUTION}
      </span>
    </span>
  );
}
