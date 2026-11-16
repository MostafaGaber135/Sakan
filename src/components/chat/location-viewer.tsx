'use client';

import { useMemo } from 'react';
import { ExternalLink } from 'lucide-react';
import { MAP_ZOOM, type Coordinates } from '@/lib/chat-location';
import { useDictionary } from '@/components/i18n/locale-provider';
import { Button, buttonClasses } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { PickerMap } from './picker-map';

type LocationViewerProps = {
  open: boolean;
  onClose: () => void;
  point: Coordinates;
  mapUrl: string;
};

/** Shows a shared location inside the app; Google Maps stays one tap away. */
export function LocationViewer({ open, onClose, point, mapUrl }: LocationViewerProps) {
  const dictionary = useDictionary();
  const text = dictionary.chat.location;
  const { latitude, longitude } = point;
  // A new view object would make the map fly again on every render.
  const view = useMemo(() => ({ latitude, longitude, zoom: MAP_ZOOM }), [latitude, longitude]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={text.label}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {dictionary.ui.close}
          </Button>
          <a
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ variant: 'primary' })}
          >
            <ExternalLink size={15} strokeWidth={1.75} aria-hidden />
            {text.openInMaps}
          </a>
        </>
      }
    >
      <PickerMap view={view} point={view} label={text.label} />
    </Modal>
  );
}
