import { describe, expect, it } from 'vitest';
import { invitationShareMetadata, shareMetadata } from '@/lib/share-metadata';

describe('shareMetadata', () => {
  it('gives the same title and description to Open Graph and X, with a large image card', () => {
    const card = shareMetadata({
      title: 'سكن · إدارة العقارات',
      description: 'الرسوم والمصروفات في مكان واحد.',
      siteName: 'سكن',
      locale: 'ar',
    });

    expect(card.openGraph).toMatchObject({
      type: 'website',
      siteName: 'سكن',
      locale: 'ar_EG',
      title: 'سكن · إدارة العقارات',
    });
    expect(card.twitter).toEqual({
      card: 'summary_large_image',
      title: 'سكن · إدارة العقارات',
      description: 'الرسوم والمصروفات في مكان واحد.',
      images: ['/opengraph-image'],
    });
  });

  it('always carries the image, so a page with its own card does not lose it', () => {
    const card = invitationShareMetadata({
      inviterName: 'Mostafa',
      inviterLocale: 'en',
      workspaceName: 'Nile Tower',
    });

    expect(card.openGraph.images).toEqual([{ url: '/opengraph-image', width: 1200, height: 630 }]);
  });

  it('names the building and only the first name of the inviter, in their language', () => {
    const arabic = invitationShareMetadata({
      inviterName: 'مصطفى جابر',
      inviterLocale: 'ar',
      workspaceName: 'برج النيل',
    });
    const english = invitationShareMetadata({
      inviterName: 'Mostafa Gaber',
      inviterLocale: 'en',
      workspaceName: 'Nile Tower\nBlock A',
    });

    expect(arabic.openGraph.title).toBe('مصطفى دعاك للانضمام إلى برج النيل على سكن');
    expect(arabic.openGraph.siteName).toBe('سكن');
    expect(english.openGraph.title).toBe('Mostafa invited you to Nile Tower Block A on Sakan');
    expect(english.openGraph.locale).toBe('en_US');
  });

  it('falls back to Arabic when the inviter never chose a language', () => {
    const card = invitationShareMetadata({
      inviterName: 'Laila',
      inviterLocale: null,
      workspaceName: 'Nile Tower',
    });

    expect(card.openGraph.locale).toBe('ar_EG');
  });

  it('marks an English card as English', () => {
    const card = shareMetadata({ title: 't', description: 'd', siteName: 'Sakan', locale: 'en' });

    expect(card.openGraph.locale).toBe('en_US');
  });
});
