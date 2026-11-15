import { describe, expect, it } from 'vitest';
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

    expect(labels.get('a')).toBe('101 · Main building');
    expect(labels.get('b')).toBe('101 · Building B');
    expect(labels.get('c')).toBe('201');
  });

  it('compares numbers the way the database does, ignoring case and spaces', () => {
    const labels = unitLabels([unit('a', 'A-1', 'North'), unit('b', ' a-1', 'South')]);

    expect(labels.get('a')).toBe('A-1 · North');
  });

  it('keeps every field and adds the label', () => {
    expect(withUnitLabels([unit('a', '101', 'Main building')])[0]).toMatchObject({
      id: 'a',
      label: '101',
    });
  });
});
