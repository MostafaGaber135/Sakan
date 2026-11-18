import type { share as englishShare } from '../en/share';

export const share: typeof englishShare = {
  title: 'سكن · إدارة العقارات',
  description: 'الرسوم والمصروفات والصيانة والإعلانات لعقارك في مكان واحد.',
  imageAlt: 'سكن، إدارة العقارات',
  imageTitle: 'أدِر عقارك من مكان واحد',
  invitedYou: (inviter) => `${inviter} دعاك للانضمام إلى`,
  onSakan: 'على سكن',
  invitationTitle: (inviter, workspace) => `${inviter} دعاك للانضمام إلى ${workspace} على سكن`,
  invitationDescription: (workspace) =>
    `انضم إلى ${workspace} على سكن لتتابع رسومك وطلبات الصيانة والإعلانات.`,
};
