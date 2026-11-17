import type { share as englishShare } from '../en/share';

export const share: typeof englishShare = {
  title: 'سكن · إدارة العقارات',
  description: 'الرسوم والمصروفات والصيانة والإعلانات لعقارك في مكان واحد.',
  imageAlt: 'سكن، إدارة العقارات',
  invitationTitle: (inviter, workspace) => `${inviter} دعاك للانضمام إلى ${workspace} على سكن`,
  invitationDescription: (workspace) =>
    `انضم إلى ${workspace} على سكن لتتابع رسومك وطلبات الصيانة والإعلانات.`,
};
