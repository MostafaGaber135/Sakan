import { ArrowRight, UserPlus } from 'lucide-react';
import type { MaintenanceStatus } from '@/lib/maintenance';
import { formatCairoDateTime } from '@/lib/format';
import { assigneeOfNote, isAssignmentNote, statusNote } from '@/lib/maintenance-detail';
import type { Dictionary } from '@/lib/i18n';
import { getDictionary, getLocale } from '@/server/i18n';
import { Avatar } from '@/components/ui/avatar';
import { Pill } from '@/components/ui/pill';
import type { ReactionSummary } from '@/lib/reactions';
import { CommentReactions } from './comment-reactions';

export type CommentView = {
  id: string;
  body: string;
  statusTo: MaintenanceStatus | null;
  createdAt: Date;
  author: { name: string; avatarUrl: string | null; isStaff: boolean };
  reactions: ReactionSummary[];
};

type RequestCommentsProps = {
  comments: CommentView[];
  workspaceId: string;
  requestId: string;
  viewerName: string;
};

function Bubble({ children }: { children: string }) {
  return (
    // A note reads in the language it was typed in, whatever the page's language.
    <div
      dir="auto"
      className="rounded-md border border-border bg-surface px-3.5 py-2.5 text-start text-sm whitespace-pre-wrap"
    >
      {children}
    </div>
  );
}

function CommentBody({ comment, dictionary }: { comment: CommentView; dictionary: Dictionary }) {
  const text = dictionary.maintenance.detail;
  if (isAssignmentNote(comment)) {
    return (
      <p className="flex items-center gap-2 text-sm text-text-2">
        <UserPlus size={16} strokeWidth={2} aria-hidden className="text-text-3" />
        {text.assignedNote(assigneeOfNote(comment.body) ?? '')}
      </p>
    );
  }
  if (!comment.statusTo) {
    return <Bubble>{comment.body}</Bubble>;
  }
  const note = statusNote(comment);
  return (
    <>
      {note && <Bubble>{note}</Bubble>}
      <p className="flex items-center gap-1.5 text-xs text-text-3">
        <ArrowRight size={14} strokeWidth={2} aria-hidden className="icon-flip" />
        {text.movedTo(dictionary.labels.requestStages[comment.statusTo])}
      </p>
    </>
  );
}

export async function RequestComments({
  comments,
  workspaceId,
  requestId,
  viewerName,
}: RequestCommentsProps) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  return (
    <ol className="flex flex-col gap-4">
      {comments.map((comment) => (
        <li key={comment.id} className="grid grid-cols-[32px_1fr] gap-3">
          <Avatar name={comment.author.name} src={comment.author.avatarUrl} />
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold">{comment.author.name}</span>
              {comment.author.isStaff && (
                <Pill tone="outline" className="h-5">
                  {dictionary.maintenance.detail.staff}
                </Pill>
              )}
              <span className="text-xs text-text-3">
                {formatCairoDateTime(comment.createdAt, locale)}
              </span>
            </p>
            <CommentBody comment={comment} dictionary={dictionary} />
            <CommentReactions
              workspaceId={workspaceId}
              requestId={requestId}
              commentId={comment.id}
              reactions={comment.reactions}
              viewerName={viewerName}
            />
          </div>
        </li>
      ))}
    </ol>
  );
}
