import { describe, expect, it } from 'vitest';
import { isolate } from '@/lib/bidi';
import { unitLabels, withUnitLabels } from '@/lib/unit-label';

const unit = (id: string, number: string, building: string) => ({
  id,
  number,
  building: { name: building },
});

describe('unitLabels', () => {
  it('adds the building only to numbers that repeat across buildings', () => {
    const labels = unitLabels([
      unit('a', '101', 'Main building'),
      unit('b', '101', 'Building B'),
      unit('c', '201', 'Main building'),
    ]);

    expect(labels.get('a')).toBe(`101 · ${isolate('Main building')}`);
    expect(labels.get('b')).toBe(`101 · ${isolate('Building B')}`);
    expect(labels.get('c')).toBe('201');
  });

  it('compares numbers the way the database does, ignoring case and spaces', () => {
    const labels = unitLabels([unit('a', 'A-1', 'North'), unit('b', ' a-1', 'South')]);

    expect(labels.get('a')).toBe(`A-1 · ${isolate('North')}`);
  });

  it('isolates the building name, so an English name keeps its order in Arabic text', () => {
    const labels = unitLabels([unit('a', '101', 'Tower A'), unit('b', '101', 'برج النيل')]);

    expect(labels.get('a')).toBe('101 · \u2068Tower A\u2069');
    expect(labels.get('b')).toBe('101 · \u2068برج النيل\u2069');
  });

  it('keeps every field and adds the label', () => {
    expect(withUnitLabels([unit('a', '101', 'Main building')])[0]).toMatchObject({
      id: 'a',
      label: '101',
    });
  });
});
