import type { workspaces as englishWorkspaces } from '../en/workspaces';

function count(value: number, one: string, two: string, few: string, many: string) {
  if (value === 1) {
    return one;
  }
  if (value === 2) {
    return two;
  }
  return value >= 3 && value <= 10 ? `${value} ${few}` : `${value} ${many}`;
}

export const workspaces: typeof englishWorkspaces = {
  home: {
    title: 'مساحات العمل',
    description: 'كل مساحة عمل تمثّل عقارًا أو مجمعًا سكنيًا.',
    create: 'إنشاء مساحة عمل',
    owedByUnits: 'المستحق على الوحدات',
    yourBalance: 'رصيدك',
    yourUnits: (numbers) => `وحدتك ${numbers}`,
    buildings: (value) => count(value, 'مبنى واحد', 'مبنيان', 'مبانٍ', 'مبنى'),
    units: (value) => count(value, 'وحدة واحدة', 'وحدتان', 'وحدات', 'وحدة'),
    emailConfirmed: 'البريد مؤكَّد',
    profile: 'الحساب والأمان',
    devices: (value) =>
      `مسجّل الدخول على ${count(value, 'جهاز واحد', 'جهازين', 'أجهزة', 'جهازًا')}`,
    invitedYou: (inviter, workspace) => `دعاك ${inviter} للانضمام إلى ${workspace}`,
    invitationMeta: (role, expires) => `بصفة ${role} · تنتهي ${expires}`,
    paginationNoun: 'مساحة عمل',
  },
  balance: { owes: 'عليه مستحقات', paid: 'مسدَّد', credit: 'رصيد دائن' },
  createDialog: {
    title: 'إنشاء مساحة عمل',
    description: 'ستكون أول مدير لها، ثم تضيف المباني والوحدات.',
    name: 'الاسم',
    nameHelper: 'يظهر هذا الاسم للسكان في الرسائل وفي كل الشاشات.',
    namePlaceholder: 'بالم ريزيدنس، الشيخ زايد',
    address: 'العنوان',
    addressPlaceholder: 'الشارع، الحي، المدينة',
    pickOnMap: 'اختيار على الخريطة',
    moveOnMap: 'تحريك الدبوس',
    pinned: 'محدد على الخريطة',
    removePin: 'إزالة الدبوس',
    mapTitle: 'أين يقع العقار؟',
    useAddress: 'استخدم هذا العنوان',
    addressNotFound: 'لم نجد عنوانًا لهذا المكان. اكتبه بنفسك.',
    submit: 'إنشاء مساحة العمل',
  },
  onboarding: {
    title: 'أهلًا بك في سكن',
    description: 'ابدأ عمارتك، أو انضم لعمارة دعتك.',
    invitationsTitle: 'دعواتك',
    invitationsBody: 'اقبل الدعوة لتنضم بالدور المحدد لك.',
    create: 'إنشاء عمارة أو كمبوند',
    createLead: 'لو بتدير عمارة أو كمبوند',
    haveInvitation: 'عندي دعوة',
    haveInvitationLead: 'لو دعاك مسؤول العمارة',
    nameLabel: 'اسم العمارة أو الكمبوند',
    namePlaceholder: 'مثال: أبراج النيل',
    submit: 'إنشاء',
    back: 'رجوع',
    noInvitationTitle: 'لا توجد دعوة لهذا البريد بعد',
    noInvitationBody: (email: string) =>
      `افتح الرابط في رسالة الدعوة، أو اطلب من المسؤول أن يدعو ${email}.`,
  },
  invitation: {
    accept: 'قبول',
    acceptAndJoin: 'قبول والانضمام',
    decline: 'رفض',
    signedInAs: (email) => `مسجّل الدخول باسم ${email} ·`,
    notYou: 'لست أنت؟',
    noLongerValidTitle: 'هذه الدعوة لم تعد صالحة',
    expiredOn: (date, inviter) =>
      `انتهت صلاحيتها في ${date} أو استُخدمت بالفعل. اطلب من ${inviter} إرسال دعوة جديدة من صفحة الأعضاء.`,
    expiredGeneric:
      'انتهت صلاحيتها أو استُخدمت بالفعل. اطلب من مسؤول العقار إرسال دعوة جديدة من صفحة الأعضاء.',
    goToWorkspaces: 'الذهاب إلى مساحات العمل',
    invitedTitle: 'تمت دعوتك إلى سكن',
    invitedBody: 'سجّل الدخول أو أنشئ حسابًا بالبريد الذي وصلته الدعوة لرؤيتها.',
    signIn: 'تسجيل الدخول',
    createAccount: 'إنشاء حساب',
    joinTitle: (inviter, workspace, role) =>
      `دعاك ${inviter} للانضمام إلى ${workspace} بصفتك ${role}`,
    joinBody: (place, role, duties) => `${place}. بصفتك ${role} يمكنك ${duties}.`,
    invitedEmail: 'البريد المدعو',
    expires: 'تنتهي في',
    otherAccountTitle: 'هذه الدعوة لحساب آخر',
    otherAccountBody:
      'أُرسلت إلى بريد مختلف. سجّل الخروج ثم ادخل بالبريد المدعو، أو عد إلى مساحات العمل.',
  },
};
