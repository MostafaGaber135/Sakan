import { Megaphone, Pin } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { listAnnouncements, MAX_PINNED } from '@/server/services/announcement';
import { countMembers } from '@/server/services/member';
import { countOpenPolls } from '@/server/services/poll';
import { splitAnnouncements } from '@/lib/announcements';
import { formatCairoDateTime } from '@/lib/format';
import { can } from '@/lib/permissions';
import { workspacePath } from '@/lib/paths';
import { firstParam, withParams } from '@/lib/search-params';
import { pluralize, shortPlaceName } from '@/lib/text';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { TableFooter } from '@/components/ui/table';
import { Tabs } from '@/components/ui/tabs';
import { MobileHeader } from '@/components/shell/mobile-header';
import { AnnouncementActions } from '@/components/announcements/announcement-actions';
import { EditAnnouncementDialog } from '@/components/announcements/edit-announcement-dialog';
import { NewAnnouncementCard } from '@/components/announcements/new-announcement-card';

type Announcement = Awaited<ReturnType<typeof listAnnouncements>>[number];

function AnnouncementItem({
  announcement,
  workspaceId,
  canManage,
}: {
  announcement: Announcement;
  workspaceId: string;
  canManage: boolean;
}) {
  return (
    <article className="flex items-start gap-3 border-b border-border px-5 py-4 last:border-b-0">
      {!canManage && (
        <span className="mt-1 w-4 shrink-0 text-text-3">
          {announcement.pinned && <Pin size={14} strokeWidth={1.75} aria-label="Pinned" />}
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h3 className="text-h3">{announcement.title}</h3>
        <p className="text-sm whitespace-pre-wrap text-text-2">{announcement.body}</p>
        <p className="text-xs text-text-3">
          {announcement.createdBy.name} · {formatCairoDateTime(announcement.createdAt)}
        </p>
      </div>
      {canManage && (
        <AnnouncementActions
          workspaceId={workspaceId}
          announcementId={announcement.id}
          title={announcement.title}
          pinned={announcement.pinned}
        />
      )}
    </article>
  );
}

export default async function AnnouncementsPage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/announcements'>) {
  const { workspaceId } = await params;
  const search = await searchParams;
  const { workspace, membership } = await requireMember(workspaceId);
  const canManage = can(membership.role, 'announcements:manage');
  const seesPolls = membership.role !== 'STAFF';

  const [announcements, memberCount, openPolls] = await Promise.all([
    listAnnouncements(workspaceId),
    canManage ? countMembers(workspaceId) : Promise.resolve(0),
    seesPolls ? countOpenPolls(workspaceId) : Promise.resolve(0),
  ]);

  const basePath = workspacePath(workspaceId, 'announcements');
  const view = splitAnnouncements(announcements, firstParam(search, 'show') === 'all');
  const placeName = shortPlaceName(workspace.name);
  const item = (announcement: Announcement) => (
    <AnnouncementItem
      key={announcement.id}
      announcement={announcement}
      workspaceId={workspaceId}
      canManage={canManage}
    />
  );

  return (
    <>
      <MobileHeader title={seesPolls ? 'Community' : 'News'} />
      {seesPolls && (
        <div className="-mx-4 px-4 md:hidden">
          <Tabs
            label="Community"
            items={[
              { href: basePath, label: 'Announcements', active: true },
              {
                href: workspacePath(workspaceId, 'polls'),
                label: 'Polls',
                count: openPolls,
                active: false,
              },
            ]}
          />
        </div>
      )}
      <div className="hidden md:block">
        <PageHeader
          title="Announcements"
          description="Residents get an email for every new announcement. Pinned ones stay on the dashboard."
        />
      </div>
      {canManage && (
        <EditAnnouncementDialog
          workspaceId={workspaceId}
          drafts={Object.fromEntries(
            announcements.map((announcement) => [
              announcement.id,
              { title: announcement.title, body: announcement.body },
            ]),
          )}
        />
      )}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          {announcements.length === 0 && (
            <Card>
              <EmptyState
                icon={Megaphone}
                title="No announcements yet"
                body={
                  canManage
                    ? 'Post one to tell every member about water cuts, fees or building news.'
                    : `News from the ${placeName} admins appears here.`
                }
              />
            </Card>
          )}
          {view.pinned.length > 0 && (
            <section aria-labelledby="pinned-heading" className="flex flex-col gap-3">
              <h2
                id="pinned-heading"
                className="flex items-center gap-1.5 text-sm font-semibold text-text-2"
              >
                <Pin size={14} strokeWidth={1.75} aria-hidden />
                Pinned · {view.pinned.length} of {MAX_PINNED}
              </h2>
              <Card>{view.pinned.map(item)}</Card>
            </section>
          )}
          {view.earlier.length > 0 && (
            <section aria-labelledby="earlier-heading" className="flex flex-col gap-3">
              <h2 id="earlier-heading" className="text-sm font-semibold text-text-2">
                {view.pinned.length > 0 ? 'Earlier' : 'All announcements'}
              </h2>
              <Card>
                {view.earlier.map(item)}
                <TableFooter>
                  <span>{pluralize(announcements.length, 'announcement')}</span>
                  {view.hiddenCount > 0 ? (
                    <ButtonLink href={withParams(basePath, search, { show: 'all' })} size="sm">
                      Older entries
                    </ButtonLink>
                  ) : (
                    <Button size="sm" disabled>
                      Older entries
                    </Button>
                  )}
                </TableFooter>
              </Card>
            </section>
          )}
        </div>

        {canManage && (
          <div className="w-full flex-[1_1_340px] md:max-w-[400px]">
            <NewAnnouncementCard
              workspaceId={workspaceId}
              placeName={placeName}
              pinnedCount={view.pinned.length}
              maxPinned={MAX_PINNED}
              recipientCount={Math.max(memberCount - 1, 0)}
            />
          </div>
        )}
      </div>
    </>
  );
}
