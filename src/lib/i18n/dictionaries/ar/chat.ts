import type { chat as englishChat } from '../en/chat';
import { arabicCount } from './plural';

const MEMBERS = { one: 'عضو واحد', two: 'عضوان', few: 'أعضاء', many: 'عضوًا' };
const MESSAGES = {
  one: 'رسالة واحدة غير مقروءة',
  two: 'رسالتان غير مقروءتين',
  few: 'رسائل غير مقروءة',
  many: 'رسالة غير مقروءة',
};

export const chat: typeof englishChat = {
  title: 'المحادثات',
  description: 'تواصل مع جيرانك وفريق العقار.',
  listLabel: 'المحادثات',
  building: 'محادثة العقار',
  buildingHint: 'كل سكان العقار',
  untitledGroup: 'مجموعة',
  formerMember: 'عضو سابق',
  memberCount: (count) => arabicCount(count, MEMBERS),
  you: 'أنت',
  lastFromYou: (text) => `أنت: ${text}`,
  noMessagesYet: 'لا توجد رسائل بعد',
  emptyThread: 'لا توجد رسائل بعد. ابدأ بالتحية.',
  pickChat: 'اختر محادثة من القائمة، أو ابدأ محادثة جديدة.',
  unread: (count) => arabicCount(count, MESSAGES),
  backToChats: 'كل المحادثات',
  composer: {
    label: 'الرسالة',
    placeholder: 'اكتب رسالة…',
    send: 'إرسال',
    sending: 'جارٍ الإرسال…',
    hint: 'Enter للإرسال، و Shift + Enter لسطر جديد',
  },
  newMessage: {
    open: 'رسالة جديدة',
    title: 'رسالة جديدة',
    description: 'اختر عضوًا لمراسلته على الخاص.',
    nobody: 'لا يوجد أعضاء آخرون لمراسلتهم بعد.',
  },
  newGroup: {
    open: 'مجموعة جديدة',
    title: 'مجموعة جديدة',
    description: 'سمِّ المجموعة واختر أعضاءها.',
    nameLabel: 'اسم المجموعة',
    namePlaceholder: 'مثال: إصلاحات السطح',
    membersLabel: 'الأعضاء',
    create: 'إنشاء المجموعة',
  },
  leave: {
    action: 'مغادرة المجموعة',
    title: 'مغادرة هذه المجموعة؟',
    body: 'لن ترى رسائلها بعد الآن. يمكن لأي عضو فيها إنشاء مجموعة جديدة معك.',
    confirm: 'مغادرة',
  },
};
