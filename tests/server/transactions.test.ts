import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { DomainError } from '@/lib/errors';
import { runSerializable } from '@/server/transactions';
import { createUser, resetDatabase } from '../helpers';

class ConflictError extends DomainError {}

const conflict = () => new ConflictError('Changed at the same time. Please try again.');

function writeConflict() {
  return new Prisma.PrismaClientKnownRequestError('write conflict', {
    code: 'P2034',
    clientVersion: Prisma.prismaVersion.client,
  });
}

describe('runSerializable', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('commits the work and returns its result', async () => {
    const user = await createUser('ali@test.com');

    const name = await runSerializable(async (transaction) => {
      const updated = await transaction.user.update({
        where: { id: user.id },
        data: { name: 'Ali' },
      });
      return updated.name;
    }, conflict);

    expect(name).toBe('Ali');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).name).toBe('Ali');
  });

  it('rolls the work back when the operation throws', async () => {
    const user = await createUser('ali@test.com');

    await expect(
      runSerializable(async (transaction) => {
        await transaction.user.update({ where: { id: user.id }, data: { name: 'Ali' } });
        throw new ConflictError('Not allowed.');
      }, conflict),
    ).rejects.toThrow('Not allowed.');

    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).name).toBe('ali');
  });

  it('maps a write conflict to the caller error', async () => {
    vi.spyOn(prisma, '$transaction').mockRejectedValueOnce(writeConflict());

    await expect(runSerializable(async () => null, conflict)).rejects.toThrow(ConflictError);
  });

  it('rethrows any other database error', async () => {
    const unexpected = new Error('connection lost');
    vi.spyOn(prisma, '$transaction').mockRejectedValueOnce(unexpected);

    await expect(runSerializable(async () => null, conflict)).rejects.toThrow(unexpected);
  });

  it('runs with the Serializable isolation level', async () => {
    const spy = vi.spyOn(prisma, '$transaction');

    await runSerializable(async () => null, conflict);

    expect(spy).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });
});
