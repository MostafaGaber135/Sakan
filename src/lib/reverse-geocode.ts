import type { Coordinates } from '@/lib/chat-location';
import type { Locale } from '@/lib/i18n';

/** OpenStreetMap's free geocoder; light use from the browser is within its policy. */
export const GEOCODER_ORIGIN = 'https://nominatim.openstreetmap.org';
const STREET_ZOOM = 18;

type NominatimAddress = Partial<
  Record<
    | 'house_number'
    | 'road'
    | 'neighbourhood'
    | 'suburb'
    | 'city_district'
    | 'city'
    | 'town'
    | 'village'
    | 'state',
    string
  >
>;

export type NominatimPlace = { display_name?: string; address?: NominatimAddress };

/** "Street, district, city", the shape the address field asks for. */
export function formatAddress(place: NominatimPlace): string | null {
  const address = place.address ?? {};
  const street = [address.road, address.house_number].filter(Boolean).join(' ');
  const district = address.neighbourhood ?? address.suburb ?? address.city_district;
  const city = address.city ?? address.town ?? address.village ?? address.state;
  const parts = [street, district, city].filter((part): part is string => Boolean(part));
  const unique = parts.filter((part, index) => parts.indexOf(part) === index);
  return unique.length > 0 ? unique.join(', ') : (place.display_name ?? null);
}

export async function addressAt(point: Coordinates, locale: Locale): Promise<string | null> {
  const params = new URLSearchParams({
    format: 'jsonv2',
    lat: String(point.latitude),
    lon: String(point.longitude),
    zoom: String(STREET_ZOOM),
    'accept-language': locale,
  });
  try {
    const response = await fetch(`${GEOCODER_ORIGIN}/reverse?${params}`);
    return response.ok ? formatAddress((await response.json()) as NominatimPlace) : null;
  } catch {
    return null;
  }
}
