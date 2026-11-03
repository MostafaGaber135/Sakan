// Invitation lifetime rules: when a new invitation expires and whether an existing one still works.
// Use `invitationExpiry` when creating an invitation and `isInvitationUsable` before accepting or showing it.
import { MS_PER_DAY } from '@/lib/time';

export const INVITATION_TTL_DAYS = 7;

type InvitationStatus = {
  acceptedAt: Date | null;
  expiresAt: Date;
};

export function invitationExpiry(now = new Date()) {
  return new Date(now.getTime() + INVITATION_TTL_DAYS * MS_PER_DAY);
}

export function isInvitationUsable(invitation: InvitationStatus, now = new Date()) {
  return invitation.acceptedAt === null && invitation.expiresAt > now;
}

/** Whole days left before expiry, rounded up: 2.1 days left reads "in 3 days". */
export function daysUntilExpiry(expiresAt: Date, now = new Date()) {
  return Math.max(0, Math.ceil((expiresAt.getTime() - now.getTime()) / MS_PER_DAY));
}
