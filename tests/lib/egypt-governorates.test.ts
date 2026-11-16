import { describe, expect, it } from 'vitest';
import { isValidCoordinates } from '@/lib/chat-location';
import { EGYPT_GOVERNORATES, governorateOptions, governorateView } from '@/lib/egypt-governorates';

describe('Egypt governorates', () => {
  it('lists all 27 governorates with real coordinates inside Egypt', () => {
    expect(EGYPT_GOVERNORATES).toHaveLength(27);
    for (const governorate of EGYPT_GOVERNORATES) {
      expect(isValidCoordinates(governorate)).toBe(true);
      expect(governorate.latitude).toBeGreaterThan(22);
      expect(governorate.latitude).toBeLessThan(32);
      expect(governorate.longitude).toBeGreaterThan(24.5);
      expect(governorate.longitude).toBeLessThan(37);
    }
  });

  it('zooms to the chosen governorate', () => {
    expect(governorateView('cairo')).toEqual({ latitude: 30.0444, longitude: 31.2357, zoom: 11 });
    expect(governorateView('nowhere')).toBeUndefined();
  });

  it('names them in the reader language, sorted', () => {
    const arabic = governorateOptions('ar');
    expect(arabic.find((option) => option.id === 'cairo')?.label).toBe('القاهرة');
    expect(governorateOptions('en')[0]).toEqual({ id: 'alexandria', label: 'Alexandria' });
  });
});
