import type { labels as englishLabels } from '../en/labels';

export const labels: typeof englishLabels = {
  expenseCategories: {
    ELECTRICITY: 'الكهرباء',
    WATER: 'المياه',
    GAS: 'الغاز',
    CLEANING: 'النظافة',
    SALARIES: 'الرواتب',
    ELEVATOR: 'المصعد',
    MAINTENANCE: 'الصيانة',
    OTHER: 'أخرى',
  },
  splitMethods: {
    NONE: 'بدون تقسيم',
    EQUAL: 'بالتساوي',
    BY_AREA: 'حسب المساحة',
    BY_OCCUPANTS: 'حسب عدد السكان',
  },
  requestStages: {
    OPEN: 'مفتوح',
    ASSIGNED: 'تم الإسناد',
    IN_PROGRESS: 'قيد التنفيذ',
    RESOLVED: 'تم الحل',
    CLOSED: 'مغلق',
    CANCELLED: 'ملغى',
  },
  priorities: { LOW: 'منخفضة', NORMAL: 'عادية', URGENT: 'عاجلة' },
  balancePills: { owes: 'عليه مستحقات', paid: 'مسدَّد', credit: 'رصيد دائن' },
  residentTypes: { OWNER: 'مالك', TENANT: 'مستأجر' },
  roleWithArticle: {
    ADMIN: 'مديرًا',
    TREASURER: 'أمين الصندوق',
    STAFF: 'من فريق العمل',
    RESIDENT: 'ساكنًا',
  },
  roleDuties: {
    ADMIN: 'إدارة كل شيء، بما في ذلك الأعضاء وسجل النشاط',
    TREASURER: 'إدارة الرسوم والدفعات والمصروفات',
    STAFF: 'متابعة طلبات الصيانة والعمل عليها',
    RESIDENT: 'متابعة وحدتك ورصيدك وكشف حسابك',
  },
};
