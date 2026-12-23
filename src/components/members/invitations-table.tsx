import type { ReactNode } from 'react';
import { Mail } from 'lucide-react';
import { MotionRows, MotionTr } from '@/components/motion/motion-rows';
import type { MemberRole } from '@/generated/prisma/client';
import { formatCairoDate, formatCairoDateTime } from '@/lib/format';
import { daysUntilExpiry } from '@/lib/invitations';
import type { Dictionary } from '@/lib/i18n';
import { getDictionary, getLocale } from '@/server/i18n';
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

type Text = Dictionary['members']['invitations'];

function ExpiryPill({ expiresAt, now, text }: { expiresAt: Date; now: Date; text: Text }) {
  if (expiresAt <= now) {
    return <Pill tone="danger">{text.expired}</Pill>;
  }
  const days = daysUntilExpiry(expiresAt, now);
  return <Pill tone={days <= SOON_DAYS ? 'warning' : 'neutral'}>{text.inDays(days)}</Pill>;
}

export async function InvitationsTable({
  invitations,
  workspaceId,
  now,
  footer,
}: {
  invitations: OpenInvitation[];
  workspaceId: string;
  now: Date;
  footer?: ReactNode;
}) {
  const [dictionary, locale] = await Promise.all([getDictionary(), getLocale()]);
  const text = dictionary.members.invitations;
  if (invitations.length === 0) {
    return (
      <TableWrap>
        <EmptyState icon={Mail} title={text.emptyTitle} body={text.emptyBody} />
      </TableWrap>
    );
  }

  return (
    <TableWrap footer={footer}>
      <Table>
        <thead>
          <tr>
            <Th>{text.email}</Th>
            <Th>{text.role}</Th>
            <Th>{text.invitedBy}</Th>
            <Th>{text.expires}</Th>
            <Th align="end">{text.actions}</Th>
          </tr>
        </thead>
        <tbody>
          <MotionRows>
            {invitations.map((invitation) => (
              <MotionTr key={invitation.id}>
                <Td className="font-medium">
                  <span className="latin-digits">{invitation.email}</span>
                </Td>
                <Td>{dictionary.roles[invitation.role]}</Td>
                <Td className="whitespace-nowrap text-text-2">
                  {invitation.invitedBy.name} · {formatCairoDate(invitation.createdAt, locale)}
                </Td>
                <Td className="whitespace-nowrap">
                  <span className="me-2">{formatCairoDateTime(invitation.expiresAt, locale)}</span>
                  <ExpiryPill expiresAt={invitation.expiresAt} now={now} text={text} />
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
