import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getSession } from '@/server/auth/session';
import { loadUserShell } from '@/server/shell';
import {
  getPasswordChangedAt,
  getProfile,
  listSoleAdminWorkspaces,
  listUserSessions,
} from '@/server/services/profile';
import { describeDevice, isMobileDevice } from '@/lib/devices';
import { getLocale } from '@/server/i18n';
import { formatCairoDate, formatCairoDateTime } from '@/lib/format';
import { HOME_PATH, PROFILE_FROM_PARAM, SIGN_IN_PATH, workspacePath } from '@/lib/paths';
import { firstParam } from '@/lib/search-params';
import { shortPlaceName } from '@/lib/text';
import { PageHeader } from '@/components/ui/page-header';
import { MobileHeader } from '@/components/shell/mobile-header';
import { Topbar } from '@/components/shell/topbar';
import { DeleteAccountCard } from '@/components/profile/delete-account-card';
import { DevicesCard } from '@/components/profile/devices-card';
import { EmailCard } from '@/components/profile/email-card';
import { PasswordCard } from '@/components/profile/password-card';
import { ProfileCard } from '@/components/profile/profile-card';
import { isDemoUserId } from '@/lib/demo';
import { Alert } from '@/components/ui/alert';

const SECTION_IDS = {
  profile: 'profile',
  email: 'email',
  password: 'password',
  devices: 'devices',
  deleteAccount: 'delete-account',
} as const;

export default async function ProfilePage({ searchParams }: PageProps<'/profile'>) {
  const session = await getSession();
  if (!session) {
    redirect(SIGN_IN_PATH);
  }
  const search = await searchParams;
  const userId = session.user.id;
  // Shared by every demo visitor: listing its sessions would show one visitor another's devices.
  const isDemo = isDemoUserId(userId);

  const [shell, profile, sessions, passwordChangedAt, soleAdminOf, locale] = await Promise.all([
    loadUserShell(),
    getProfile(userId),
    isDemo ? Promise.resolve([]) : listUserSessions(userId),
    getPasswordChangedAt(userId),
    listSoleAdminWorkspaces(userId),
    getLocale(),
  ]);
  const { dictionary } = shell;
  const text = dictionary.profile;

  const from = shell.workspaces.find(
    (workspace) => workspace.id === firstParam(search, PROFILE_FROM_PARAM),
  );
  const back = from
    ? { href: workspacePath(from.id), label: text.backTo(shortPlaceName(from.name)) }
    : { href: HOME_PATH, label: dictionary.common.backToWorkspaces };
  const devices = sessions.map((item) => ({
    id: item.id,
    label: describeDevice(item.userAgent, text.devices),
    mobile: isMobileDevice(item.userAgent),
    lastActive: formatCairoDateTime(item.updatedAt, locale),
    ipAddress: item.ipAddress,
    current: item.id === session.session.id,
  }));

  return (
    <div className="min-h-dvh bg-bg">
      <Topbar
        user={shell.user}
        start={
          <Link
            href={back.href}
            className="flex items-center gap-1.5 text-sm text-text-2 no-underline hover:text-text"
          >
            <ArrowLeft size={16} strokeWidth={2} aria-hidden className="icon-flip" />
            {back.label}
          </Link>
        }
      />
      <main className="mx-auto flex w-full max-w-260 flex-col gap-6 px-4 pt-4 page-bottom md:px-10 md:pt-10">
        <MobileHeader title={text.title} backHref={back.href} />
        <div className="hidden md:block">
          <PageHeader title={text.title} description={text.description} />
        </div>
        <div className="flex flex-wrap items-start gap-10">
          <nav
            aria-label={text.sectionsLabel}
            className="sticky top-20 hidden flex-[0_0_180px] flex-col gap-0.5 md:flex"
          >
            {Object.entries(SECTION_IDS).map(([key, id]) => (
              <a
                key={id}
                href={`#${id}`}
                className="rounded-md px-2.5 py-2 text-base text-text-2 no-underline hover:bg-surface-2 hover:text-text"
              >
                {text.sections[key as keyof typeof SECTION_IDS]}
              </a>
            ))}
          </nav>
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
            <ProfileCard name={profile.name} photoUrl={shell.user.avatarUrl} />
            <EmailCard email={profile.email} confirmed={profile.emailVerified} />
            <PasswordCard
              changedOn={passwordChangedAt ? formatCairoDate(passwordChangedAt, locale) : null}
              otherDevices={devices.filter((device) => !device.current).length}
            />
            {isDemo ? (
              <div id={SECTION_IDS.devices}>
                <Alert tone="info" title={dictionary.demo.devicesHidden} />
              </div>
            ) : (
              <DevicesCard devices={devices} />
            )}
            <DeleteAccountCard
              blockingWorkspaces={soleAdminOf.map((workspace) => ({
                name: workspace.name,
                membersHref: workspacePath(workspace.id, 'members'),
              }))}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
