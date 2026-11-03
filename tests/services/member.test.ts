import { beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '@/server/db';
import { MemberError, removeMember, updateMemberRole } from '@/server/services/member';
import { addMember, createWorkspaceWithAdmin, resetDatabase } from '../helpers';

beforeEach(async () => {
  await resetDatabase();
});

describe('updateMemberRole', () => {
  it('changes the role of a member', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const { member } = await addMember(workspace.id, 'resident@test.com');

    await updateMemberRole(workspace.id, member.id, 'TREASURER');

    const updated = await prisma.member.findUniqueOrThrow({ where: { id: member.id } });
    expect(updated.role).toBe('TREASURER');
  });

  it('refuses to demote the last admin', async () => {
    const { workspace, adminMember } = await createWorkspaceWithAdmin();

    await expect(updateMemberRole(workspace.id, adminMember.id, 'RESIDENT')).rejects.toThrow(
      MemberError,
    );
  });

  it('allows demoting an admin when another admin exists', async () => {
    const { workspace, adminMember } = await createWorkspaceWithAdmin();
    await addMember(workspace.id, 'second-admin@test.com', 'ADMIN');

    await updateMemberRole(workspace.id, adminMember.id, 'RESIDENT');

    const updated = await prisma.member.findUniqueOrThrow({ where: { id: adminMember.id } });
    expect(updated.role).toBe('RESIDENT');
  });

  it('refuses a member from another workspace', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const other = await createWorkspaceWithAdmin('other-admin@test.com');

    await expect(updateMemberRole(workspace.id, other.adminMember.id, 'RESIDENT')).rejects.toThrow(
      'Member not found.',
    );
  });
});

describe('removeMember', () => {
  it('removes a member', async () => {
    const { workspace } = await createWorkspaceWithAdmin();
    const { member } = await addMember(workspace.id, 'resident@test.com');

    await removeMember(workspace.id, member.id);

    const found = await prisma.member.findUnique({ where: { id: member.id } });
    expect(found).toBeNull();
  });

  it('refuses to remove the last admin', async () => {
    const { workspace, adminMember } = await createWorkspaceWithAdmin();

    await expect(removeMember(workspace.id, adminMember.id)).rejects.toThrow(MemberError);
  });

  it('allows removing an admin when another admin exists', async () => {
    const { workspace, adminMember } = await createWorkspaceWithAdmin();
    await addMember(workspace.id, 'second-admin@test.com', 'ADMIN');

    await removeMember(workspace.id, adminMember.id);

    const found = await prisma.member.findUnique({ where: { id: adminMember.id } });
    expect(found).toBeNull();
  });
});
