'use client';

import { useState } from 'react';
import { MapPin, X } from 'lucide-react';
import type { Coordinates } from '@/lib/chat-location';
import { addressAt } from '@/lib/reverse-geocode';
import { useDictionary, useLocale } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { LocationPicker } from '@/components/chat/location-picker';

type AddressFieldProps = {
  defaultValue?: string;
  defaultPoint?: Coordinates | null;
  error?: string;
};

export function AddressField({ defaultValue = '', defaultPoint = null, error }: AddressFieldProps) {
  const text = useDictionary().workspaces.createDialog;
  const locale = useLocale();
  const showToast = useToast();
  const [address, setAddress] = useState(defaultValue);
  const [point, setPoint] = useState<Coordinates | null>(defaultPoint);
  // The map loads the first time, then stays mounted.
  const [mapOpened, setMapOpened] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [looking, setLooking] = useState(false);

  function openMap() {
    setMapOpened(true);
    setMapOpen(true);
  }

  async function fillFromPoint(picked: Coordinates) {
    setLooking(true);
    const found = await addressAt(picked, locale);
    setLooking(false);
    setMapOpen(false);
    // The pin is kept even when no street name is known for it.
    setPoint(picked);
    if (found) {
      setAddress(found);
    } else {
      showToast({ tone: 'danger', title: text.addressNotFound });
    }
  }

  return (
    <>
      <Field label={text.address} optional error={error}>
        <Input
          name="address"
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder={text.addressPlaceholder}
        />
      </Field>
      <input type="hidden" name="latitude" value={point?.latitude ?? ''} />
      <input type="hidden" name="longitude" value={point?.longitude ?? ''} />
      <div className="-mt-2 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="ghost" icon={MapPin} onClick={openMap}>
          {point ? text.moveOnMap : text.pickOnMap}
        </Button>
        {point && (
          <>
            <span className="text-xs text-text-3">{text.pinned}</span>
            <Button
              size="sm"
              variant="ghost"
              iconOnly
              icon={X}
              aria-label={text.removePin}
              title={text.removePin}
              onClick={() => setPoint(null)}
            />
          </>
        )}
      </div>
      {mapOpened && (
        <LocationPicker
          open={mapOpen}
          onClose={() => setMapOpen(false)}
          onChoose={fillFromPoint}
          title={text.mapTitle}
          chooseLabel={text.useAddress}
          busy={looking}
        />
      )}
    </>
  );
}
