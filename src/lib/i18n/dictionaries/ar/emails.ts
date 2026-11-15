import type { emails as englishEmails } from '../en/emails';
import { arabicCount, DAYS, MINUTES } from './plural';

export const emails: typeof englishEmails = {
  chrome: {
    brand: 'سكن',
    footer:
      'وصلتك هذه الرسالة بسبب حسابك على سكن، التطبيق الذي يستخدمه عقارك للرسوم والمصروفات والإعلانات.',
    copyLink: 'إذا لم يعمل الزر، انسخ هذا الرابط وافتحه في المتصفح:',
  },
  greet: (name) => `مرحبًا ${name}،`,
  aMember: 'عضوًا',
  invitation: {
    subject: (workspace) => `دعوة للانضمام إلى ${workspace} على سكن`,
    heading: (workspace) => `انضم إلى ${workspace} على سكن`,
    body: (inviter, workspace, role) =>
      `دعاك ${inviter} للانضمام إلى ${workspace} على سكن بصفتك ${role}.`,
    action: 'قبول الدعوة',
    footnote: (days) =>
      `ينتهي هذا الرابط بعد ${arabicCount(days, DAYS)}. إذا لم تكن تتوقع هذه الرسالة، يمكنك تجاهلها.`,
  },
  passwordReset: {
    subject: 'كود إعادة تعيين كلمة مرور سكن',
    heading: 'إعادة تعيين كلمة المرور',
    body: 'طلب أحدهم إعادة تعيين كلمة مرور حسابك على سكن. إذا كنت أنت، أدخل هذا الكود في صفحة إعادة التعيين:',
    footnote: (minutes) =>
      `ينتهي الكود بعد ${arabicCount(minutes, MINUTES)}. إذا لم تطلب ذلك، تجاهل هذه الرسالة وستبقى كلمة مرورك كما هي.`,
  },
  verification: {
    subject: 'كود تأكيد بريدك على سكن',
    heading: 'تأكيد بريدك الإلكتروني',
    body: 'مرحبًا بك في سكن. أدخل هذا الكود لتأكيد بريدك وإكمال إعداد حسابك:',
    footnote: (minutes) =>
      `ينتهي الكود بعد ${arabicCount(minutes, MINUTES)}. إذا لم تسجّل في سكن، تجاهل هذه الرسالة.`,
  },
  paymentReminder: {
    subject: (workspace, amount, unit) => `${workspace}: مستحق ${amount} على ${unit}`,
    body: (unit, workspace, amount) => `على ${unit} في ${workspace} مبلغ مستحق قدره ${amount}.`,
    action: 'عرض كشف الحساب',
    unitLabel: (building, number) => `${building} · وحدة ${number}`,
  },
  changeEmail: {
    subject: 'كود تغيير بريدك على سكن',
    heading: 'تأكيد بريدك الجديد',
    body: 'طلب أحدهم جعل هذا العنوان بريدًا لحساب على سكن. إذا كنت أنت، أدخل هذا الكود في صفحة حسابك:',
    footnote: (minutes) =>
      `ينتهي الكود بعد ${arabicCount(minutes, MINUTES)}. إذا لم تطلب ذلك، تجاهل هذه الرسالة.`,
  },
  announcement: {
    subject: (workspace, title) => `${workspace}: ${title}`,
    intro: (author, workspace) => `نشر ${author} إعلانًا في ${workspace}:`,
    action: 'عرض كل الإعلانات',
  },
  passwordChanged: {
    subject: 'تم تغيير كلمة مرور سكن',
    heading: 'تم تغيير كلمة المرور',
    body: 'تم تغيير كلمة مرور حسابك على سكن للتو، وتم تسجيل خروجك من أجهزتك الأخرى.',
    footnote:
      'إذا لم تفعل ذلك، أعد تعيين كلمة المرور فورًا من صفحة تسجيل الدخول وتواصل مع مسؤول العقار.',
  },
};
