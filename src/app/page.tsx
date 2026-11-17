import Link from 'next/link';
import { Building2, Check, ChevronRight, Plus } from 'lucide-react';
import { requireUser } from '@/server/auth/session';
import { loadUserShell } from '@/server/shell';
import { getLocale } from '@/server/i18n';
import { loadWorkspacesHome, type WorkspaceMoney } from '@/server/home';
import { formatCairoDateTime } from '@/lib/format';
import { balanceStatus } from '@/lib/balances';
import type { Dictionary } from '@/lib/i18n';
import { HOME_PATH, PROFILE_PATH, workspacePath } from '@/lib/paths';
import { PAGE_PARAM, paginate, parsePage } from '@/lib/pagination';
import { firstParam, withParams } from '@/lib/search-params';
import { Pagination } from '@/components/ui/pagination';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardFooter } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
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

function describeWorkspace(row: WorkspaceRow, dictionary: Dictionary) {
  const text = dictionary.workspaces.home;
  const place = row.address ? [row.address] : [];
  if (row.role === 'RESIDENT' && row.myUnits.length > 0) {
    return [...place, text.yourUnits(row.myUnits.join(', '))].join(' · ');
  }
  return [...place, text.buildings(row.buildingCount), text.units(row.unitCount)].join(' · ');
}

function WorkspaceItem({ row, dictionary }: { row: WorkspaceRow; dictionary: Dictionary }) {
  return (
    <li className="border-b border-border last:border-b-0">
      <Link
        href={workspacePath(row.id)}
        className="flex items-center gap-4 px-5 py-4.5 text-text no-underline hover:bg-surface-2"
      >
        <WorkspaceMark name={row.name} large />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-h3">{row.name}</span>
          <span className="text-sm text-text-3">{describeWorkspace(row, dictionary)}</span>
        </div>
        <MoneyColumn money={row.money} dictionary={dictionary} />
        <Pill tone={row.role === 'ADMIN' ? 'solid' : 'outline'} className="w-21 justify-center">
          {dictionary.roles[row.role]}
        </Pill>
        <ChevronRight
          size={16}
          strokeWidth={1.75}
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
  const { dictionary } = shell;
  const text = dictionary.workspaces.home;
  const createButton = (
    <ButtonLink href={CREATE_HREF} variant="primary" icon={Plus} scroll={false}>
      {text.create}
    </ButtonLink>
  );
  const empty = data.workspaces.length === 0 && data.invitations.length === 0;
  const workspacePage = paginate(
    data.workspaces,
    parsePage(firstParam(search, PAGE_PARAM)),
    WORKSPACES_PAGE_SIZE,
  );
  const pageHref = (page: number) => withParams(HOME_PATH, search, { [PAGE_PARAM]: String(page) });

  return (
    <div className="min-h-dvh bg-bg">
      <Topbar user={shell.user} />
      <main className="mx-auto flex w-full max-w-270 flex-col gap-6 px-4 pt-4 pb-16 md:px-10 md:pt-10">
        <MobileHeader title={text.title} />
        <div className="hidden md:block">
          <PageHeader title={text.title} description={text.description} actions={createButton} />
        </div>
        <CreateWorkspaceDialog />

        {empty ? (
          <Card className="md:py-6">
            <EmptyState
              icon={Building2}
              title={text.emptyTitle}
              body={text.emptyBody(shell.user.email)}
              // On a computer the page header already has this button.
              action={<span className="md:hidden">{createButton}</span>}
            />
          </Card>
        ) : (
          <div className="flex flex-wrap items-start gap-6">
            <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
              <Card className="overflow-hidden">
                <ul>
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
                    <WorkspaceItem key={row.id} row={row} dictionary={dictionary} />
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
        )}
      </main>
    </div>
  );
}
