'use client';

import { useState } from 'react';
import { MapPin } from 'lucide-react';
import type { Coordinates } from '@/lib/chat-location';
import { addressAt } from '@/lib/reverse-geocode';
import { useDictionary, useLocale } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { LocationPicker } from '@/components/chat/location-picker';

type AddressFieldProps = { defaultValue?: string; error?: string };

/** The address is typed, or filled in from a spot picked on the map and then edited. */
export function AddressField({ defaultValue = '', error }: AddressFieldProps) {
  const text = useDictionary().workspaces.createDialog;
  const locale = useLocale();
  const showToast = useToast();
  const [address, setAddress] = useState(defaultValue);
  // The map loads the first time it opens, then stays for the next time.
  const [mapOpened, setMapOpened] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [looking, setLooking] = useState(false);

  function openMap() {
    setMapOpened(true);
    setMapOpen(true);
  }

  async function fillFromPoint(point: Coordinates) {
    setLooking(true);
    const found = await addressAt(point, locale);
    setLooking(false);
    setMapOpen(false);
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
      <Button
        size="sm"
        variant="ghost"
        icon={MapPin}
        onClick={openMap}
        className="-mt-2 self-start"
      >
        {text.pickOnMap}
      </Button>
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
