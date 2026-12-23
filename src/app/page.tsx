import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Check, ChevronRight, Plus } from 'lucide-react';
import { requireUser } from '@/server/auth/session';
import { loadUserShell } from '@/server/shell';
import { getLocale } from '@/server/i18n';
import { loadWorkspacesHome, type WorkspaceMoney } from '@/server/home';
import { formatCairoDateTime, formatList } from '@/lib/format';
import { balanceStatus } from '@/lib/balances';
import type { Dictionary, Locale } from '@/lib/i18n';
import { IsolatedParts } from '@/components/ui/isolated-parts';
import { HOME_PATH, ONBOARDING_PATH, PROFILE_PATH, workspacePath } from '@/lib/paths';
import { PAGE_PARAM, paginate, parsePage } from '@/lib/pagination';
import { firstParam, withParams } from '@/lib/search-params';
import { Pagination } from '@/components/ui/pagination';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardFooter } from '@/components/ui/card';
import { Money } from '@/components/ui/money';
import { PageHeader } from '@/components/ui/page-header';
import { Pill } from '@/components/ui/pill';
import { WorkspaceMark } from '@/components/shell/brand';
import { MobileHeader } from '@/components/shell/mobile-header';
import { Topbar } from '@/components/shell/topbar';
import { CreateWorkspaceDialog } from '@/components/workspaces/create-workspace-dialog';
import { InvitationBanner } from '@/components/workspaces/invitation-banner';
import { CREATE_WORKSPACE_DIALOG, DIALOG_PARAM } from '@/lib/dialogs';

type HomeData = Awaited<ReturnType<typeof loadWorkspacesHome>>;
const WORKSPACES_PAGE_SIZE = 5;

type WorkspaceRow = HomeData['workspaces'][number];

const CREATE_HREF = `/?${DIALOG_PARAM}=${CREATE_WORKSPACE_DIALOG}`;

function MoneyColumn({ money, dictionary }: { money: WorkspaceMoney; dictionary: Dictionary }) {
  if (money.kind === 'none') {
    return <span className="hidden w-45 md:block" />;
  }
  const text = dictionary.workspaces;
  const owed = money.kind === 'owed';
  return (
    <div className="hidden w-45 flex-col items-end gap-0.5 md:flex">
      <span className="text-xs text-text-3">
        {owed ? text.home.owedByUnits : text.home.yourBalance}
      </span>
      <Money
        piasters={Math.abs(money.piasters)}
        tone={money.piasters > 0 ? 'owed' : 'neutral'}
        className="font-semibold"
      />
      {!owed && (
        <span className="text-xs text-text-3 first-letter:uppercase">
          {text.balance[balanceStatus(money.piasters)]}
        </span>
      )}
    </div>
  );
}

function describeWorkspace(row: WorkspaceRow, dictionary: Dictionary, locale: Locale) {
  const text = dictionary.workspaces.home;
  if (row.role === 'RESIDENT' && row.myUnits.length > 0) {
    return [row.address, text.yourUnits(formatList(row.myUnits, locale, 'unit'))];
  }
  return [row.address, text.buildings(row.buildingCount), text.units(row.unitCount)];
}

function WorkspaceItem({
  row,
  dictionary,
  locale,
}: {
  row: WorkspaceRow;
  dictionary: Dictionary;
  locale: Locale;
}) {
  return (
    <li className="border-b border-border last:border-b-0">
      <Link
        href={workspacePath(row.id)}
        className="flex items-center gap-4 px-5 py-4.5 text-text no-underline hover:bg-surface-2"
      >
        <WorkspaceMark name={row.name} large />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-h3">
            <bdi>{row.name}</bdi>
          </span>
          <span className="text-sm text-text-3">
            <IsolatedParts parts={describeWorkspace(row, dictionary, locale)} />
          </span>
        </div>
        <MoneyColumn money={row.money} dictionary={dictionary} />
        <Pill tone={row.role === 'ADMIN' ? 'solid' : 'outline'} className="w-21 justify-center">
          {dictionary.roles[row.role]}
        </Pill>
        <ChevronRight
          size={18}
          strokeWidth={2}
          aria-hidden
          className="icon-flip shrink-0 text-text-3"
        />
      </Link>
    </li>
  );
}

export default async function HomePage({ searchParams }: PageProps<'/'>) {
  const search = await searchParams;
  const user = await requireUser();
  const [shell, data, locale] = await Promise.all([
    loadUserShell(),
    loadWorkspacesHome(user),
    getLocale(),
  ]);
  // Anyone not in a workspace yet starts with onboarding, which also lists their invitations.
  if (data.workspaces.length === 0) {
    redirect(ONBOARDING_PATH);
  }
  const { dictionary } = shell;
  const text = dictionary.workspaces.home;
  const createButton = (
    <ButtonLink href={CREATE_HREF} variant="primary" icon={Plus} scroll={false}>
      {text.create}
    </ButtonLink>
  );
  const workspacePage = paginate(
    data.workspaces,
    parsePage(firstParam(search, PAGE_PARAM)),
    WORKSPACES_PAGE_SIZE,
  );
  const pageHref = (page: number) => withParams(HOME_PATH, search, { [PAGE_PARAM]: String(page) });

  return (
    <div className="min-h-dvh bg-bg">
      <Topbar user={shell.user} />
      <main className="mx-auto flex w-full max-w-270 flex-col gap-6 px-4 pt-4 page-bottom md:px-10 md:pt-10">
        <MobileHeader title={text.title} />
        <div className="hidden md:block">
          <PageHeader title={text.title} description={text.description} actions={createButton} />
        </div>
        <CreateWorkspaceDialog />

        {/* Side by side, the two cards share one height; the profile card's footer stays at the bottom. */}
        <div className="flex flex-wrap items-stretch gap-6">
          <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
            <Card className="overflow-hidden md:flex-1">
              <ul className="flex-1">
                {data.invitations.map((invitation) => (
                  <InvitationBanner
                    key={invitation.id}
                    token={invitation.token}
                    title={text.invitedYou(invitation.invitedBy.name, invitation.workspace.name)}
                    meta={text.invitationMeta(
                      dictionary.roles[invitation.role],
                      formatCairoDateTime(invitation.expiresAt, locale),
                    )}
                  />
                ))}
                {workspacePage.items.map((row) => (
                  <WorkspaceItem key={row.id} row={row} dictionary={dictionary} locale={locale} />
                ))}
              </ul>
              <Pagination page={workspacePage} hrefFor={pageHref} noun={text.paginationNoun} />
            </Card>
            <ButtonLink href={CREATE_HREF} icon={Plus} block scroll={false} className="md:hidden">
              {text.create}
            </ButtonLink>
          </div>
          <Card className="w-full flex-[1_1_280px] md:max-w-85">
            <div className="flex flex-col items-start gap-4 p-5">
              <Avatar name={shell.user.name} src={shell.user.avatarUrl} size="xl" />
              <div className="flex flex-col gap-0.5">
                <span className="text-h2">{shell.user.name}</span>
                <span className="latin-digits text-sm text-text-3">{shell.user.email}</span>
                {shell.user.emailVerified && (
                  <Pill tone="success" icon={Check} className="mt-1.5 self-start">
                    {text.emailConfirmed}
                  </Pill>
                )}
              </div>
              <ButtonLink href={PROFILE_PATH} block>
                {text.profile}
              </ButtonLink>
            </div>
            <CardFooter className="text-xs text-text-3">
              {text.devices(data.deviceCount)}
            </CardFooter>
          </Card>
        </div>
      </main>
    </div>
  );
}
