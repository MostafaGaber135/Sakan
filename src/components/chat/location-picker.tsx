'use client';

import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { MAP_ZOOM, type Coordinates } from '@/lib/chat-location';
import {
  EGYPT_VIEW,
  governorateOptions,
  governorateView,
  type MapView,
} from '@/lib/egypt-governorates';
import { useDictionary, useLocale } from '@/components/i18n/locale-provider';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useDevicePosition, type FoundLocation } from './location-draft';
import { PickerMap } from './picker-map';

type LocationPickerProps = {
  open: boolean;
  onClose: () => void;
  onChoose: (location: FoundLocation) => void;
  /** Defaults to sharing a location in a chat. */
  title?: string;
  /** Defaults to "Use this location". */
  chooseLabel?: string;
  busy?: boolean;
};

/** Pick a place: jump to a governorate, use the device's position, or tap the map. */
export function LocationPicker({
  open,
  onClose,
  onChoose,
  title,
  chooseLabel,
  busy = false,
}: LocationPickerProps) {
  const dictionary = useDictionary();
  const text = dictionary.chat.location;
  const locale = useLocale();
  const device = useDevicePosition();
  const [view, setView] = useState<MapView>(EGYPT_VIEW);
  const [governorate, setGovernorate] = useState('');
  const [point, setPoint] = useState<FoundLocation | null>(null);

  function goToGovernorate(id: string) {
    setGovernorate(id);
    const next = governorateView(id);
    if (next) {
      setView(next);
    }
  }

  async function goToDevice() {
    const found = await device.find();
    if (found) {
      setPoint(found);
      setView({ latitude: found.latitude, longitude: found.longitude, zoom: MAP_ZOOM });
    }
  }

  function pick(picked: Coordinates) {
    setPoint(picked);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={title ?? text.pickTitle}
      description={text.pickHint}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {dictionary.common.cancel}
          </Button>
          <Button
            variant="primary"
            disabled={!point}
            loading={busy}
            onClick={() => point && onChoose(point)}
          >
            {chooseLabel ?? text.useThis}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="flex flex-col gap-3 sm:w-56 sm:shrink-0">
          <Field label={text.governorate}>
            <Select value={governorate} onChange={(event) => goToGovernorate(event.target.value)}>
              <option value="">{text.allEgypt}</option>
              {governorateOptions(locale).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Field>
          <Button icon={LocateFixed} loading={device.finding} onClick={goToDevice}>
            {text.myLocation}
          </Button>
          <p className="text-xs text-text-3">{point ? text.pinPlaced : text.tapToPick}</p>
        </div>
        <div className="min-w-0 flex-1">
          <PickerMap view={view} point={point} onPick={pick} label={text.mapLabel} />
        </div>
      </div>
    </Modal>
  );
}
