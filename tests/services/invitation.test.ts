import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { acceptInvitation, createInvitation } from '@/server/services/invitation';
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