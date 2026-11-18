import type { dashboard as englishDashboard } from '../en/dashboard';
import { countedNoun, UNIT_NOUN } from './plural';

const ofUnits = (part: number, total: number) =>
  `${part} من ${total} ${countedNoun(total, UNIT_NOUN)}`;

export const dashboard: typeof englishDashboard = {
  greeting: (greeting, name) => `${greeting} يا ${name}`,
  openOnMap: 'افتح على الخريطة',
  recordExpense: 'تسجيل مصروف',
  recordPayment: 'تسجيل دفعة',
  fundBalance: 'رصيد الصندوق',
  fundAsOf: (date) => `المحصّل ناقص المصروف حتى ${date}`,
  owedByUnits: 'المستحق على الوحدات',
  owingMeta: (owing, total, month) => `${ofUnits(owing, total)} · يشمل ${month}`,
  expensesIn: (month) => `المصروفات · ${month}`,
  collectedIn: (month) => `المحصَّل · ${month}`,
  fromPayments: (count) => {
    if (count === 1) {
      return 'من دفعة واحدة';
    }
    return count === 2
      ? 'من دفعتين'
      : `من ${count} ${countedNoun(count, { singular: 'دفعة', plural: 'دفعات' })}`;
  },
  sameAs: (month) => `مثل ${month}`,
  moreThan: (amount, month) => `أكثر من ${month} بمبلغ ${amount}`,
  lessThan: (amount, month) => `أقل من ${month} بمبلغ ${amount}`,
  expensesByCategory: (month) => `مصروفات ${month} حسب البند`,
  allExpenses: 'كل المصروفات',
  noExpensesThisMonth: 'لم تُسجَّل مصروفات هذا الشهر.',
  totalEgp: 'الإجمالي · ج.م',
  unitsThatOwe: 'وحدات عليها مستحقات',
  allBalances: 'كل الأرصدة',
  everyUnitPaid: 'كل الوحدات مسددة.',
  noResident: 'لا يوجد ساكن',
  remindersOn: (day, time) => `تُرسل التذكيرات تلقائيًا يوم ${day} الساعة ${time}.`,
  pinnedAnnouncements: 'الإعلانات المثبتة',
  allAnnouncements: 'كل الإعلانات',
  nothingPinned: 'لا توجد إعلانات مثبتة حاليًا.',
  quickLinks: 'روابط سريعة',
  links: {
    generateCharges: 'إصدار المستحقات الشهرية',
    invite: 'دعوة عضو',
    newAnnouncement: 'إعلان جديد',
    startPoll: 'بدء تصويت',
    activity: 'سجل النشاط',
  },
  myUnit: {
    representative: 'ممثل الوحدة',
    balance: 'الرصيد',
    owedIncludes: (month) => `مستحق · يشمل ${month}`,
    credit: 'رصيد دائن',
    paidUp: 'مسدَّد',
    viewStatement: 'عرض كشف الحساب',
  },
  resident: {
    noUnitTitle: 'لم تُربط بوحدة بعد',
    noUnitBody: 'يربطك المدير بوحدتك من صفحة الوحدات، وبعدها يظهر هنا رصيدك وكشف حسابك.',
    pollMeta: (closes, votes, units) => `ينتهي ${closes} · صوّتت ${ofUnits(votes, units)}`,
    yourRequests: 'طلباتك',
    all: 'الكل',
    requestMeta: (assignee, updated) => `${assignee} · آخر تحديث ${updated}`,
    notAssigned: 'لم يُسند بعد',
    noOpenRequests: 'لا توجد طلبات مفتوحة. أبلغ عن المشكلة عندما يتعطل شيء.',
    pinned: 'المثبتة',
  },
  staff: {
    assignedToYou: 'المسندة إليك',
    allCount: (count) => `الكل (${count})`,
    allAssigned: 'كل المسندة',
    commonArea: 'منطقة مشتركة',
    requestMeta: (place, opened) => `${place} · فُتح ${opened}`,
    nothingTitle: 'لا توجد طلبات مسندة إليك',
    nothingBody: 'تظهر هنا الطلبات التي يسندها إليك المدير.',
  },
  voteNeeded: (question) => `مطلوب تصويتك: ${question}`,
};
