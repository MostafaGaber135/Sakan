import type {
  ExpenseCategory,
  MaintenancePriority,
  MaintenanceStatus,
  ResidentType,
} from '@/generated/prisma/client';
import { DEMO_ADMIN_ID, DEMO_RESIDENT_ID } from '@/lib/demo';

/** The fixed part of the demo building: written once, updated in place, never deleted. */

export const DEMO_WORKSPACE = {
  name: 'كمبوند النخيل',
  address: 'التجمع الخامس، القاهرة الجديدة',
  latitude: 30.0074,
  longitude: 31.4913,
};

export const TREASURER_ID = 'demo-user-treasurer';
export const STAFF_ID = 'demo-user-staff';

export const DEMO_BUILDINGS = [
  { id: 'demo-building-1', name: 'عمارة 1' },
  { id: 'demo-building-2', name: 'عمارة 2' },
  { id: 'demo-building-3', name: 'عمارة 3' },
] as const;

type UnitSeed = {
  id: string;
  buildingId: string;
  number: string;
  floor: number;
  areaSqm: number;
  occupants: number;
  resident?: { userId: string; type: ResidentType };
  /** How this unit pays; see paymentsFor in refresh.ts. */
  pays:
    { kind: 'monthly'; day: number } | { kind: 'every-third-month'; day: number; offset: number };
};

const unit = (
  building: 1 | 2 | 3,
  number: string,
  areaSqm: number,
  occupants: number,
  pays: UnitSeed['pays'],
  resident?: UnitSeed['resident'],
): UnitSeed => ({
  id: `demo-unit-${building}-${number}`,
  buildingId: `demo-building-${building}`,
  number,
  floor: Number(number[0]),
  areaSqm,
  occupants,
  resident,
  pays,
});

const monthly = (day: number) => ({ kind: 'monthly' as const, day });
const late = (day: number, offset: number) => ({ kind: 'every-third-month' as const, day, offset });
const owner = (userId: string) => ({ userId, type: 'OWNER' as const });
const tenant = (userId: string) => ({ userId, type: 'TENANT' as const });

export const DEMO_UNITS: UnitSeed[] = [
  unit(1, '101', 140, 4, monthly(3), owner('demo-user-01')),
  unit(1, '102', 120, 2, monthly(5), tenant('demo-user-02')),
  // The demo resident pays late in the month, so this month's fee usually shows as due.
  unit(1, '201', 150, 3, monthly(25), owner(DEMO_RESIDENT_ID)),
  unit(1, '202', 150, 5, late(8, 1), owner('demo-user-03')),
  unit(1, '301', 165, 4, monthly(4), owner('demo-user-04')),
  unit(1, '302', 165, 1, monthly(12)),
  unit(2, '101', 130, 3, monthly(2), owner('demo-user-05')),
  unit(2, '102', 110, 2, monthly(9), tenant('demo-user-06')),
  unit(2, '201', 145, 4, monthly(3), owner(TREASURER_ID)),
  unit(2, '202', 145, 3, monthly(6), owner('demo-user-07')),
  unit(2, '301', 180, 5, monthly(7), owner('demo-user-08')),
  unit(2, '302', 125, 2, late(14, 2), tenant('demo-user-09')),
  unit(3, '101', 160, 4, late(10, 0), owner('demo-user-10')),
  unit(3, '102', 140, 3, monthly(4), owner('demo-user-11')),
  unit(3, '201', 155, 4, monthly(11), owner('demo-user-12')),
  unit(3, '202', 170, 4, monthly(2), owner(DEMO_ADMIN_ID)),
  unit(3, '301', 135, 0, monthly(15)),
  unit(3, '302', 150, 2, monthly(18)),
];

/** Egyptian pounds per square metre, in piasters. */
export const FEE_PER_SQM_PIASTERS = 400;

type ExpenseSeed = {
  key: string;
  category: ExpenseCategory;
  description: string;
  day: number;
  /** A base amount in pounds; it varies a little each month. */
  pounds: number;
  everyOtherMonth?: boolean;
};

export const DEMO_EXPENSES: ExpenseSeed[] = [
  { key: 'salary', category: 'SALARIES', description: 'راتب البوّاب', day: 1, pounds: 3500 },
  { key: 'cleaning', category: 'CLEANING', description: 'شركة النظافة', day: 2, pounds: 1800 },
  {
    key: 'electricity',
    category: 'ELECTRICITY',
    description: 'كهرباء السلالم والمصاعد',
    day: 6,
    pounds: 2700,
  },
  { key: 'water', category: 'WATER', description: 'مياه الحديقة والخدمات', day: 10, pounds: 600 },
  {
    key: 'elevator',
    category: 'ELEVATOR',
    description: 'صيانة المصاعد الدورية',
    day: 15,
    pounds: 1500,
    everyOtherMonth: true,
  },
];

/** The rest is rebuilt on every refresh, dated from the moment it runs. */

type RequestSeed = {
  id: string;
  unitId: string | null;
  title: string;
  description: string;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  createdById: string;
  assignedToId: string | null;
  hoursAgo: number;
  resolvedHoursAgo?: number;
  comments: { authorId: string; body: string; hoursAgo: number; statusTo?: MaintenanceStatus }[];
};

export const DEMO_REQUESTS: RequestSeed[] = [
  {
    id: 'demo-request-1',
    unitId: 'demo-unit-1-201',
    title: 'تسريب مياه في سقف الحمام',
    description: 'في بقعة مياه بتكبر في سقف الحمام من يومين، وغالبًا جاية من الشقة اللي فوق.',
    status: 'IN_PROGRESS',
    priority: 'NORMAL',
    createdById: DEMO_RESIDENT_ID,
    assignedToId: STAFF_ID,
    hoursAgo: 50,
    comments: [
      {
        authorId: STAFF_ID,
        body: 'هطلع أشوفه النهارده بعد العصر وأكلم ساكن الدور التالت.',
        hoursAgo: 30,
        statusTo: 'IN_PROGRESS',
      },
      { authorId: DEMO_RESIDENT_ID, body: 'تمام، أنا موجودة في البيت.', hoursAgo: 28 },
    ],
  },
  {
    id: 'demo-request-2',
    unitId: null,
    title: 'المصعد في عمارة 2 متوقف',
    description: 'المصعد واقف في الدور الأول ومش بيستجيب للزرار.',
    status: 'OPEN',
    priority: 'URGENT',
    createdById: 'demo-user-07',
    assignedToId: null,
    hoursAgo: 3,
    comments: [],
  },
  {
    id: 'demo-request-3',
    unitId: null,
    title: 'باب الجراج بيعلق',
    description: 'الباب بياخد وقت طويل يفتح، ومرتين وقف في النص.',
    status: 'OPEN',
    priority: 'NORMAL',
    createdById: 'demo-user-05',
    assignedToId: STAFF_ID,
    hoursAgo: 26,
    comments: [{ authorId: STAFF_ID, body: 'كلمت شركة الصيانة، جايين بكرة.', hoursAgo: 20 }],
  },
  {
    id: 'demo-request-4',
    unitId: 'demo-unit-2-102',
    title: 'ضعف ضغط المياه',
    description: 'ضغط المياه ضعيف جدًا في المطبخ والحمام من أول الأسبوع.',
    status: 'IN_PROGRESS',
    priority: 'NORMAL',
    createdById: 'demo-user-06',
    assignedToId: STAFF_ID,
    hoursAgo: 96,
    comments: [
      {
        authorId: STAFF_ID,
        body: 'المشكلة في المحبس الرئيسي، هيتغير.',
        hoursAgo: 70,
        statusTo: 'IN_PROGRESS',
      },
    ],
  },
  {
    id: 'demo-request-5',
    unitId: null,
    title: 'لمبة السلم في الدور التالت محروقة',
    description: 'السلم ضلمة بالليل في عمارة 1.',
    status: 'RESOLVED',
    priority: 'LOW',
    createdById: 'demo-user-04',
    assignedToId: STAFF_ID,
    hoursAgo: 120,
    resolvedHoursAgo: 72,
    comments: [
      { authorId: STAFF_ID, body: 'اتغيرت بلمبة ليد.', hoursAgo: 72, statusTo: 'RESOLVED' },
    ],
  },
  {
    id: 'demo-request-6',
    unitId: null,
    title: 'تنظيف خزان المياه',
    description: 'التنظيف الدوري لخزانات المياه فوق السطح.',
    status: 'CLOSED',
    priority: 'NORMAL',
    createdById: DEMO_ADMIN_ID,
    assignedToId: STAFF_ID,
    hoursAgo: 290,
    resolvedHoursAgo: 220,
    comments: [
      { authorId: STAFF_ID, body: 'تم التنظيف والتعقيم.', hoursAgo: 220, statusTo: 'RESOLVED' },
      { authorId: DEMO_ADMIN_ID, body: 'شكرًا يا عم صابر.', hoursAgo: 215, statusTo: 'CLOSED' },
    ],
  },
];

export const DEMO_ANNOUNCEMENTS = [
  {
    id: 'demo-announcement-1',
    title: 'موعد تحصيل رسوم الشهر',
    body: 'برجاء سداد رسوم الصيانة الشهرية قبل يوم 15. يمكن الدفع نقدًا لأمينة الصندوق أو بتحويل بنكي مع إرسال صورة الإيصال.',
    pinned: true,
    createdById: TREASURER_ID,
    hoursAgo: 52,
  },
  {
    id: 'demo-announcement-2',
    title: 'قطع المياه يوم الخميس',
    body: 'ستُقطع المياه يوم الخميس من 10 صباحًا حتى 2 ظهرًا لأعمال صيانة المحبس الرئيسي. نعتذر عن الإزعاج.',
    pinned: false,
    createdById: DEMO_ADMIN_ID,
    hoursAgo: 22,
  },
  {
    id: 'demo-announcement-3',
    title: 'تركيب كاميرات جديدة',
    body: 'تم تركيب 4 كاميرات مراقبة جديدة عند المداخل والجراج. التسجيلات متاحة لمجلس الإدارة عند الحاجة.',
    pinned: false,
    createdById: DEMO_ADMIN_ID,
    hoursAgo: 150,
  },
  {
    id: 'demo-announcement-4',
    title: 'شكر واجب',
    body: 'شكرًا لعم صابر على مجهوده في تنظيف الحديقة وتجهيزها قبل الشتاء.',
    pinned: false,
    createdById: DEMO_ADMIN_ID,
    hoursAgo: 260,
  },
];

export const DEMO_POLLS = [
  {
    id: 'demo-poll-1',
    question: 'لون دهان المدخل الجديد',
    description: 'هنبدأ دهان مداخل العمارات الشهر الجاي.',
    options: ['بيج فاتح', 'رمادي', 'أبيض'],
    createdById: DEMO_ADMIN_ID,
    hoursAgo: 40,
    closesInHours: 120,
    // Unit id suffix, option index. The demo resident's unit has not voted yet.
    votes: [
      ['1-101', 0],
      ['1-102', 1],
      ['1-301', 0],
      ['2-101', 2],
      ['2-201', 0],
      ['2-301', 1],
      ['3-202', 0],
    ] as [string, number][],
  },
  {
    id: 'demo-poll-2',
    question: 'هل نوافق على تركيب بوابة إلكترونية للجراج؟',
    description: 'التكلفة التقريبية 45,000 جنيه، تُقسَّم على الوحدات حسب المساحة.',
    options: ['نعم', 'لا', 'محتاج تفاصيل أكتر'],
    createdById: DEMO_ADMIN_ID,
    hoursAgo: 18,
    closesInHours: 220,
    votes: [
      ['1-101', 0],
      ['2-202', 2],
      ['3-101', 1],
      ['3-201', 0],
      ['3-202', 0],
    ] as [string, number][],
  },
  {
    id: 'demo-poll-3',
    question: 'موعد اجتماع الملاك',
    description: '',
    options: ['الجمعة 7 مساءً', 'السبت 8 مساءً'],
    createdById: DEMO_ADMIN_ID,
    hoursAgo: 300,
    closesInHours: -150,
    votes: [
      ['1-101', 0],
      ['1-201', 1],
      ['1-301', 0],
      ['2-101', 0],
      ['2-201', 1],
      ['2-301', 0],
      ['3-102', 0],
      ['3-201', 1],
      ['3-202', 0],
    ] as [string, number][],
  },
];

type ChatSeed = {
  id: string;
  kind: 'BUILDING' | 'GROUP' | 'DIRECT';
  title?: string;
  description?: string;
  /** Group and direct chats only; the building chat is everyone. */
  people?: { userId: string; role?: 'ADMIN' }[];
  messages: { authorId: string; body: string; hoursAgo: number }[];
  /** How many of the last messages the demo accounts have not read. */
  unreadForDemo: number;
};

export const DEMO_CHATS: ChatSeed[] = [
  {
    id: 'demo-chat-building',
    kind: 'BUILDING',
    unreadForDemo: 2,
    messages: [
      {
        authorId: 'demo-user-01',
        body: 'صباح الخير يا جماعة، حد عارف المياه هتتقطع إمتى بالظبط؟',
        hoursAgo: 46,
      },
      {
        authorId: DEMO_ADMIN_ID,
        body: 'يوم الخميس من 10 لـ 2، نزلت إعلان بالتفاصيل.',
        hoursAgo: 45,
      },
      { authorId: 'demo-user-01', body: 'تمام شكرًا 🙏', hoursAgo: 45 },
      {
        authorId: 'demo-user-08',
        body: 'الكاميرات الجديدة شكلها حلو جدًا عند الجراج.',
        hoursAgo: 30,
      },
      { authorId: 'demo-user-02', body: 'هو في حد بيصلّح غسالات كويس قريب من هنا؟', hoursAgo: 20 },
      { authorId: 'demo-user-10', body: 'في محل في السوق اللي ورا، هبعتلك الرقم.', hoursAgo: 19 },
      { authorId: STAFF_ID, body: 'المصعد في عمارة 2 واقف، كلمت الشركة وجايين.', hoursAgo: 3 },
      { authorId: 'demo-user-07', body: 'شكرًا يا عم صابر، ياريت يخلصوه النهارده.', hoursAgo: 2 },
    ],
  },
  {
    id: 'demo-chat-committee',
    kind: 'GROUP',
    title: 'لجنة الصيانة',
    description: 'متابعة أعمال الصيانة والعروض.',
    people: [
      { userId: DEMO_ADMIN_ID, role: 'ADMIN' },
      { userId: TREASURER_ID },
      { userId: STAFF_ID },
      { userId: 'demo-user-01' },
    ],
    unreadForDemo: 1,
    messages: [
      { authorId: DEMO_ADMIN_ID, body: 'محتاجين 3 عروض أسعار للبوابة الإلكترونية.', hoursAgo: 70 },
      { authorId: 'demo-user-01', body: 'عندي شركة كويسة اتعاملت معاها قبل كده.', hoursAgo: 66 },
      { authorId: TREASURER_ID, body: 'الصندوق يقدر يغطي نصها والباقي يتقسم.', hoursAgo: 40 },
      { authorId: STAFF_ID, body: 'عرض الشركة الأولى وصل، هبعته للأستاذ أحمد.', hoursAgo: 5 },
    ],
  },
  {
    id: 'demo-chat-treasurer',
    kind: 'DIRECT',
    people: [{ userId: DEMO_ADMIN_ID }, { userId: TREASURER_ID }],
    unreadForDemo: 1,
    messages: [
      { authorId: DEMO_ADMIN_ID, body: 'يا مدام هالة، تقرير مصروفات الشهر جاهز؟', hoursAgo: 28 },
      { authorId: TREASURER_ID, body: 'أيوة، كله متسجل في صفحة المصروفات.', hoursAgo: 27 },
      { authorId: TREASURER_ID, body: 'وفاضل وحدتين متأخرين، هفكرهم.', hoursAgo: 8 },
    ],
  },
  {
    id: 'demo-chat-resident',
    kind: 'DIRECT',
    people: [{ userId: DEMO_RESIDENT_ID }, { userId: DEMO_ADMIN_ID }],
    unreadForDemo: 1,
    messages: [
      {
        authorId: DEMO_RESIDENT_ID,
        body: 'أستاذ أحمد، ممكن نتكلم عن موضوع التسريب؟',
        hoursAgo: 49,
      },
      { authorId: DEMO_ADMIN_ID, body: 'أكيد، عم صابر هيطلع يشوفه النهارده.', hoursAgo: 48 },
      { authorId: DEMO_ADMIN_ID, body: 'ابعتيلي لو احتجتي أي حاجة تانية.', hoursAgo: 26 },
    ],
  },
];

/** Minutes since each fake neighbour was last active. */
export const DEMO_LAST_SEEN_MINUTES: Record<string, number> = {
  [TREASURER_ID]: 12,
  [STAFF_ID]: 4,
  'demo-user-01': 35,
  'demo-user-02': 180,
  'demo-user-07': 90,
  'demo-user-08': 600,
  'demo-user-10': 1300,
};
