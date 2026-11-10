import { ArrowRight, UserPlus } from 'lucide-react';
import type { MaintenanceStatus } from '@/lib/maintenance';
import { formatCairoDateTime } from '@/lib/format';
import { REQUEST_STAGE_LABELS } from '@/lib/labels';
import { isAssignmentNote, statusNote } from '@/lib/maintenance-detail';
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
    <div className="rounded-md border border-border bg-surface px-3.5 py-2.5 text-sm whitespace-pre-wrap">
      {children}
    </div>
  );
}

function CommentBody({ comment }: { comment: CommentView }) {
  if (isAssignmentNote(comment)) {
    return (
      <p className="flex items-center gap-2 text-sm text-text-2">
        <UserPlus size={14} strokeWidth={1.75} aria-hidden className="text-text-3" />
        {comment.body}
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
        <ArrowRight size={12} strokeWidth={1.75} aria-hidden className="icon-flip" />
        Moved to {REQUEST_STAGE_LABELS[comment.statusTo]}
      </p>
    </>
  );
}

export function RequestComments({
  comments,
  workspaceId,
  requestId,
  viewerName,
}: RequestCommentsProps) {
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
                  Staff
                </Pill>
              )}
              <span className="text-xs text-text-3">{formatCairoDateTime(comment.createdAt)}</span>
            </p>
            <CommentBody comment={comment} />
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
