import { describe, expect, it } from 'vitest';
import { opensDialogInPlace, withoutDialog } from '@/lib/dialog-links';

const page = new URL('https://sakan.test/workspaces/w1/units?building=b1');

describe('opensDialogInPlace', () => {
  it('is true for a dialog link on the same page', () => {
    const target = new URL('https://sakan.test/workspaces/w1/units?building=b1&dialog=add-unit');
    expect(opensDialogInPlace(page, target)).toBe(true);
  });

  it('is false for another page, another site, or a link without a dialog', () => {
    const otherPage = new URL('https://sakan.test/workspaces/w1/maintenance?dialog=report');
    const otherSite = new URL('https://evil.test/workspaces/w1/units?dialog=add-unit');
    const plain = new URL('https://sakan.test/workspaces/w1/units?building=b2');

    expect(opensDialogInPlace(page, otherPage)).toBe(false);
    expect(opensDialogInPlace(page, otherSite)).toBe(false);
    expect(opensDialogInPlace(page, plain)).toBe(false);
  });
});

describe('withoutDialog', () => {
  it('drops the dialog and its own parameters and keeps the rest', () => {
    const open = new URL('https://sakan.test/m?status=open&dialog=assign&request=r1#top');
    expect(withoutDialog(open, ['request'])).toBe('/m?status=open#top');
  });
});
