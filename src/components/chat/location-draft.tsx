'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import type { Coordinates } from '@/lib/chat-location';
import { useDictionary } from '@/components/i18n/locale-provider';
import { useToast } from '@/components/ui/toast';
import { LocationMap } from './location-map';

const POSITION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 60_000,
};

export type FoundLocation = Coordinates & { accuracyMeters?: number };

type LocationState = { status: 'idle' } | { status: 'ready'; location: FoundLocation };

function readPosition(): Promise<FoundLocation> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(undefined);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracyMeters: Number.isFinite(coords.accuracy)
            ? Math.round(coords.accuracy)
            : undefined,
        }),
      reject,
      POSITION_OPTIONS,
    );
  });
}

/** Asks the browser where the device is; tells the person when it cannot. */
export function useDevicePosition() {
  const text = useDictionary().chat.location;
  const showToast = useToast();
  const [finding, setFinding] = useState(false);

  async function find(): Promise<FoundLocation | null> {
    setFinding(true);
    try {
      return await readPosition();
    } catch (error) {
      const failure = error as GeolocationPositionError | undefined;
      const blocked = failure?.code === failure?.PERMISSION_DENIED;
      showToast({ tone: 'danger', title: blocked ? text.blocked : text.unavailable });
      return null;
    } finally {
      setFinding(false);
    }
  }

  return { finding, find };
}

/** The location waiting to be sent in a chat. */
export function useChosenLocation() {
  const [state, setState] = useState<LocationState>({ status: 'idle' });
  return {
    state,
    choose: (location: FoundLocation) => setState({ status: 'ready', location }),
    clear: () => setState({ status: 'idle' }),
  };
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
  const { location } = state;
  return (
    <div className="flex items-center gap-3 rounded-md bg-surface-2 p-2">
      <LocationMap point={location} {...DRAFT_MAP} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">
          {location.accuracyMeters === undefined ? text.picked : text.yours}
        </p>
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
