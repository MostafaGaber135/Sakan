import type { Locale } from '@/lib/i18n/locales';

/**
 * The public demo: the same building twice, once in Arabic and once in English, so a visitor sees
 * one language everywhere. Each copy has fixed IDs, so the app recognises it without a database
 * flag, and fake people whose emails sit on a reserved subdomain that can never receive mail.
 *
 * Every ID is the copy's prefix plus a shared key: "demo-" for Arabic, which keeps the IDs the
 * first demo was seeded with, and "demo-en-" for English.
 */
export type DemoLocale = Locale;
export const DEMO_LOCALES: readonly DemoLocale[] = ['ar', 'en'];

const DEMO_ID_PREFIX: Record<DemoLocale, string> = { ar: 'demo-', en: 'demo-en-' };

export const DEMO_EMAIL_DOMAIN = 'demo.example.com';
/** Arabic keeps the first demo's addresses; English sits one level down. */
const DEMO_EMAIL_DOMAINS: Record<DemoLocale, string> = {
  ar: DEMO_EMAIL_DOMAIN,
  en: `en.${DEMO_EMAIL_DOMAIN}`,
};

/** A demo row's ID in one copy: demoId('en', 'unit-1-101') is "demo-en-unit-1-101". */
export function demoId(locale: DemoLocale, key: string) {
  return `${DEMO_ID_PREFIX[locale]}${key}`;
}

export const DEMO_WORKSPACE_IDS: Record<DemoLocale, string> = {
  ar: demoId('ar', 'workspace'),
  en: demoId('en', 'workspace'),
};

export type DemoRole = 'admin' | 'resident';
export const DEMO_ROLES: readonly DemoRole[] = ['admin', 'resident'];

export const ADMIN_KEY = 'user-admin';
export const RESIDENT_KEY = 'user-resident';
export const TREASURER_KEY = 'user-treasurer';
export const STAFF_KEY = 'user-staff';

const LOGIN_KEYS: Record<DemoRole, string> = { admin: ADMIN_KEY, resident: RESIDENT_KEY };

/** The account a visitor signs in as, for a role in one copy. */
export function demoLoginId(locale: DemoLocale, role: DemoRole) {
  return demoId(locale, LOGIN_KEYS[role]);
}

type PersonSeed = {
  key: string;
  handle: string;
  role: 'ADMIN' | 'TREASURER' | 'STAFF' | 'RESIDENT';
  name: Record<DemoLocale, string>;
  /** When they joined the demo building on Sakan: the same in both copies, before any payment. */
  joinedAt: Date;
};

const person = (
  key: string,
  handle: string,
  role: PersonSeed['role'],
  ar: string,
  en: string,
  joined: string,
): PersonSeed => ({
  key,
  handle,
  role,
  name: { ar, en },
  joinedAt: new Date(`${joined}T09:00:00Z`),
});

/**
 * Everyone in the demo building, the two login accounts included. Egyptian names in both. Join
 * dates spread from January 2024 to June 2026, all before the payment history starts.
 */
export const DEMO_PEOPLE: readonly PersonSeed[] = [
  person(ADMIN_KEY, 'admin', 'ADMIN', 'أحمد عبد الحميد', 'Ahmed Abdelhamid', '2024-01-14'),
  person(RESIDENT_KEY, 'resident', 'RESIDENT', 'منى السيد', 'Mona Elsayed', '2025-01-19'),
  person(TREASURER_KEY, 'treasurer', 'TREASURER', 'هالة فؤاد', 'Hala Fouad', '2024-02-03'),
  person(STAFF_KEY, 'staff', 'STAFF', 'عم صابر محمود', 'Saber Mahmoud', '2024-03-10'),
  person('user-01', 'mahmoud', 'RESIDENT', 'محمود الشريف', 'Mahmoud Elsherif', '2024-04-22'),
  person('user-02', 'sara', 'RESIDENT', 'سارة عادل', 'Sara Adel', '2024-07-08'),
  person('user-03', 'karim', 'RESIDENT', 'كريم منصور', 'Karim Mansour', '2024-09-15'),
  person('user-04', 'noha', 'RESIDENT', 'نهى إبراهيم', 'Noha Ibrahim', '2024-11-02'),
  person('user-05', 'tarek', 'RESIDENT', 'طارق نبيل', 'Tarek Nabil', '2025-03-27'),
  person('user-06', 'yasmin', 'RESIDENT', 'ياسمين فاروق', 'Yasmin Farouk', '2025-05-11'),
  person('user-07', 'omar', 'RESIDENT', 'عمر خالد', 'Omar Khaled', '2025-08-04'),
  person('user-08', 'dina', 'RESIDENT', 'دينا حمدي', 'Dina Hamdy', '2025-10-21'),
  person('user-09', 'sherif', 'RESIDENT', 'شريف لطفي', 'Sherif Lotfy', '2025-12-09'),
  person('user-10', 'rania', 'RESIDENT', 'رانيا يوسف', 'Rania Youssef', '2026-02-16'),
  person('user-11', 'hassan', 'RESIDENT', 'حسن فتحي', 'Hassan Fathy', '2026-04-05'),
  person('user-12', 'eman', 'RESIDENT', 'إيمان رشاد', 'Eman Rashad', '2026-06-08'),
];

/** Every demo account's ID in one copy. */
export function demoUserIds(locale: DemoLocale) {
  return DEMO_PEOPLE.map((seed) => demoId(locale, seed.key));
}

export function demoEmail(locale: DemoLocale, handle: string) {
  return `${handle}@${DEMO_EMAIL_DOMAINS[locale]}`;
}

const LOCALE_OF_USER: ReadonlyMap<string, DemoLocale> = new Map(
  DEMO_LOCALES.flatMap((locale) => demoUserIds(locale).map((id) => [id, locale] as const)),
);

export function isDemoUserId(userId: string | null | undefined) {
  return userId != null && LOCALE_OF_USER.has(userId);
}

/** The copy a demo account belongs to and, for the two login accounts, its role. */
export function demoAccountOf(
  userId: string | null | undefined,
): { locale: DemoLocale; role: DemoRole | null } | null {
  const locale = userId == null ? undefined : LOCALE_OF_USER.get(userId);
  if (!locale) {
    return null;
  }
  const role = DEMO_ROLES.find((candidate) => demoLoginId(locale, candidate) === userId) ?? null;
  return { locale, role };
}

/** The subdomain and anything under it, in any letter case. */
export function isDemoEmail(email: string | null | undefined) {
  if (!email) {
    return false;
  }
  const domain = email.trim().toLowerCase().split('@').pop() ?? '';
  return domain === DEMO_EMAIL_DOMAIN || domain.endsWith(`.${DEMO_EMAIL_DOMAIN}`);
}

export function demoLocaleOfWorkspace(workspaceId: string | null | undefined) {
  return DEMO_LOCALES.find((locale) => DEMO_WORKSPACE_IDS[locale] === workspaceId) ?? null;
}

export function isDemoWorkspace(workspaceId: string | null | undefined) {
  return demoLocaleOfWorkspace(workspaceId) !== null;
}

/** Both demo workspaces, for queries that must leave them out. */
export const ALL_DEMO_WORKSPACE_IDS: string[] = DEMO_LOCALES.map(
  (locale) => DEMO_WORKSPACE_IDS[locale],
);

/** Added to the page a blocked action returns to, so it can say why nothing changed. */
export const DEMO_BLOCKED_PARAM = 'demo';
export const DEMO_BLOCKED_VALUE = 'blocked';

/** Refused for sign-up and invitations: the demo subdomain belongs to the seeded accounts. */
export const DEMO_EMAIL_RESERVED = 'This email address is reserved for the demo.';

/** Shown when a demo visitor tries to change something. */
export const DEMO_READ_ONLY_MESSAGE = 'This is a demo, so changes are not saved.';
