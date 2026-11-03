// Turns form input and service failures into the shared `FormState` result of a Server Action.
// Use `parseFormData` to validate input and `tryDomainOperation` around the service call.
import { z } from 'zod';
import { DomainError } from '@/lib/errors';
import type { FormState } from '@/lib/form-state';

type Outcome<Value> = { ok: true; value: Value } | { ok: false; state: FormState };

export function toErrorState(error: unknown): FormState {
  if (error instanceof DomainError) {
    return { error: error.message };
  }
  throw error;
}

export async function tryDomainOperation<Value>(
  operation: () => Promise<Value>,
): Promise<Outcome<Value>> {
  try {
    return { ok: true, value: await operation() };
  } catch (error) {
    return { ok: false, state: toErrorState(error) };
  }
}

export function parseFormData<Schema extends z.ZodType>(
  schema: Schema,
  formData: FormData,
): Outcome<z.output<Schema>> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, state: { fieldErrors: z.flattenError(parsed.error).fieldErrors } };
  }
  return { ok: true, value: parsed.data };
}
