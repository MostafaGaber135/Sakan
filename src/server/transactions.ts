// Runs a multi-step write in a Serializable transaction and maps a write conflict (P2034)
// to the caller's friendly "try again" domain error. Use it wherever two requests could race.
import 'server-only';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/server/db';
import { isSerializationError } from '@/server/db-errors';
import type { DomainError } from '@/lib/errors';

export async function runSerializable<Result>(
  operation: (transaction: Prisma.TransactionClient) => Promise<Result>,
  createConflictError: () => DomainError,
): Promise<Result> {
  try {
    return await prisma.$transaction(operation, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (isSerializationError(error)) {
      throw createConflictError();
    }
    throw error;
  }
}
