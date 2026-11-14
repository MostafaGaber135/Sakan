'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import type { Coordinates } from '@/lib/chat-location';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Spinner } from '@/components/ui/spinner';
import { useToast } from '@/components/ui/toast';
import { LocationMap } from './location-map';

const POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 60_000,
};

export type FoundLocation = Coordinates & { accuracyMeters?: number };

type LocationState =
  { status: 'idle' } | { status: 'finding' } | { status: 'ready'; location: FoundLocation };

/** Asks the browser where the device is, for sharing it in a chat. */
export function useCurrentLocation() {
  const text = useDictionary().chat.location;
  const showToast = useToast();
  const [state, setState] = useState<LocationState>({ status: 'idle' });

  function fail(error?: GeolocationPositionError) {
    setState({ status: 'idle' });
    const blocked = error?.code === error?.PERMISSION_DENIED;
    showToast({ tone: 'danger', title: blocked ? text.blocked : text.unavailable });
  }

  function find() {
    if (!('geolocation' in navigator)) {
      fail();
      return;
    }
    setState({ status: 'finding' });
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        setState({
          status: 'ready',
          location: {
            latitude: coords.latitude,
            longitude: coords.longitude,
            accuracyMeters: Number.isFinite(coords.accuracy)
              ? Math.round(coords.accuracy)
              : undefined,
          },
        }),
      fail,
      POSITION_OPTIONS,
    );
  }

  return { state, find, clear: () => setState({ status: 'idle' }) };
}

/** The size of the map shown before a location is sent. */
const DRAFT_MAP = { width: 96, height: 64 };

export function LocationDraftBar({
  state,
  onRemove,
}: {
  state: LocationState;
  onRemove: () => void;
}) {
  const dictionary = useDictionary();
  const text = dictionary.chat.location;
  if (state.status === 'idle') {
    return null;
  }
  if (state.status === 'finding') {
    return (
      <p
        className="flex items-center gap-2 rounded-md bg-surface-2 p-2 text-sm text-text-2"
        role="status"
      >
        <Spinner />
        {text.finding}
      </p>
    );
  }
  const { location } = state;
  return (
    <div className="flex items-center gap-3 rounded-md bg-surface-2 p-2">
      <LocationMap point={location} {...DRAFT_MAP} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{text.yours}</p>
        {location.accuracyMeters !== undefined && (
          <p className="text-xs text-text-3">{text.accuracy(location.accuracyMeters)}</p>
        )}
      </div>
      <button
        type="button"
        onClick={onRemove}
        aria-label={dictionary.chat.media.removeAttachment}
        className="grid size-7 place-items-center rounded-full text-text-3 hover:bg-surface hover:text-text"
      >
        <X size={15} strokeWidth={1.75} aria-hidden />
      </button>
    </div>
  );
}
