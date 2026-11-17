import { describe, expect, it } from 'vitest';
import { formatAddress } from '@/lib/reverse-geocode';

describe('formatAddress', () => {
  it('writes street, district and city', () => {
    expect(
      formatAddress({
        address: {
          road: 'شارع التحرير',
          house_number: '12',
          suburb: 'الدقي',
          city: 'الجيزة',
          state: 'محافظة الجيزة',
        },
      }),
    ).toBe('شارع التحرير 12, الدقي, الجيزة');
  });

  it('uses the town or the governorate when there is no city, without repeating a part', () => {
    expect(formatAddress({ address: { suburb: 'Asyut', state: 'Asyut' } })).toBe('Asyut');
    expect(formatAddress({ address: { road: 'Main St', village: 'Abnub' } })).toBe(
      'Main St, Abnub',
    );
  });

  it('falls back to the full name, or nothing', () => {
    expect(formatAddress({ display_name: 'Somewhere, Egypt' })).toBe('Somewhere, Egypt');
    expect(formatAddress({})).toBeNull();
  });
});
