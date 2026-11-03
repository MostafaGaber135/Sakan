import 'server-only';
import type { FormState } from '@/lib/form-state';
import { checkImage } from '@/lib/files';
import { rateLimitCheck } from '@/lib/rate-limits';
import { readUploadedBytes } from '@/lib/uploads';
import { checkRateLimits } from '@/server/rate-limit';

export type OptionalImage =
  { ok: true; bytes: Uint8Array | null } | { ok: false; state: FormState };

export async function readOptionalImage(
  formData: FormData,
  field: string,
  userId: string,
): Promise<OptionalImage> {
  const bytes = await readUploadedBytes(formData, field);
  if (!bytes || bytes.byteLength === 0) {
    return { ok: true, bytes: null };
  }
  const limited = await checkRateLimits([rateLimitCheck('upload', userId)]);
  if (limited) {
    return { ok: false, state: { error: limited } };
  }
  const image = checkImage(bytes);
  if (!image.ok) {
    return { ok: false, state: { fieldErrors: { [field]: [image.error] } } };
  }
  return { ok: true, bytes };
}
