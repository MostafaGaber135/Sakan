import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import {
  acceptInvitation,
  createInvitation,
  declineInvitation,
  deleteInvitation,
  listInvitationsForEmail,
  listOpenInvitations,
  renewInvitation,
} from '@/server/services/invitation';
import { addMember, createUser, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(async () => {
  await resetDatabase();
});

describe('createInvitation', () => {
  it('creates an invitation that expires in 7 days', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();

    const invitation = await createInvitation(workspace.id, admin.id, {
      email: 'new@test.com',
      role: 'TREASURER',
    });

    expect(invitation.role).toBe('TREASURER');
    expect(invitation.token.length).toBeGreaterThanOrEqual(40);
    const days = (invitation.expiresAt.getTime() - Date.now()) / DAY_MS;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThanOrEqual(7);
  });

  it('stores the email in lowercase', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();

    const invitation = await createInvitation(workspace.id, admin.id, {
      email: 'New.Person@Test.com',
      role: 'RESIDENT',
    });

    expect(invitation.email).toBe('new.person@test.com');
  });

  it('refuses to invite an existing member', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    await addMember(workspace.id, 'member@test.com');

    await expect(
      createInvitation(workspace.id, admin.id, { email: 'member@test.com', role: 'RESIDENT' }),
    ).rejects.toThrow('This person is already a member.');
  });

  it('refuses a second pending invitation for the same email', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    const input = { email: 'new@test.com', role: 'RESIDENT' as const };
    await createInvitation(workspace.id, admin.id, input);

    await expect(createInvitation(workspace.id, admin.id, input)).rejects.toThrow(
      'This person already has a pending invitation.',
    );
  });

  it('allows a new invitation after the previous one expired', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    const input = { email: 'new@test.com', role: 'RESIDENT' as const };
    const first = await createInvitation(workspace.id, admin.id, input);
    await prisma.invitation.update({
      where: { id: first.id },
      data: { expiresAt: new Date(Date.now() - DAY_MS) },
    });

    await expect(createInvitation(workspace.id, admin.id, input)).resolves.toBeDefined();
  });
});

describe('acceptInvitation', () => {
  it('adds the user with the invited role and marks the invitation accepted', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    const user = await createUser('invitee@test.com');
    const invitation = await createInvitation(workspace.id, admin.id, {
      email: 'invitee@test.com',
      role: 'TREASURER',
    });

    const workspaceId = await acceptInvitation(invitation.token, user);

    expect(workspaceId).toBe(workspace.id);
    const member = await prisma.member.findUniqueOrThrow({
      where: { workspaceId_userId: { workspaceId: workspace.id, userId: user.id } },
    });
    expect(member.role).toBe('TREASURER');
    const accepted = await prisma.invitation.findUniqueOrThrow({ where: { id: invitation.id } });
    expect(accepted.acceptedAt).not.toBeNull();
  });

  it('refuses a user with a different email', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    const otherUser = await createUser('other@test.com');
    const invitation = await createInvitation(workspace.id, admin.id, {
      email: 'invitee@test.com',
      role: 'RESIDENT',
    });

    await expect(acceptInvitation(invitation.token, otherUser)).rejects.toThrow(
      'This invitation is for a different account.',
    );
  });

  it('refuses an expired invitation', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    const user = await createUser('invitee@test.com');
    const invitation = await createInvitation(workspace.id, admin.id, {
      email: 'invitee@test.com',
      role: 'RESIDENT',
    });
    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { expiresAt: new Date(Date.now() - DAY_MS) },
    });

    await expect(acceptInvitation(invitation.token, user)).rejects.toThrow(
      'This invitation is invalid or has expired.',
    );
  });

  it('refuses an unknown token', async () => {
    const user = await createUser('invitee@test.com');

    await expect(acceptInvitation('not-a-real-token', user)).rejects.toThrow(
      'This invitation is invalid or has expired.',
    );
  });

  it('refuses to accept the same invitation twice', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    const user = await createUser('invitee@test.com');
    const invitation = await createInvitation(workspace.id, admin.id, {
      email: 'invitee@test.com',
      role: 'RESIDENT',
    });
    await acceptInvitation(invitation.token, user);

    await expect(acceptInvitation(invitation.token, user)).rejects.toThrow(
      'This invitation is invalid or has expired.',
    );
  });

  it('creates only one membership when accepted twice at the same time', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    const user = await createUser('invitee@test.com');
    const invitation = await createInvitation(workspace.id, admin.id, {
      email: 'invitee@test.com',
      role: 'RESIDENT',
    });

    const results = await Promise.allSettled([
      acceptInvitation(invitation.token, user),
      acceptInvitation(invitation.token, user),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const memberships = await prisma.member.count({
      where: { workspaceId: workspace.id, userId: user.id },
    });
    expect(memberships).toBe(1);
  });
});
describe('open invitations', () => {
  async function expiredInvitation(workspaceId: string, invitedById: string) {
    return prisma.invitation.create({
      data: {
        workspaceId,
        invitedById,
        email: 'late@test.com',
        role: 'RESIDENT',
        token: 'expired-token',
        expiresAt: new Date(Date.now() - DAY_MS),
      },
    });
  }

  it('lists pending and expired invitations with who sent them, but not accepted ones', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    await createInvitation(workspace.id, admin.id, { email: 'new@test.com', role: 'RESIDENT' });
    await expiredInvitation(workspace.id, admin.id);
    const accepted = await createInvitation(workspace.id, admin.id, {
      email: 'joined@test.com',
      role: 'RESIDENT',
    });
    await prisma.invitation.update({
      where: { id: accepted.id },
      data: { acceptedAt: new Date() },
    });

    const open = await listOpenInvitations(workspace.id);

    expect(open.map((invitation) => invitation.email).sort()).toEqual([
      'late@test.com',
      'new@test.com',
    ]);
    expect(open[0].invitedBy.name).toBe('admin');
  });

  it('renews an expired invitation with a new token and a full lifetime', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    const expired = await expiredInvitation(workspace.id, admin.id);

    const renewed = await renewInvitation(workspace.id, expired.id);

    expect(renewed.token).not.toBe('expired-token');
    expect((renewed.expiresAt.getTime() - Date.now()) / DAY_MS).toBeGreaterThan(6.9);
  });

  it('deletes a pending invitation', async () => {
    const { admin, workspace } = await createWorkspaceWithAdmin();
    const invitation = await createInvitation(workspace.id, admin.id, {
      email: 'new@test.com',
      role: 'RESIDENT',
    });

    await deleteInvitation(workspace.id, invitation.id);

    expect(await prisma.invitation.count()).toBe(0);
  });

  it('never touches another workspace’s invitation', async () => {
    const mine = await createWorkspaceWithAdmin();
    const theirs = await createWorkspaceWithAdmin('other@test.com');
    const invitation = await createInvitation(theirs.workspace.id, theirs.admin.id, {
      email: 'new@test.com',
      role: 'RESIDENT',
    });

    await expect(deleteInvitation(mine.workspace.id, invitation.id)).rejects.toThrow(
      'This invitation was already accepted or removed.',
    );
    await expect(renewInvitation(mine.workspace.id, invitation.id)).rejects.toThrow(
      'This invitation was already accepted or removed.',
    );
    expect(await prisma.invitation.count()).toBe(1);
  });
});

describe('invitations for a person', () => {
  it('lists open invitations to an email and lets that person decline one', async () => {
    const { workspace, admin } = await createWorkspaceWithAdmin();
    const invitee = await createUser('Invitee@Test.com');
    const invitation = await createInvitation(workspace.id, admin.id, {
      email: 'invitee@test.com',
      role: 'RESIDENT',
    });

    const open = await listInvitationsForEmail(invitee.email);
    expect(open.map((item) => item.workspace.id)).toEqual([workspace.id]);

    await expect(
      declineInvitation(invitation.token, { email: 'someone-else@test.com' }),
    ).rejects.toThrow('This invitation is no longer open.');
    await declineInvitation(invitation.token, invitee);

    expect(await listInvitationsForEmail(invitee.email)).toEqual([]);
  });
});
