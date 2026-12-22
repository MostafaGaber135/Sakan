import type { auth as englishAuth } from '../en/auth';

import { arabicCount, MINUTES } from './plural';

export const auth: typeof englishAuth = {
  email: 'البريد الإلكتروني',
  password: 'كلمة المرور',
  showPassword: 'إظهار كلمة المرور',
  hidePassword: 'إخفاء كلمة المرور',
  backToSignIn: 'العودة لتسجيل الدخول',
  code: 'الكود من الرسالة',
  resendCode: 'إرسال كود جديد',
  codeSent: 'تم إرسال الكود',
  google: {
    continue: 'المتابعة باستخدام Google',
    or: 'أو',
    cancelledTitle: 'تم إلغاء الدخول بحساب Google',
    cancelledBody: 'لم يتغيّر شيء. حاول مرة أخرى أو استخدم بريدك الإلكتروني.',
    unverifiedTitle: 'Google لم يؤكد هذا البريد',
    unverifiedBody: 'أكّده من حساب Google، أو ادخل ببريدك الإلكتروني وكود.',
    failedTitle: 'لم ينجح الدخول بحساب Google',
    failedBody: 'حاول مرة أخرى بعد قليل، أو استخدم بريدك الإلكتروني.',
  },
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
    signedUpLead: 'أرسلنا كودًا من 6 أرقام إلى',
    unverifiedTitle: 'أكّد بريدك أولًا',
    unverifiedLead: 'حسابك لم يُفعَّل بعد. أرسلنا للتو كودًا جديدًا إلى',
    enterIt: (validFor) =>
      `أدخله بالأسفل لتفعيل حسابك. الكود صالح لمدة ${arabicCount(validFor, MINUTES)}.`,
    submit: 'تفعيل الحساب',
    cantFind: (email) =>
      `لم تجده؟ راجع مجلد الرسائل غير المرغوب فيها، أو تأكد من كتابة ${email} بشكل صحيح.`,
  },
  forgot: {
    title: 'إعادة تعيين كلمة المرور',
    description: 'أدخل بريدك وسنرسل لك كودًا لتعيين كلمة مرور جديدة.',
    submit: 'إرسال الكود',
    sentTitle: 'راجع بريدك',
    sentBefore: 'إذا كان هناك حساب بالبريد',
    sentAfter: (validFor) =>
      `، فقد أرسلنا إليه كودًا. أدخله بالأسفل مع كلمة المرور الجديدة. الكود صالح لمدة ${arabicCount(validFor, MINUTES)}.`,
    resendIn: (countdown) => `إعادة الإرسال بعد ${countdown}`,
  },
  reset: {
    newPassword: 'كلمة المرور الجديدة',
    repeatPassword: 'أعد كتابة كلمة المرور الجديدة',
    signOutEverywhere: 'سيتم تسجيل خروجك من كل أجهزتك الأخرى.',
    submit: 'تعيين كلمة المرور',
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
