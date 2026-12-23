import type { statement as englishStatement } from '../en/statement';
import { arabicCount, PAYMENTS } from './plural';

const FEES = { one: 'رسوم شهر واحد', two: 'رسوم شهرين', few: 'رسوم شهرية', many: 'رسومًا شهرية' };
const BILLS = {
  one: 'فاتورة مقسمة',
  two: 'فاتورتان مقسمتان',
  few: 'فواتير مقسمة',
  many: 'فاتورة مقسمة',
};
const ENTRIES = { one: 'قيد واحد', two: 'قيدان', few: 'قيود', many: 'قيدًا' };

export const statement: typeof englishStatement = {
  title: (unit) => `كشف حساب — ${unit}`,
  crumbUnits: 'الوحدات',
  crumbStatement: 'كشف الحساب',
  floor: (floor) => `الدور ${floor}`,
  recordPayment: 'تسجيل دفعة',
  balance: 'الرصيد',
  since: (date) => `منذ ${date}`,
  allTime: 'منذ البداية',
  chargesSince: (since) => `المستحقات · ${since}`,
  chargesMeta: (fees, bills) => `${arabicCount(fees, FEES)}، ${arabicCount(bills, BILLS)}`,
  paymentsSince: (since) => `الدفعات · ${since}`,
  paymentsMeta: (count) => arabicCount(count, PAYMENTS),
  nextFee: 'الرسوم الشهرية القادمة',
  noPlan: 'لا توجد خطة رسوم بعد',
  automatic: (date) => `${date} · تلقائيًا`,
  dateRange: 'الفترة',
  ranges: {
    '3m': 'آخر 3 أشهر',
    '6m': 'آخر 6 أشهر',
    '12m': 'آخر 12 شهرًا',
    all: 'كل الفترات',
  },
  entryKind: 'نوع القيد',
  kinds: { all: 'الكل', charges: 'المستحقات', payments: 'الدفعات' },
  newestFirst: 'الأحدث أولًا · بتوقيت القاهرة',
  openingOn: (date, amount) => `الرصيد الافتتاحي في ${date}: ${amount}`,
  sinceFirst: 'منذ أول قيد',
  entries: (count, since) => `${arabicCount(count, ENTRIES)} ${since}`,
  olderEntries: 'قيود أقدم',
  explainer:
    'المستحقات تزيد الرصيد والدفعات تنقصه. الرصيد الأقل من صفر رصيد دائن يُخصم من المستحقات القادمة.',
  table: {
    date: 'التاريخ',
    description: 'الوصف',
    recordedBy: 'سجّلها',
    charge: 'مستحق',
    payment: 'دفعة',
    balance: 'الرصيد',
    receipt: 'الإيصال',
  },
  system: 'سكن (تلقائي)',
  attach: {
    button: 'إرفاق إيصال',
    title: 'إرفاق إيصال',
    submit: 'إرفاق',
    done: 'تم إرفاق الإيصال',
  },
  entry: {
    monthlyFee: (period) => `رسوم شهرية — ${period}`,
    fixedFee: 'رسوم شهرية ثابتة',
    perArea: (rate, area) => `${rate} ج.م × ${area} م²`,
    payment: 'دفعة',
    sharedBill: 'فاتورة مقسمة',
    paymentCancelled: 'إلغاء دفعة',
    chargeCancelled: 'إلغاء مستحق',
    chargeCancelledFor: (what) => `إلغاء مستحق: ${what}`,
    carriedOver: 'الرصيد المُرحّل عند سكنك',
    away: 'تغيّر الرصيد أثناء عدم سكنك',
    adjustment: 'تسوية',
    ofBill: (prefix, amount) => `${prefix} من ${amount}`,
    byArea: (weight, total) => `مقسمة حسب المساحة · ${weight} من ${total} م²`,
    byOccupants: (weight, total) => `مقسمة حسب السكان · ${weight} من ${total}`,
    equally: (weight, total) => `مقسمة بالتساوي · ${weight} من ${total}`,
  },
};
