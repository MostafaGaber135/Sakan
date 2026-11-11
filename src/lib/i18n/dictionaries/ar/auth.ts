import type { auth as englishAuth } from '../en/auth';

const hours = (count: number) =>
  count === 1 ? 'ساعة واحدة' : count === 2 ? 'ساعتين' : `${count} ساعة`;

export const auth: typeof englishAuth = {
  email: 'البريد الإلكتروني',
  password: 'كلمة المرور',
  showPassword: 'إظهار كلمة المرور',
  hidePassword: 'إخفاء كلمة المرور',
  backToSignIn: 'العودة لتسجيل الدخول',
  resendLink: 'إعادة إرسال الرابط',
  linkSent: 'تم إرسال الرابط',
  signIn: {
    title: 'تسجيل الدخول إلى سكن',
    description: 'استخدم البريد الذي دعاك به مسؤول العقار.',
    submit: 'تسجيل الدخول',
    forgot: 'نسيت كلمة المرور؟',
    newHere: 'جديد على سكن؟',
    createAccount: 'أنشئ حسابًا',
    pausedBody: 'حفاظًا على أمانك، أوقفنا تسجيل الدخول لفترة قصيرة.',
    passwordChangedTitle: 'تم تغيير كلمة المرور',
    passwordChangedBody: 'سجّل الدخول بكلمة المرور الجديدة. تم تسجيل خروجك من أجهزتك الأخرى.',
    deletedTitle: 'تم حذف الحساب',
    deletedBody:
      'تم حذف بياناتك الشخصية. الدفعات والمصروفات التي سجّلتها تبقى في الحسابات باسم «مستخدم محذوف».',
    confirmFirstTitle: 'أكّد بريدك أولًا',
    confirmFirstBody: (email) =>
      `حسابك لم يُفعَّل بعد. أرسلنا للتو رابط تفعيل جديدًا إلى ${email}، افتحه لتدخل.`,
  },
  signUp: {
    title: 'أنشئ حسابك',
    description: 'ستنضم إلى عقار عبر رابط دعوة، أو تنشئ عقارًا جديدًا.',
    fullName: 'الاسم الكامل',
    confirmPassword: 'تأكيد كلمة المرور',
    submit: 'إنشاء الحساب',
    haveAccount: 'لديك حساب بالفعل؟',
    signIn: 'تسجيل الدخول',
  },
  verify: {
    signedUpTitle: 'راجع بريدك',
    signedUpLead: 'أرسلنا رابط التفعيل إلى',
    unverifiedTitle: 'أكّد بريدك أولًا',
    unverifiedLead: 'حسابك لم يُفعَّل بعد. أرسلنا للتو رابطًا جديدًا إلى',
    openIt: (validFor) => `افتحه لتفعيل حسابك، والرابط صالح لمدة ${hours(validFor)}.`,
    cantFind: (email) =>
      `لم تجده؟ راجع مجلد الرسائل غير المرغوب فيها، أو تأكد من كتابة ${email} بشكل صحيح.`,
  },
  forgot: {
    title: 'إعادة تعيين كلمة المرور',
    description: 'أدخل بريدك وسنرسل لك رابطًا لتعيين كلمة مرور جديدة.',
    submit: 'إرسال رابط إعادة التعيين',
    sentTitle: 'راجع بريدك',
    sentBefore: 'إذا كان هناك حساب بالبريد',
    sentAfter: (validFor) =>
      `، فقد أرسلنا إليه رابط إعادة التعيين. الرابط صالح لمدة ${hours(validFor)}.`,
    resendIn: (countdown) => `إعادة الإرسال بعد ${countdown}`,
  },
  reset: {
    title: 'اختر كلمة مرور جديدة',
    newPassword: 'كلمة المرور الجديدة',
    repeatPassword: 'أعد كتابة كلمة المرور الجديدة',
    signOutEverywhere: 'سيتم تسجيل خروجك من كل أجهزتك الأخرى.',
    submit: 'تعيين كلمة المرور',
    expiredTitle: 'انتهت صلاحية هذا الرابط',
    expiredBody: (validFor) =>
      `روابط إعادة التعيين صالحة لمدة ${hours(validFor)} ولمرة واحدة. اطلب رابطًا جديدًا واستخدم أحدث رسالة.`,
    sendNewLink: 'إرسال رابط جديد',
  },
  strength: {
    mustHave: 'يجب أن تحتوي كلمة المرور على:',
    label: (strength) => `القوة: ${strength}`,
    levels: ['قصيرة جدًا', 'ضعيفة', 'مقبولة', 'جيدة', 'قوية'],
    done: ' (متحقق)',
    missing: ' (غير متحقق)',
    rules: {
      length: (min) => `${min} أحرف على الأقل`,
      case: 'حروف كبيرة وصغيرة',
      digit: 'رقم واحد على الأقل',
      symbol: 'رمز مثل ! @ # $ (يُفضَّل)',
    },
  },
  showcase: {
    eyebrow: 'سكن · إدارة العقارات',
    headline: 'أدِر عقارك بشفافية، والكل يرى الحسابات.',
    features: [
      {
        title: 'رسوم ومصروفات واضحة',
        body: 'كل وحدة ترى المستحق عليها وأين ذهبت الأموال.',
      },
      {
        title: 'صيانة تُنجَز فعلًا',
        body: 'أبلغ عن المشكلة، وأسندها، وتابعها حتى النهاية.',
      },
      {
        title: 'مكان واحد للعقار',
        body: 'الإعلانات والتصويتات والتذكيرات تصل لكل الساكنين.',
      },
    ],
  },
};
