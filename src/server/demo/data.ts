import type {
  ExpenseCategory,
  MaintenancePriority,
  MaintenanceStatus,
  ResidentType,
} from '@/generated/prisma/client';
import { ADMIN_KEY, RESIDENT_KEY, STAFF_KEY, TREASURER_KEY, type DemoLocale } from '@/lib/demo';

/**
 * The demo building, written once for both copies. Every visible text has its Arabic and English
 * side by side; structure, amounts and dates are shared, so the two copies cannot drift apart.
 * People, units and other rows are named by key; refresh.ts turns a key into each copy's ID.
 */

export type Text = Record<DemoLocale, string>;
const t = (ar: string, en: string): Text => ({ ar, en });

/** The fixed part of the demo building: written once, updated in place, never deleted. */

export const DEMO_WORKSPACE = {
  name: t('كمبوند النخيل', 'Palm Compound'),
  address: t('التجمع الخامس، القاهرة الجديدة', 'Fifth Settlement, New Cairo'),
  latitude: 30.0074,
  longitude: 31.4913,
};

export const DEMO_BUILDINGS = [
  { key: 'building-1', name: t('عمارة 1', 'Building 1') },
  { key: 'building-2', name: t('عمارة 2', 'Building 2') },
  { key: 'building-3', name: t('عمارة 3', 'Building 3') },
] as const;

type UnitSeed = {
  key: string;
  buildingKey: string;
  number: string;
  floor: number;
  areaSqm: number;
  occupants: number;
  resident?: { userKey: string; type: ResidentType };
  /** How this unit pays; see appendLedger in refresh.ts. */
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
  key: `unit-${building}-${number}`,
  buildingKey: `building-${building}`,
  number,
  floor: Number(number[0]),
  areaSqm,
  occupants,
  resident,
  pays,
});

const monthly = (day: number) => ({ kind: 'monthly' as const, day });
const late = (day: number, offset: number) => ({ kind: 'every-third-month' as const, day, offset });
const owner = (userKey: string) => ({ userKey, type: 'OWNER' as const });
const tenant = (userKey: string) => ({ userKey, type: 'TENANT' as const });

export const DEMO_UNITS: UnitSeed[] = [
  unit(1, '101', 140, 4, monthly(3), owner('user-01')),
  unit(1, '102', 120, 2, monthly(5), tenant('user-02')),
  // The demo resident pays late in the month, so this month's fee usually shows as due.
  unit(1, '201', 150, 3, monthly(25), owner(RESIDENT_KEY)),
  unit(1, '202', 150, 5, late(8, 1), owner('user-03')),
  unit(1, '301', 165, 4, monthly(4), owner('user-04')),
  unit(1, '302', 165, 1, monthly(12)),
  unit(2, '101', 130, 3, monthly(2), owner('user-05')),
  unit(2, '102', 110, 2, monthly(9), tenant('user-06')),
  unit(2, '201', 145, 4, monthly(3), owner(TREASURER_KEY)),
  unit(2, '202', 145, 3, monthly(6), owner('user-07')),
  unit(2, '301', 180, 5, monthly(7), owner('user-08')),
  unit(2, '302', 125, 2, late(14, 2), tenant('user-09')),
  unit(3, '101', 160, 4, late(10, 0), owner('user-10')),
  unit(3, '102', 140, 3, monthly(4), owner('user-11')),
  unit(3, '201', 155, 4, monthly(11), owner('user-12')),
  unit(3, '202', 170, 4, monthly(2), owner(ADMIN_KEY)),
  unit(3, '301', 135, 0, monthly(15)),
  unit(3, '302', 150, 2, monthly(18)),
];

/** Egyptian pounds per square metre, in piasters. */
export const FEE_PER_SQM_PIASTERS = 400;

/** How a payment row reads; written once and never changed, like every ledger row. */
export const PAYMENT_DESCRIPTION = {
  single: t('سداد الرسوم الشهرية', 'Monthly fee payment'),
  months: (months: number) => t(`سداد ${months} أشهر`, `Payment for ${months} months`),
};

type ExpenseSeed = {
  key: string;
  category: ExpenseCategory;
  description: Text;
  day: number;
  /** A base amount in pounds; it varies a little each month. */
  pounds: number;
  everyOtherMonth?: boolean;
};

export const DEMO_EXPENSES: ExpenseSeed[] = [
  {
    key: 'salary',
    category: 'SALARIES',
    description: t('راتب البوّاب', 'Doorman’s salary'),
    day: 1,
    pounds: 3500,
  },
  {
    key: 'cleaning',
    category: 'CLEANING',
    description: t('شركة النظافة', 'Cleaning company'),
    day: 2,
    pounds: 1800,
  },
  {
    key: 'electricity',
    category: 'ELECTRICITY',
    description: t('كهرباء السلالم والمصاعد', 'Stairwell and elevator electricity'),
    day: 6,
    pounds: 2700,
  },
  {
    key: 'water',
    category: 'WATER',
    description: t('مياه الحديقة والخدمات', 'Garden and common area water'),
    day: 10,
    pounds: 600,
  },
  {
    key: 'elevator',
    category: 'ELEVATOR',
    description: t('صيانة المصاعد الدورية', 'Routine elevator maintenance'),
    day: 15,
    pounds: 1500,
    everyOtherMonth: true,
  },
];

/** The rest is rebuilt on every refresh, dated from the moment it runs. */

type RequestSeed = {
  key: string;
  unitKey: string | null;
  title: Text;
  description: Text;
  status: MaintenanceStatus;
  priority: MaintenancePriority;
  createdBy: string;
  assignedTo: string | null;
  hoursAgo: number;
  resolvedHoursAgo?: number;
  comments: { author: string; body: Text; hoursAgo: number; statusTo?: MaintenanceStatus }[];
};

export const DEMO_REQUESTS: RequestSeed[] = [
  {
    key: 'request-1',
    unitKey: 'unit-1-201',
    title: t('تسريب مياه في سقف الحمام', 'Water leak in the bathroom ceiling'),
    description: t(
      'في بقعة مياه بتكبر في سقف الحمام من يومين، وغالبًا جاية من الشقة اللي فوق.',
      'A damp patch on the bathroom ceiling has been growing for two days. It’s probably coming from the flat upstairs.',
    ),
    status: 'IN_PROGRESS',
    priority: 'NORMAL',
    createdBy: RESIDENT_KEY,
    assignedTo: STAFF_KEY,
    hoursAgo: 50,
    comments: [
      {
        author: STAFF_KEY,
        body: t(
          'هطلع أشوفه النهارده بعد العصر وأكلم ساكن الدور التالت.',
          'I’ll come up this afternoon to take a look, and I’ll talk to the third-floor neighbour.',
        ),
        hoursAgo: 30,
        statusTo: 'IN_PROGRESS',
      },
      {
        author: RESIDENT_KEY,
        body: t('تمام، أنا موجودة في البيت.', 'Great, I’ll be at home.'),
        hoursAgo: 28,
      },
    ],
  },
  {
    key: 'request-2',
    unitKey: null,
    title: t('المصعد في عمارة 2 متوقف', 'The elevator in Building 2 is stuck'),
    description: t(
      'المصعد واقف في الدور الأول ومش بيستجيب للزرار.',
      'The elevator is stuck on the first floor and doesn’t respond to the buttons.',
    ),
    status: 'OPEN',
    priority: 'URGENT',
    createdBy: 'user-07',
    assignedTo: null,
    hoursAgo: 3,
    comments: [],
  },
  {
    key: 'request-3',
    unitKey: null,
    title: t('باب الجراج بيعلق', 'The garage door keeps jamming'),
    description: t(
      'الباب بياخد وقت طويل يفتح، ومرتين وقف في النص.',
      'The door takes a long time to open, and twice it stopped halfway.',
    ),
    status: 'OPEN',
    priority: 'NORMAL',
    createdBy: 'user-05',
    assignedTo: STAFF_KEY,
    hoursAgo: 26,
    comments: [
      {
        author: STAFF_KEY,
        body: t(
          'كلمت شركة الصيانة، جايين بكرة.',
          'I called the maintenance company. They’re coming tomorrow.',
        ),
        hoursAgo: 20,
      },
    ],
  },
  {
    key: 'request-4',
    unitKey: 'unit-2-102',
    title: t('ضعف ضغط المياه', 'Low water pressure'),
    description: t(
      'ضغط المياه ضعيف جدًا في المطبخ والحمام من أول الأسبوع.',
      'The water pressure in the kitchen and bathroom has been very low since the start of the week.',
    ),
    status: 'IN_PROGRESS',
    priority: 'NORMAL',
    createdBy: 'user-06',
    assignedTo: STAFF_KEY,
    hoursAgo: 96,
    comments: [
      {
        author: STAFF_KEY,
        body: t(
          'المشكلة في المحبس الرئيسي، هيتغير.',
          'The problem is the main valve. We’re replacing it.',
        ),
        hoursAgo: 70,
        statusTo: 'IN_PROGRESS',
      },
    ],
  },
  {
    key: 'request-5',
    unitKey: null,
    title: t('لمبة السلم في الدور التالت محروقة', 'The third-floor stairwell light is out'),
    description: t('السلم ضلمة بالليل في عمارة 1.', 'The stairs in Building 1 are dark at night.'),
    status: 'RESOLVED',
    priority: 'LOW',
    createdBy: 'user-04',
    assignedTo: STAFF_KEY,
    hoursAgo: 120,
    resolvedHoursAgo: 72,
    comments: [
      {
        author: STAFF_KEY,
        body: t('اتغيرت بلمبة ليد.', 'Replaced it with an LED bulb.'),
        hoursAgo: 72,
        statusTo: 'RESOLVED',
      },
    ],
  },
  {
    key: 'request-6',
    unitKey: null,
    title: t('تنظيف خزان المياه', 'Water tank cleaning'),
    description: t(
      'التنظيف الدوري لخزانات المياه فوق السطح.',
      'Routine cleaning of the rooftop water tanks.',
    ),
    status: 'CLOSED',
    priority: 'NORMAL',
    createdBy: ADMIN_KEY,
    assignedTo: STAFF_KEY,
    hoursAgo: 290,
    resolvedHoursAgo: 220,
    comments: [
      {
        author: STAFF_KEY,
        body: t('تم التنظيف والتعقيم.', 'The tanks are cleaned and disinfected.'),
        hoursAgo: 220,
        statusTo: 'RESOLVED',
      },
      {
        author: ADMIN_KEY,
        body: t('شكرًا يا عم صابر.', 'Thank you, Saber.'),
        hoursAgo: 215,
        statusTo: 'CLOSED',
      },
    ],
  },
];

export const DEMO_ANNOUNCEMENTS = [
  {
    key: 'announcement-1',
    title: t('موعد تحصيل رسوم الشهر', 'This month’s fees are due'),
    body: t(
      'برجاء سداد رسوم الصيانة الشهرية قبل يوم 15. يمكن الدفع نقدًا لأمينة الصندوق أو بتحويل بنكي مع إرسال صورة الإيصال.',
      'Please pay the monthly maintenance fee before the 15th. You can pay the treasurer in cash, or by bank transfer and send a photo of the receipt.',
    ),
    pinned: true,
    createdBy: TREASURER_KEY,
    hoursAgo: 52,
  },
  {
    key: 'announcement-2',
    title: t('قطع المياه يوم الخميس', 'Water cut on Thursday'),
    body: t(
      'ستُقطع المياه يوم الخميس من 10 صباحًا حتى 2 ظهرًا لأعمال صيانة المحبس الرئيسي. نعتذر عن الإزعاج.',
      'The water will be off on Thursday from 10 am to 2 pm while the main valve is repaired. Sorry for the inconvenience.',
    ),
    pinned: false,
    createdBy: ADMIN_KEY,
    hoursAgo: 22,
  },
  {
    key: 'announcement-3',
    title: t('تركيب كاميرات جديدة', 'New security cameras'),
    body: t(
      'تم تركيب 4 كاميرات مراقبة جديدة عند المداخل والجراج. التسجيلات متاحة لمجلس الإدارة عند الحاجة.',
      'Four new security cameras are now installed at the entrances and the garage. The board can review the recordings when needed.',
    ),
    pinned: false,
    createdBy: ADMIN_KEY,
    hoursAgo: 150,
  },
  {
    key: 'announcement-4',
    title: t('شكر واجب', 'A big thank you'),
    body: t(
      'شكرًا لعم صابر على مجهوده في تنظيف الحديقة وتجهيزها قبل الشتاء.',
      'Thank you to Saber for cleaning the garden and getting it ready for winter.',
    ),
    pinned: false,
    createdBy: ADMIN_KEY,
    hoursAgo: 260,
  },
];

export const DEMO_POLLS = [
  {
    key: 'poll-1',
    question: t('لون دهان المدخل الجديد', 'Paint colour for the entrances'),
    description: t(
      'هنبدأ دهان مداخل العمارات الشهر الجاي.',
      'We start painting the building entrances next month.',
    ),
    options: [t('بيج فاتح', 'Light beige'), t('رمادي', 'Grey'), t('أبيض', 'White')],
    createdBy: ADMIN_KEY,
    hoursAgo: 40,
    closesInHours: 120,
    // Unit key suffix, option index. The demo resident's unit has not voted yet.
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
    key: 'poll-2',
    question: t(
      'هل نوافق على تركيب بوابة إلكترونية للجراج؟',
      'Should we install an electronic gate for the garage?',
    ),
    description: t(
      'التكلفة التقريبية 45,000 جنيه، تُقسَّم على الوحدات حسب المساحة.',
      'It costs about EGP 45,000, split between the units by area.',
    ),
    options: [t('نعم', 'Yes'), t('لا', 'No'), t('محتاج تفاصيل أكتر', 'I need more details')],
    createdBy: ADMIN_KEY,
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
    key: 'poll-3',
    question: t('موعد اجتماع الملاك', 'Date of the owners’ meeting'),
    description: t('', ''),
    options: [t('الجمعة 7 مساءً', 'Friday at 7 pm'), t('السبت 8 مساءً', 'Saturday at 8 pm')],
    createdBy: ADMIN_KEY,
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
  key: string;
  kind: 'BUILDING' | 'GROUP' | 'DIRECT';
  title?: Text;
  description?: Text;
  /** Group and direct chats only; the building chat is everyone. */
  people?: { userKey: string; role?: 'ADMIN' }[];
  messages: { author: string; body: Text; hoursAgo: number }[];
  /** How many of the last messages the demo accounts have not read. */
  unreadForDemo: number;
};

export const DEMO_CHATS: ChatSeed[] = [
  {
    key: 'chat-building',
    kind: 'BUILDING',
    unreadForDemo: 2,
    messages: [
      {
        author: 'user-01',
        body: t(
          'صباح الخير يا جماعة، حد عارف المياه هتتقطع إمتى بالظبط؟',
          'Good morning, everyone. Does anyone know exactly when the water will be cut off?',
        ),
        hoursAgo: 46,
      },
      {
        author: ADMIN_KEY,
        body: t(
          'يوم الخميس من 10 لـ 2، نزلت إعلان بالتفاصيل.',
          'Thursday from 10 to 2. I posted an announcement with the details.',
        ),
        hoursAgo: 45,
      },
      { author: 'user-01', body: t('تمام شكرًا 🙏', 'Great, thanks 🙏'), hoursAgo: 45 },
      {
        author: 'user-08',
        body: t(
          'الكاميرات الجديدة شكلها حلو جدًا عند الجراج.',
          'The new cameras by the garage look really good.',
        ),
        hoursAgo: 30,
      },
      {
        author: 'user-02',
        body: t(
          'هو في حد بيصلّح غسالات كويس قريب من هنا؟',
          'Does anyone know a good washing machine repair shop nearby?',
        ),
        hoursAgo: 20,
      },
      {
        author: 'user-10',
        body: t(
          'في محل في السوق اللي ورا، هبعتلك الرقم.',
          'There’s one in the market behind us. I’ll send you the number.',
        ),
        hoursAgo: 19,
      },
      {
        author: STAFF_KEY,
        body: t(
          'المصعد في عمارة 2 واقف، كلمت الشركة وجايين.',
          'The elevator in Building 2 is stuck. I called the company and they’re on their way.',
        ),
        hoursAgo: 3,
      },
      {
        author: 'user-07',
        body: t(
          'شكرًا يا عم صابر، ياريت يخلصوه النهارده.',
          'Thanks, Saber. Hopefully they fix it today.',
        ),
        hoursAgo: 2,
      },
    ],
  },
  {
    key: 'chat-committee',
    kind: 'GROUP',
    title: t('لجنة الصيانة', 'Maintenance committee'),
    description: t('متابعة أعمال الصيانة والعروض.', 'Following up on repairs and quotes.'),
    people: [
      { userKey: ADMIN_KEY, role: 'ADMIN' },
      { userKey: TREASURER_KEY },
      { userKey: STAFF_KEY },
      { userKey: 'user-01' },
    ],
    unreadForDemo: 1,
    messages: [
      {
        author: ADMIN_KEY,
        body: t(
          'محتاجين 3 عروض أسعار للبوابة الإلكترونية.',
          'We need 3 quotes for the electronic gate.',
        ),
        hoursAgo: 70,
      },
      {
        author: 'user-01',
        body: t(
          'عندي شركة كويسة اتعاملت معاها قبل كده.',
          'I know a good company. I’ve worked with them before.',
        ),
        hoursAgo: 66,
      },
      {
        author: TREASURER_KEY,
        body: t(
          'الصندوق يقدر يغطي نصها والباقي يتقسم.',
          'The fund can cover half, and we split the rest.',
        ),
        hoursAgo: 40,
      },
      {
        author: STAFF_KEY,
        body: t(
          'عرض الشركة الأولى وصل، هبعته للأستاذ أحمد.',
          'The first company’s quote is in. I’ll send it to Mr. Ahmed.',
        ),
        hoursAgo: 5,
      },
    ],
  },
  {
    key: 'chat-treasurer',
    kind: 'DIRECT',
    people: [{ userKey: ADMIN_KEY }, { userKey: TREASURER_KEY }],
    unreadForDemo: 1,
    messages: [
      {
        author: ADMIN_KEY,
        body: t(
          'يا مدام هالة، تقرير مصروفات الشهر جاهز؟',
          'Hala, is this month’s expense report ready?',
        ),
        hoursAgo: 28,
      },
      {
        author: TREASURER_KEY,
        body: t('أيوة، كله متسجل في صفحة المصروفات.', 'Yes, it’s all on the Expenses page.'),
        hoursAgo: 27,
      },
      {
        author: TREASURER_KEY,
        body: t('وفاضل وحدتين متأخرين، هفكرهم.', 'Two units are still behind. I’ll remind them.'),
        hoursAgo: 8,
      },
    ],
  },
  {
    key: 'chat-resident',
    kind: 'DIRECT',
    people: [{ userKey: RESIDENT_KEY }, { userKey: ADMIN_KEY }],
    unreadForDemo: 1,
    messages: [
      {
        author: RESIDENT_KEY,
        body: t(
          'أستاذ أحمد، ممكن نتكلم عن موضوع التسريب؟',
          'Mr. Ahmed, can we talk about the leak?',
        ),
        hoursAgo: 49,
      },
      {
        author: ADMIN_KEY,
        body: t(
          'أكيد، عم صابر هيطلع يشوفه النهارده.',
          'Of course. Saber will come up and look at it today.',
        ),
        hoursAgo: 48,
      },
      {
        author: ADMIN_KEY,
        body: t('ابعتيلي لو احتجتي أي حاجة تانية.', 'Message me if you need anything else.'),
        hoursAgo: 26,
      },
    ],
  },
];

/** Reactions on chat messages: message key, who reacted. */
export const DEMO_REACTIONS: { messageKey: string; userKey: string; emoji: string }[] = [
  { messageKey: 'chat-building-message-2', userKey: 'user-01', emoji: '👍' },
  { messageKey: 'chat-building-message-2', userKey: 'user-08', emoji: '👍' },
  { messageKey: 'chat-building-message-7', userKey: ADMIN_KEY, emoji: '🙏' },
];

type NotificationSeed = {
  userKey: string;
  type: 'MAINTENANCE_REPORTED' | 'MAINTENANCE_STATUS' | 'MAINTENANCE_COMMENT';
  requestKey: string;
  actorKey: string;
  statusTo?: MaintenanceStatus;
  hoursAgo: number;
  readHoursAgo?: number;
};

/** Notifications waiting for the two login accounts. */
export const DEMO_NOTIFICATIONS: NotificationSeed[] = [
  {
    userKey: ADMIN_KEY,
    type: 'MAINTENANCE_REPORTED',
    requestKey: 'request-2',
    actorKey: 'user-07',
    hoursAgo: 3,
  },
  {
    userKey: ADMIN_KEY,
    type: 'MAINTENANCE_REPORTED',
    requestKey: 'request-3',
    actorKey: 'user-05',
    hoursAgo: 26,
    readHoursAgo: 24,
  },
  {
    userKey: RESIDENT_KEY,
    type: 'MAINTENANCE_STATUS',
    requestKey: 'request-1',
    actorKey: STAFF_KEY,
    statusTo: 'IN_PROGRESS',
    hoursAgo: 30,
  },
  {
    userKey: RESIDENT_KEY,
    type: 'MAINTENANCE_COMMENT',
    requestKey: 'request-1',
    actorKey: STAFF_KEY,
    hoursAgo: 30,
  },
];

/** The activity log. Details that show as text come from the content above, in each language. */
export const DEMO_ACTIVITY = [
  {
    actorKey: TREASURER_KEY,
    action: 'payment.recorded',
    targetKey: 'unit-1-101',
    details: { unitKey: 'unit-1-101', amountPiasters: 56_000 },
    hoursAgo: 6,
  },
  {
    actorKey: TREASURER_KEY,
    action: 'expense.recorded',
    targetKey: null,
    details: {
      description: DEMO_EXPENSES[2].description,
      category: 'ELECTRICITY',
      amountPiasters: 270_000,
      splitMethod: null,
    },
    hoursAgo: 30,
  },
  {
    actorKey: STAFF_KEY,
    action: 'maintenance.status_changed',
    targetKey: 'request-1',
    details: { status: 'IN_PROGRESS' },
    hoursAgo: 30,
  },
  {
    actorKey: ADMIN_KEY,
    action: 'announcement.posted',
    targetKey: 'announcement-2',
    details: { title: DEMO_ANNOUNCEMENTS[1].title },
    hoursAgo: 22,
  },
  {
    actorKey: ADMIN_KEY,
    action: 'poll.created',
    targetKey: 'poll-2',
    details: { question: DEMO_POLLS[1].question },
    hoursAgo: 18,
  },
  {
    actorKey: 'user-07',
    action: 'maintenance.created',
    targetKey: 'request-2',
    details: { priority: 'URGENT' },
    hoursAgo: 3,
  },
];

/** Minutes since each fake neighbour was last active. */
export const DEMO_LAST_SEEN_MINUTES: Record<string, number> = {
  [TREASURER_KEY]: 12,
  [STAFF_KEY]: 4,
  'user-01': 35,
  'user-02': 180,
  'user-07': 90,
  'user-08': 600,
  'user-10': 1300,
};
