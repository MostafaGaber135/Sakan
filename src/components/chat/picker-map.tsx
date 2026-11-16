'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import type { LeafletMouseEvent, Map as LeafletMap, Marker } from 'leaflet';
import { MAP_ATTRIBUTION_HTML, MAP_TILE_TEMPLATE, type Coordinates } from '@/lib/chat-location';
import type { MapView } from '@/lib/egypt-governorates';

type Leaflet = typeof import('leaflet');

const MAX_ZOOM = 19;
const PIN_SIZE = 32;
const PIN_SVG = `<svg viewBox="0 0 24 24" width="${PIN_SIZE}" height="${PIN_SIZE}" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7z" fill="currentColor" stroke="white" stroke-width="1.5"/><circle cx="12" cy="9" r="2.5" fill="white"/></svg>`;

type PickerMapProps = {
  view: MapView;
  point: Coordinates | null;
  /** Leave it out to only show the point. */
  onPick?: (point: Coordinates) => void;
  label: string;
};

function pinIcon(leaflet: Leaflet) {
  return leaflet.divIcon({
    html: PIN_SVG,
    className: 'text-danger drop-shadow',
    iconSize: [PIN_SIZE, PIN_SIZE],
    iconAnchor: [PIN_SIZE / 2, PIN_SIZE],
  });
}

function toCoordinates({ lat, lng }: { lat: number; lng: number }): Coordinates {
  return { latitude: lat, longitude: lng };
}

/** Builds the Leaflet map once; Leaflet loads in the browser only. */
function useLeafletMap(container: React.RefObject<HTMLDivElement | null>, initialView: MapView) {
  const [map, setMap] = useState<{ leaflet: Leaflet; map: LeafletMap } | null>(null);
  const firstView = useRef(initialView);

  useEffect(() => {
    let cancelled = false;
    let created: LeafletMap | undefined;
    let resize: ResizeObserver | undefined;
    void import('leaflet').then((leaflet) => {
      const element = container.current;
      if (cancelled || !element) {
        return;
      }
      const { latitude, longitude, zoom } = firstView.current;
      created = leaflet.map(element).setView([latitude, longitude], zoom);
      leaflet
        .tileLayer(MAP_TILE_TEMPLATE, { maxZoom: MAX_ZOOM, attribution: MAP_ATTRIBUTION_HTML })
        .addTo(created);
      created.attributionControl.setPrefix(false);
      // The dialog opens with an animation, so the map measures itself again when it settles.
      resize = new ResizeObserver(() => created?.invalidateSize());
      resize.observe(element);
      setMap({ leaflet, map: created });
    });
    return () => {
      cancelled = true;
      resize?.disconnect();
      created?.remove();
    };
  }, [container]);

  return map;
}

export function PickerMap({ view, point, onPick, label }: PickerMapProps) {
  const container = useRef<HTMLDivElement>(null);
  const loaded = useLeafletMap(container, view);
  const marker = useRef<Marker | null>(null);
  const latestOnPick = useRef(onPick);
  const picking = onPick !== undefined;

  useEffect(() => {
    latestOnPick.current = onPick;
  });

  useEffect(() => {
    if (!loaded || !picking) {
      return;
    }
    const pick = (event: LeafletMouseEvent) => latestOnPick.current?.(toCoordinates(event.latlng));
    loaded.map.on('click', pick);
    return () => {
      loaded.map.off('click', pick);
    };
  }, [loaded, picking]);

  useEffect(() => {
    loaded?.map.flyTo([view.latitude, view.longitude], view.zoom);
  }, [loaded, view]);

  useEffect(() => {
    if (!loaded) {
      return;
    }
    if (!point) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    const at: [number, number] = [point.latitude, point.longitude];
    if (marker.current) {
      marker.current.setLatLng(at);
      return;
    }
    marker.current = loaded.leaflet
      .marker(at, { icon: pinIcon(loaded.leaflet), draggable: picking })
      .on('dragend', (event) => latestOnPick.current?.(toCoordinates(event.target.getLatLng())))
      .addTo(loaded.map);
  }, [loaded, point, picking]);

  return (
    <div
      ref={container}
      role="application"
      aria-label={label}
      dir="ltr"
      className="isolate h-72 w-full overflow-hidden rounded-lg bg-surface-2 sm:h-96"
    />
  );
}
