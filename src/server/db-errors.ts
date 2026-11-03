// Recognizes the Prisma errors that services turn into user-facing messages.
// Unique-constraint errors back idempotency; serialization errors mean "try again".
import 'server-only';
import { Prisma } from '@/generated/prisma/client';

export function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

export function isSerializationError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034';
}
