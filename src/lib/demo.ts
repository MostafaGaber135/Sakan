/**
 * The public demo: one building with fixed IDs, so the app can recognise it without a database
 * flag, and fake people whose emails sit on a reserved subdomain that can never receive mail.
 */
export const DEMO_WORKSPACE_ID = 'demo-workspace';
export const DEMO_EMAIL_DOMAIN = 'demo.example.com';

export const DEMO_ADMIN_ID = 'demo-user-admin';
export const DEMO_RESIDENT_ID = 'demo-user-resident';

export type DemoRole = 'admin' | 'resident';

/** The two accounts visitors sign in as. */
export const DEMO_LOGIN_IDS: Record<DemoRole, string> = {
  admin: DEMO_ADMIN_ID,
  resident: DEMO_RESIDENT_ID,
};

/** Everyone in the demo building, the two login accounts included. */
export const DEMO_PEOPLE = [
  { id: DEMO_ADMIN_ID, name: 'أحمد عبد الحميد', handle: 'admin', role: 'ADMIN' },
  { id: DEMO_RESIDENT_ID, name: 'منى السيد', handle: 'resident', role: 'RESIDENT' },
  { id: 'demo-user-treasurer', name: 'هالة فؤاد', handle: 'treasurer', role: 'TREASURER' },
  { id: 'demo-user-staff', name: 'عم صابر محمود', handle: 'staff', role: 'STAFF' },
  { id: 'demo-user-01', name: 'محمود الشريف', handle: 'mahmoud', role: 'RESIDENT' },
  { id: 'demo-user-02', name: 'سارة عادل', handle: 'sara', role: 'RESIDENT' },
  { id: 'demo-user-03', name: 'كريم منصور', handle: 'karim', role: 'RESIDENT' },
  { id: 'demo-user-04', name: 'نهى إبراهيم', handle: 'noha', role: 'RESIDENT' },
  { id: 'demo-user-05', name: 'طارق نبيل', handle: 'tarek', role: 'RESIDENT' },
  { id: 'demo-user-06', name: 'ياسمين فاروق', handle: 'yasmin', role: 'RESIDENT' },
  { id: 'demo-user-07', name: 'عمر خالد', handle: 'omar', role: 'RESIDENT' },
  { id: 'demo-user-08', name: 'دينا حمدي', handle: 'dina', role: 'RESIDENT' },
  { id: 'demo-user-09', name: 'شريف لطفي', handle: 'sherif', role: 'RESIDENT' },
  { id: 'demo-user-10', name: 'رانيا يوسف', handle: 'rania', role: 'RESIDENT' },
  { id: 'demo-user-11', name: 'حسن فتحي', handle: 'hassan', role: 'RESIDENT' },
  { id: 'demo-user-12', name: 'إيمان رشاد', handle: 'eman', role: 'RESIDENT' },
] as const;

export type DemoPerson = (typeof DEMO_PEOPLE)[number];

const DEMO_USER_IDS: ReadonlySet<string> = new Set(DEMO_PEOPLE.map((person) => person.id));

export function demoEmail(handle: string) {
  return `${handle}@${DEMO_EMAIL_DOMAIN}`;
}

export function isDemoUserId(userId: string | null | undefined) {
  return userId != null && DEMO_USER_IDS.has(userId);
}

/** The subdomain and anything under it, in any letter case. */
export function isDemoEmail(email: string | null | undefined) {
  if (!email) {
    return false;
  }
  const domain = email.trim().toLowerCase().split('@').pop() ?? '';
  return domain === DEMO_EMAIL_DOMAIN || domain.endsWith(`.${DEMO_EMAIL_DOMAIN}`);
}

export function isDemoWorkspace(workspaceId: string | null | undefined) {
  return workspaceId === DEMO_WORKSPACE_ID;
}

/** Added to the page a blocked action returns to, so it can say why nothing changed. */
export const DEMO_BLOCKED_PARAM = 'demo';
export const DEMO_BLOCKED_VALUE = 'blocked';

/** Refused for sign-up and invitations: the demo subdomain belongs to the seeded accounts. */
export const DEMO_EMAIL_RESERVED = 'This email address is reserved for the demo.';

/** Shown when a demo visitor tries to change something. */
export const DEMO_READ_ONLY_MESSAGE = 'This is a demo, so changes are not saved.';
