import type { profile as englishProfile } from '../en/profile';

const devicesWord = (count: number) =>
  count === 1 ? 'جهازك الآخر' : count === 2 ? 'جهازيك الآخرين' : `أجهزتك الأخرى (${count})`;

export const profile: typeof englishProfile = {
  title: 'الحساب والأمان',
  description: 'هذه البيانات مشتركة في كل مساحات العمل التي تنتمي إليها.',
  backTo: (workspace) => `العودة إلى ${workspace}`,
  sectionsLabel: 'الأقسام',
  sections: {
    profile: 'الملف الشخصي',
    email: 'البريد الإلكتروني',
    password: 'كلمة المرور',
    devices: 'الأجهزة',
    deleteAccount: 'حذف الحساب',
  },
  card: {
    title: 'الملف الشخصي',
    fullName: 'الاسم الكامل',
    fullNameHelper: 'يظهر على الدفعات والتعليقات وسجل النشاط.',
    nameSaved: 'تم حفظ الاسم',
    changePhoto: 'تغيير الصورة',
    removePhoto: 'إزالة',
    photoHint: (megabytes) =>
      `JPG أو PNG أو WebP، ويُفضَّل أن تكون مربعة، بحد أقصى ${megabytes} ميجابايت.`,
    withoutPhoto: 'بدون صورة، يرى الآخرون',
    photoUpdated: 'تم تحديث الصورة',
    photoRemoved: 'تمت إزالة الصورة',
    photoNotChanged: 'لم تتغير الصورة',
    photoTooBig: (megabytes) => `يجب ألا يزيد حجم الصورة عن ${megabytes} ميجابايت.`,
  },
  email: {
    title: 'البريد الإلكتروني',
    confirmed: 'مؤكَّد',
    unconfirmed: 'غير مؤكَّد',
    signInWith: 'تسجّل الدخول بهذا البريد',
    checkInbox: (email) => `أرسلنا كودًا إلى ${email}`,
    untilConfirmed: (email) => `إلى أن تُدخل الكود، استمر في تسجيل الدخول بـ ${email}.`,
    newEmail: 'البريد الجديد',
    newEmailHelper: 'سنرسل كودًا إلى العنوان الجديد.',
    submit: 'تغيير البريد',
    code: 'الكود من الرسالة',
    confirm: 'تأكيد التغيير',
    useAnother: 'استخدم بريدًا آخر',
  },
  password: {
    title: 'كلمة المرور',
    lastChanged: (date) => `آخر تغيير ${date}`,
    current: 'كلمة المرور الحالية',
    new: 'كلمة المرور الجديدة',
    repeat: 'أعد كتابة كلمة المرور الجديدة',
    othersSignedOut: (count) => `تغيير كلمة المرور سيسجّل خروجك من ${devicesWord(count)}.`,
    thisDeviceStays: 'سيبقى هذا الجهاز مسجّل الدخول.',
    submit: 'تغيير كلمة المرور',
    changed: 'تم تغيير كلمة المرور',
  },
  devices: {
    title: 'الأجهزة المسجّل الدخول عليها',
    signOutOthers: 'تسجيل الخروج من كل الأجهزة الأخرى',
    signOut: 'تسجيل الخروج',
    thisDevice: 'هذا الجهاز',
    activeNow: 'نشط الآن',
    lastActive: (when) => `آخر نشاط ${when}`,
    signedOutThere: 'تم تسجيل الخروج من ذلك الجهاز',
    signedOutOthers: 'تم تسجيل الخروج من كل الأجهزة الأخرى',
    unknown: 'جهاز غير معروف',
    browserOn: (browser, system) => `${browser} على ${system}`,
  },
  deleteAccount: {
    title: 'حذف الحساب',
    body: 'سيتم حذف اسمك وبريدك وصورتك وجلساتك وعضوياتك نهائيًا. أما الدفعات والمصروفات والتعليقات التي سجّلتها فتبقى في حسابات كل عقار باسم «مستخدم محذوف»، حتى تظل الحسابات متطابقة.',
    lastAdminTitle: (workspaces) =>
      `أنت آخر مدير في ${new Intl.ListFormat('ar', { type: 'conjunction' }).format(workspaces)}.`,
    lastAdminBefore:
      'يجب أن يكون لكل مساحة عمل مدير واحد على الأقل. اجعل عضوًا آخر مديرًا في كل منها، ثم عد إلى هنا:',
    lastAdminLink: (workspace) => `أعضاء ${workspace}`,
    button: 'حذف حسابي',
    confirmTitle: 'حذف حسابك؟',
    confirmBody: 'لا يمكن التراجع عن ذلك. ستغادر كل مساحات العمل وسيتم تسجيل خروجك من كل مكان.',
  },
};
