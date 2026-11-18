import type { Metadata } from 'next';
import { dictionaryFor, parseLocale, type Locale } from '@/lib/i18n';
import { toSingleLine } from '@/lib/text';

const OPEN_GRAPH_LOCALES: Record<Locale, string> = { ar: 'ar_EG', en: 'en_US' };

// Set on every card: a page that sets its own Open Graph would otherwise lose the root image.
export const SHARE_IMAGE = { url: '/opengraph-image', width: 1200, height: 630 };

type ShareCard = { title: string; description: string; siteName: string; locale: Locale };

/** The card WhatsApp, Facebook, X and others show for a shared link. */
export function shareMetadata({ title, description, siteName, locale }: ShareCard) {
  return {
    openGraph: {
      type: 'website',
      siteName,
      locale: OPEN_GRAPH_LOCALES[locale],
      title,
      description,
      images: [SHARE_IMAGE],
    },
    twitter: { card: 'summary_large_image', title, description, images: [SHARE_IMAGE.url] },
  } satisfies Metadata;
}

type InvitationCard = { inviterName: string; inviterLocale: string | null; workspaceName: string };

/** Written in the inviter's language, since they're the one sharing it. Only their first name. */
export function invitationCard({ inviterName, inviterLocale, workspaceName }: InvitationCard) {
  const locale = parseLocale(inviterLocale);
  return {
    locale,
    text: dictionaryFor(locale),
    workspace: toSingleLine(workspaceName),
    firstName: toSingleLine(inviterName).split(' ')[0],
  };
}

export function invitationShareMetadata(input: InvitationCard) {
  const { locale, text, workspace, firstName } = invitationCard(input);
  const { share, common } = text;
  return shareMetadata({
    title: share.invitationTitle(firstName, workspace),
    description: share.invitationDescription(workspace),
    siteName: common.brand,
    locale,
  });
}
