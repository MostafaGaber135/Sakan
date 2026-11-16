/** Location messages: coordinates, a small map built from map tiles, and a link to the full map. */

export const MAP_ZOOM = 16;
const TILE_SIZE = 256;
const TILE_URL = 'https://tile.openstreetmap.org';
export const MAP_ATTRIBUTION = '© OpenStreetMap';
export const MAP_TILE_ORIGIN = TILE_URL;
/** The same tiles for the interactive map, in Leaflet's URL template. */
export const MAP_TILE_TEMPLATE = `${TILE_URL}/{z}/{x}/{y}.png`;
export const MAP_ATTRIBUTION_HTML =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

export type Coordinates = { latitude: number; longitude: number };

export function isValidCoordinates({ latitude, longitude }: Coordinates) {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  );
}

export function googleMapsUrl({ latitude, longitude }: Coordinates) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

/** The position of a point on the world map at a zoom level, in pixels (Web Mercator). */
function worldPixel({ latitude, longitude }: Coordinates, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const radians = (latitude * Math.PI) / 180;
  const x = ((longitude + 180) / 360) * scale;
  const y = ((1 - Math.log(Math.tan(radians) + 1 / Math.cos(radians)) / Math.PI) / 2) * scale;
  return { x, y };
}

export type MapTile = { key: string; url: string; left: number; top: number };

/** The tiles that fill a `width` × `height` box with the point in its centre. */
export function mapTiles(point: Coordinates, width: number, height: number, zoom = MAP_ZOOM) {
  const center = worldPixel(point, zoom);
  const originX = center.x - width / 2;
  const originY = center.y - height / 2;
  const tileCount = 2 ** zoom;
  const tiles: MapTile[] = [];
  for (
    let tileY = Math.floor(originY / TILE_SIZE);
    tileY * TILE_SIZE < originY + height;
    tileY += 1
  ) {
    for (
      let tileX = Math.floor(originX / TILE_SIZE);
      tileX * TILE_SIZE < originX + width;
      tileX += 1
    ) {
      if (tileY < 0 || tileY >= tileCount) {
        continue;
      }
      const wrappedX = ((tileX % tileCount) + tileCount) % tileCount;
      tiles.push({
        key: `${tileX}:${tileY}`,
        url: `${TILE_URL}/${zoom}/${wrappedX}/${tileY}.png`,
        left: Math.round(tileX * TILE_SIZE - originX),
        top: Math.round(tileY * TILE_SIZE - originY),
      });
    }
  }
  return tiles;
}
