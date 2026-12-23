import { PageReveal } from '@/components/motion/page-reveal';
import { notFound } from 'next/navigation';
import { Lock, X } from 'lucide-react';
import { requireMember } from '@/server/auth/permissions';
import { loadUserShell } from '@/server/shell';
import { getAvatarUrl } from '@/server/services/profile';
import {
  countAssignedRequests,
  getMaintenanceRequest,
  listAssignees,
} from '@/server/services/maintenance';
import { listUnitLabels } from '@/server/services/unit';
import { can } from '@/lib/permissions';
import { formatCairoDateTime, formatCairoDayMonth } from '@/lib/format';
import type { Dictionary } from '@/lib/i18n';
import { getLocale } from '@/server/i18n';
import {
  allowedNextStatuses,
  isFinalStatus,
  NOTICE_PARAM,
  PHOTO_FAILED_NOTICE,
} from '@/lib/maintenance';
import {
  nextStepNote,
  readOnlyTitle,
  requestTimeline,
  statusActionsFor,
  type RequestHistory,
} from '@/lib/maintenance-detail';
import { requestStage } from '@/lib/maintenance-list';
import { attachmentPath, maintenanceRequestPath, workspacePath } from '@/lib/paths';
import { firstParam } from '@/lib/search-params';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardBody, CardFooter, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { Timeline } from '@/components/ui/timeline';
import { MobileHeader } from '@/components/shell/mobile-header';
import { AssignForm } from '@/components/maintenance/assign-form';
import { CommentForm } from '@/components/maintenance/comment-form';
import { PhotoUploadButton } from '@/components/maintenance/photo-upload-button';
import { RequestComments, type CommentView } from '@/components/maintenance/request-comments';
import { summarizeReactions } from '@/lib/reactions';
import { PriorityPill, StagePill } from '@/components/maintenance/request-pills';
import { StatusActions } from '@/components/maintenance/status-actions';
import { DIALOG_PARAM, REPORT_DIALOG } from '@/lib/dialogs';
import { isolate } from '@/lib/bidi';

type Request = NonNullable<Awaited<ReturnType<typeof getMaintenanceRequest>>>;

function locationOf(
  request: Request,
  unitLabels: ReadonlyMap<string, string>,
  text: Dictionary['maintenance'],
) {
  if (!request.unit) {
    return { short: text.commonArea, full: text.commonArea };
  }
  const { id, number, floor, building } = request.unit;
  return {
    short: unitLabels.get(id) ?? number,
    full: text.detail.unitLocation(number, isolate(building.name), floor),
  };
}

function historyOf(request: Request): RequestHistory {
  return {
    status: request.status,
    assignedToId: request.assignedToId,
    assigneeName: request.assignedTo?.name ?? null,
    createdByName: request.createdBy.name,
    createdAt: request.createdAt,
    updatedAt: request.updatedAt,
    comments: request.comments.map((comment) => ({
      body: comment.body,
      statusTo: comment.statusTo,
      createdAt: comment.createdAt,
      authorName: comment.author.name,
    })),
  };
}

function commentViews(request: Request, viewerId: string): CommentView[] {
  return request.comments.map((comment) => ({
    id: comment.id,
    body: comment.body,
    statusTo: comment.statusTo,
    createdAt: comment.createdAt,
    author: {
      name: comment.author.name,
      avatarUrl: getAvatarUrl(comment.author),
      isStaff: comment.author.memberships[0]?.role === 'STAFF',
    },
    reactions: summarizeReactions(
      comment.reactions.map((reaction) => ({
        emoji: reaction.emoji,
        userId: reaction.userId,
        userName: reaction.user.name,
      })),
      viewerId,
    ),
  }));
}

function firstName(name: string) {
  return name.split(' ')[0];
}

export default async function RequestPage({
  params,
  searchParams,
}: PageProps<'/workspaces/[workspaceId]/maintenance/[requestId]'>) {
  const { workspaceId, requestId } = await params;
  const search = await searchParams;
  const [{ membership }, { user: viewer, dictionary }, locale] = await Promise.all([
    requireMember(workspaceId),
    loadUserShell(),
    getLocale(),
  ]);
  const text = dictionary.maintenance;

  const request = await getMaintenanceRequest(
    workspaceId,
    { userId: membership.userId, role: membership.role },
    requestId,
  );
  if (!request) {
    notFound();
  }

  const isManager = can(membership.role, 'maintenance:manage');
  const isFinal = isFinalStatus(request.status);
  const canAssign = isManager && !isFinal;
  const [assignees, assigneeOpenCount, unitLabels] = await Promise.all([
    canAssign ? listAssignees(workspaceId) : Promise.resolve([]),
    request.assignedToId
      ? countAssignedRequests(workspaceId, request.assignedToId)
      : Promise.resolve(0),
    request.unit ? listUnitLabels(workspaceId) : Promise.resolve(new Map<string, string>()),
  ]);

  const history = historyOf(request);
  const location = locationOf(request, unitLabels, text);
  const actions = statusActionsFor(
    request,
    allowedNextStatuses(request.status, {
      isManager,
      isAssignee: request.assignedToId === membership.userId,
      isRequester: request.createdById === membership.userId,
    }),
    text,
  );
  const nextNote = nextStepNote(request, text);
  const lockedTitle = readOnlyTitle(history, text, locale);
  const listPath = workspacePath(workspaceId, 'maintenance');
  const requestPath = maintenanceRequestPath(workspaceId, request.id);
  const photoFailed = firstParam(search, NOTICE_PARAM) === PHOTO_FAILED_NOTICE;
  const assigneeRole = request.assignedTo?.memberships[0]?.role;

  return (
    <PageReveal>
      <MobileHeader title={text.detail.mobileTitle} backHref={listPath} />
      <PageHeader
        crumbs={[{ label: text.title, href: listPath }, { label: request.title }]}
        title={request.title}
        description={
          <span className="mt-1 flex flex-wrap items-center gap-2">
            <StagePill stage={requestStage(request)} />
            <PriorityPill priority={request.priority} />
            <span className="text-sm text-text-3">
              {text.detail.reportedBy(
                location.short,
                request.createdBy.name,
                formatCairoDateTime(request.createdAt, locale),
              )}
            </span>
          </span>
        }
        actions={
          <StatusActions workspaceId={workspaceId} requestId={request.id} actions={actions} />
        }
      />

      {photoFailed && (
        <Alert
          tone="warning"
          title={text.detail.photoFailedTitle}
          body={text.detail.photoFailedBody}
          action={
            <ButtonLink
              href={requestPath}
              variant="ghost"
              size="xs"
              iconOnly
              icon={X}
              aria-label={dictionary.common.dismiss}
              replace
            />
          }
        />
      )}

      {lockedTitle && (
        <Alert tone="neutral" icon={Lock} title={lockedTitle} body={text.detail.readOnly} />
      )}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <Card aria-label={text.detail.description}>
            <CardBody>
              <p className="text-lg whitespace-pre-wrap">{request.description}</p>
            </CardBody>
          </Card>

          <Card aria-labelledby="photos-heading">
            <CardHeader
              title={
                <span id="photos-heading">
                  {text.detail.photos}{' '}
                  <span className="font-normal text-text-3">· {request.attachments.length}</span>
                </span>
              }
              aside={text.detail.photoRules}
            />
            <CardBody className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {request.attachments.map((photo) => (
                <figure key={photo.id} className="flex flex-col gap-1.5">
                  <a
                    href={attachmentPath(workspaceId, photo.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="block overflow-hidden rounded-md border border-border"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={attachmentPath(workspaceId, photo.id)}
                      alt={text.detail.photoBy(photo.uploadedBy.name)}
                      className="aspect-4/3 w-full object-cover"
                    />
                  </a>
                  <figcaption className="text-xs text-text-3">
                    {firstName(photo.uploadedBy.name)} ·{' '}
                    {formatCairoDayMonth(photo.createdAt, locale)}
                  </figcaption>
                </figure>
              ))}
              {!isFinal && (
                <PhotoUploadButton workspaceId={workspaceId} requestId={request.id} look="tile" />
              )}
              {isFinal && request.attachments.length === 0 && (
                <p className="col-span-full text-sm text-text-3">{text.detail.noPhotos}</p>
              )}
            </CardBody>
          </Card>

          <section aria-labelledby="comments-heading" className="flex flex-col gap-4">
            <h2 id="comments-heading" className="text-h3">
              {text.detail.comments}{' '}
              <span className="font-normal text-text-3">· {request.comments.length}</span>
            </h2>
            <RequestComments
              comments={commentViews(request, membership.userId)}
              workspaceId={workspaceId}
              requestId={request.id}
              viewerName={viewer.name}
            />
            {!isFinal && (
              <CommentForm workspaceId={workspaceId} requestId={request.id} viewer={viewer} />
            )}
            {isFinal && (
              <ButtonLink
                href={`${listPath}?${DIALOG_PARAM}=${REPORT_DIALOG}`}
                block
                className="md:hidden"
              >
                {text.reportNew}
              </ButtonLink>
            )}
          </section>
        </div>

        <aside className="flex w-full flex-[1_1_320px] flex-col gap-4 lg:max-w-95">
          <Card aria-labelledby="status-heading">
            <CardHeader title={<span id="status-heading">{text.detail.status}</span>} />
            <CardBody>
              <Timeline steps={requestTimeline(history, text, locale)} />
            </CardBody>
            {nextNote && <CardFooter className="text-xs text-text-3">{nextNote}</CardFooter>}
          </Card>

          <Card aria-labelledby="assignee-heading">
            <CardHeader title={<span id="assignee-heading">{text.detail.assignedTo}</span>} />
            <CardBody className="flex flex-col gap-3">
              {request.assignedTo ? (
                <div className="flex items-center gap-3">
                  <Avatar
                    name={request.assignedTo.name}
                    src={getAvatarUrl(request.assignedTo)}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <p className="font-medium">{request.assignedTo.name}</p>
                    <p className="text-xs text-text-3">
                      {assigneeRole ? `${dictionary.roles[assigneeRole]} · ` : ''}
                      {text.detail.openRequests(assigneeOpenCount)}
                    </p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-text-3">{text.detail.nobody}</p>
              )}
              {canAssign && assignees.length > 0 && (
                <AssignForm
                  workspaceId={workspaceId}
                  requestId={request.id}
                  assignees={assignees}
                  currentAssigneeId={request.assignedToId}
                />
              )}
            </CardBody>
          </Card>

          <Card aria-label={text.detail.details}>
            <CardBody>
              <dl className="grid grid-cols-[110px_1fr] gap-x-4 gap-y-2.5 text-sm">
                <dt className="text-text-3">{text.detail.location}</dt>
                <dd>{location.full}</dd>
                <dt className="text-text-3">{text.detail.priority}</dt>
                <dd>{dictionary.labels.priorities[request.priority]}</dd>
                <dt className="text-text-3">{text.detail.reported}</dt>
                <dd>{formatCairoDateTime(request.createdAt, locale)}</dd>
              </dl>
            </CardBody>
          </Card>
        </aside>
      </div>
    </PageReveal>
  );
}
