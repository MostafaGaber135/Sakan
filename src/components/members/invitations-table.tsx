import { Mail } from 'lucide-react';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import type { MemberRole } from '@/generated/prisma/client';
import { formatCairoDate, formatCairoDateTime } from '@/lib/format';
import { daysUntilExpiry } from '@/lib/invitations';
import { ROLE_LABELS } from '@/lib/navigation';
import { pluralize } from '@/lib/text';
import { EmptyState } from '@/components/ui/empty-state';
import { Pill } from '@/components/ui/pill';
import { Table, TableWrap, Td, Th } from '@/components/ui/table';
import { InvitationActions } from './invitation-actions';

type OpenInvitation = {
  id: string;
  email: string;
  role: MemberRole;
  token: string;
  createdAt: Date;
  expiresAt: Date;
  invitedBy: { name: string };
};

const SOON_DAYS = 3;

function ExpiryPill({ expiresAt, now }: { expiresAt: Date; now: Date }) {
  if (expiresAt <= now) {
    return <Pill tone="danger">Expired</Pill>;
  }
  const days = daysUntilExpiry(expiresAt, now);
  return <Pill tone={days <= SOON_DAYS ? 'warning' : 'neutral'}>in {pluralize(days, 'day')}</Pill>;
}

export function InvitationsTable({
  invitations,
  workspaceId,
  now,
}: {
  invitations: OpenInvitation[];
  workspaceId: string;
  now: Date;
}) {
  if (invitations.length === 0) {
    return (
      <TableWrap>
        <EmptyState
          icon={Mail}
          title="No pending invitations"
          body="People you invite show up here until they join."
        />
      </TableWrap>
    );
  }

  return (
    <TableWrap>
      <Table>
        <thead>
          <tr>
            <Th>Email</Th>
            <Th>Role</Th>
            <Th>Invited by</Th>
            <Th>Expires</Th>
            <Th align="end">Actions</Th>
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {invitations.map((invitation) => (
              <MotionTr key={invitation.id}>
                <Td className="font-medium">{invitation.email}</Td>
                <Td>{ROLE_LABELS[invitation.role]}</Td>
                <Td className="whitespace-nowrap text-text-2">
                  {invitation.invitedBy.name} · {formatCairoDate(invitation.createdAt)}
                </Td>
                <Td className="whitespace-nowrap">
                  <span className="me-2">{formatCairoDateTime(invitation.expiresAt)}</span>
                  <ExpiryPill expiresAt={invitation.expiresAt} now={now} />
                </Td>
                <Td align="end">
                  <InvitationActions
                    workspaceId={workspaceId}
                    invitationId={invitation.id}
                    token={invitation.token}
                    expired={invitation.expiresAt <= now}
                  />
                </Td>
              </MotionTr>
            ))}
          </MotionRows>
        </tbody>
      </Table>
    </TableWrap>
  );
}
