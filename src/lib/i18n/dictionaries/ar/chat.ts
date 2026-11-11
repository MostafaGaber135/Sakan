import type { chat as englishChat } from '../en/chat';
import { arabicCount } from './plural';

/** Arabic verbs change with the speaker, so the event sentences check for it. */
const YOU = 'أنت';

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
    body: 'لن تصلك رسائلها بعد الآن. يمكن لمشرف المجموعة إضافتك مرة أخرى.',
    confirm: 'مغادرة',
  },
  message: {
    options: 'خيارات الرسالة',
    reply: 'رد',
    react: 'تفاعل',
    forward: 'إعادة توجيه',
    star: 'تمييز بنجمة',
    unstar: 'إلغاء النجمة',
    edit: 'تعديل',
    delete: 'حذف',
    edited: 'معدّلة',
    forwarded: 'معاد توجيهها',
    starred: 'مميزة بنجمة',
    deleted: 'تم حذف هذه الرسالة',
    youDeleted: 'لقد حذفت هذه الرسالة',
    reaction: (emoji, names) => `${emoji} من ${names}`,
    jumpToQuote: 'الانتقال إلى الرسالة الأصلية',
  },
  composerModes: {
    replyingTo: (name) => `رد على ${name}`,
    editing: 'تعديل الرسالة',
    cancel: 'إلغاء',
    save: 'حفظ',
  },
  deleteDialog: {
    title: 'حذف هذه الرسالة؟',
    forMe: 'حذف لدي',
    forEveryone: 'حذف لدى الجميع',
    cancel: 'إلغاء',
  },
  forwardDialog: {
    title: 'إعادة توجيه الرسالة',
    description: (max) => `اختر حتى ${max} محادثات.`,
    send: 'إعادة توجيه',
  },
  olderMessages: 'تحميل الرسائل الأقدم',
  starredPage: {
    open: 'الرسائل المميزة بنجمة',
    title: 'الرسائل المميزة بنجمة',
    empty: 'لا توجد رسائل مميزة بعد. ميّز رسالة بنجمة من قائمتها لتجدها هنا.',
  },
  group: {
    info: 'معلومات المجموعة',
    openInfo: (title) => `فتح معلومات ${title}`,
    admin: 'مشرف المجموعة',
    you: 'أنت',
    nameLabel: 'اسم المجموعة',
    descriptionLabel: 'الوصف',
    descriptionPlaceholder: 'أضف وصفًا للمجموعة',
    save: 'حفظ',
    changePhoto: 'تغيير الصورة',
    removePhoto: 'حذف الصورة',
    addMembers: 'إضافة أعضاء',
    add: 'إضافة',
    nobodyToAdd: 'كل سكان العقار موجودون في هذه المجموعة بالفعل.',
    memberOptions: (name) => `خيارات ${name}`,
    makeAdmin: 'تعيين كمشرف',
    dismissAdmin: 'إلغاء الإشراف',
    remove: 'إزالة من المجموعة',
    saved: 'تم الحفظ.',
  },
  events: {
    you: YOU,
    youObject: YOU,
    someone: 'شخص ما',
    list: (names) =>
      names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join('، ')} و${names.at(-1)}`,
    created: (actor, title) =>
      actor === YOU ? `أنشأت المجموعة "${title}"` : `أنشأ ${actor} المجموعة "${title}"`,
    added: (actor, people) => (actor === YOU ? `أضفت ${people}` : `أضاف ${actor} ${people}`),
    removed: (actor, people) => (actor === YOU ? `أزلت ${people}` : `أزال ${actor} ${people}`),
    left: (actor) => (actor === YOU ? 'غادرت المجموعة' : `غادر ${actor} المجموعة`),
    renamed: (actor, title) =>
      actor === YOU
        ? `غيّرت اسم المجموعة إلى "${title}"`
        : `غيّر ${actor} اسم المجموعة إلى "${title}"`,
    description: (actor) => (actor === YOU ? 'غيّرت وصف المجموعة' : `غيّر ${actor} وصف المجموعة`),
    photo: (actor) => (actor === YOU ? 'غيّرت صورة المجموعة' : `غيّر ${actor} صورة المجموعة`),
    photoRemoved: (actor) => (actor === YOU ? 'حذفت صورة المجموعة' : `حذف ${actor} صورة المجموعة`),
  },
};
