import type { members as englishMembers } from '../en/members';
import { arabicCount, DAYS, PEOPLE } from './plural';

const days = (count: number) => arabicCount(count, DAYS);

/** «لشخصين», «لـ5 أشخاص»: who has access, after the preposition لـ. */
function forPeople(count: number) {
  if (count === 1) {
    return 'لشخص واحد';
  }
  return count === 2 ? 'لشخصين' : `لـ${arabicCount(count, PEOPLE)}`;
}

export const members: typeof englishMembers = {
  title: 'الأعضاء',
  description: (count, place) =>
    `${forPeople(count)} صلاحية الدخول إلى ${place}. يُربط السكان بوحداتهم من صفحة الوحدات.`,
  invite: 'دعوة عضو',
  viewsLabel: 'عرض الأعضاء',
  membersTab: 'الأعضاء',
  invitationsTab: 'الدعوات المعلقة',
  searchPlaceholder: 'ابحث بالاسم أو البريد',
  searchLabel: 'البحث في الأعضاء',
  filterByRole: 'تصفية حسب الدور',
  all: 'الكل',
  nounMembers: 'عضو',
  nounInvitations: 'دعوة',
  unitLabel: (number, type) => `${number} · ${type}`,
  table: {
    name: 'الاسم',
    role: 'الدور',
    units: 'الوحدات',
    joined: 'تاريخ الانضمام',
    actions: 'الإجراءات',
    you: ' (أنت)',
    roleOf: (name) => `دور ${name}`,
  },
  menu: {
    actionsFor: (name) => `إجراءات ${name}`,
    assignedRequests: 'الطلبات المسندة',
    viewActivity: 'عرض النشاط',
    remove: 'إزالة من مساحة العمل',
    confirmTitle: (name) => `إزالة ${name}؟`,
    confirmBody: (workspace) =>
      `سيفقد صلاحية الدخول إلى ${workspace} فورًا. أما دفعاته وتعليقاته وسجله فتبقى كما هي.`,
    confirmLabel: 'إزالة العضو',
  },
  lastAdminBody: (workspace) =>
    `أنت المدير الوحيد في ${workspace}. اجعل عضوًا آخر مديرًا قبل تغيير دورك.`,
  invitations: {
    emptyTitle: 'لا توجد دعوات معلقة',
    emptyBody: 'يظهر هنا من تدعوهم إلى أن ينضموا.',
    email: 'البريد الإلكتروني',
    role: 'الدور',
    invitedBy: 'أرسلها',
    expires: 'تنتهي في',
    actions: 'الإجراءات',
    expired: 'منتهية',
    inDays: (count) => `بعد ${days(count)}`,
    sendAgain: 'إرسال مرة أخرى',
    delete: 'حذف',
    copied: 'تم النسخ',
    copyLink: 'نسخ الرابط',
    resend: 'إعادة الإرسال',
    revoke: 'إلغاء',
  },
  inviteDialog: {
    title: 'دعوة عضو',
    description: (validFor) => `سيصله بريد فيه رابط صالح لمدة ${days(validFor)}.`,
    email: 'البريد الإلكتروني',
    role: 'الدور',
    submit: 'إرسال الدعوة',
    sent: 'تم إرسال الدعوة',
    roleHelp: {
      ADMIN: 'المدير يدير كل شيء، بما في ذلك الأعضاء وسجل النشاط.',
      TREASURER: 'أمين الصندوق يدير الرسوم والدفعات والمصروفات.',
      STAFF: 'فريق العمل يتابع طلبات الصيانة ويعمل عليها.',
      RESIDENT: 'الساكن يتابع وحداته ورصيده وكشف حسابه.',
    },
  },
};
