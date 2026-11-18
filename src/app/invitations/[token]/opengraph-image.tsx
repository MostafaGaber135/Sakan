import { isInvitationUsable } from '@/lib/invitations';
import { dictionaryFor } from '@/lib/i18n';
import { generalShareCardImage, SHARE_CARD_SIZE, shareCardImage } from '@/lib/share-card';
import { invitationCard } from '@/lib/share-metadata';
import { getInvitationByToken } from '@/server/services/invitation';

export const size = SHARE_CARD_SIZE;
export const contentType = 'image/png';
export const alt = dictionaryFor('ar').share.imageAlt;

export default async function InvitationImage({ params }: { params: Promise<{ token: string }> }) {
  const invitation = await getInvitationByToken((await params).token);
  if (!invitation || !isInvitationUsable(invitation)) {
    return generalShareCardImage();
  }
  const { locale, text, workspace, firstName } = invitationCard({
    inviterName: invitation.invitedBy.name,
    inviterLocale: invitation.invitedBy.locale,
    workspaceName: invitation.workspace.name,
  });
  return shareCardImage({
    brand: text.common.brand,
    eyebrow: text.share.invitedYou(firstName),
    title: workspace,
    subtitle: text.share.onSakan,
    locale,
  });
}
