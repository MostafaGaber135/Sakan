import { dictionaryFor } from '@/lib/i18n';
import { generalShareCardImage, SHARE_CARD_SIZE } from '@/lib/share-card';

export const size = SHARE_CARD_SIZE;
export const contentType = 'image/png';
export const alt = dictionaryFor('ar').share.imageAlt;

export default function OpenGraphImage() {
  return generalShareCardImage();
}
