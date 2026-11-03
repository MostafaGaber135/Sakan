'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { feePlanSchema, paymentSchema } from '@/lib/validators/ledger';
import { workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import { generateMonthlyCharges, recordPayment, updateFeePlan } from '@/server/services/ledger';
import { attachReceipt } from '@/server/services/attachment';
import { checkRateLimits } from '@/server/rate-limit';
import { checkImage } from '@/lib/files';
import { rateLimitCheck } from '@/lib/rate-limits';
import { readUploadedBytes } from '@/lib/uploads';
import type { MemberRole } from '@/generated/prisma/client';

const RECEIPT_FIELD = 'receipt';

export async function setFeePlanAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'fees:manage');

  const input = parseFormData(feePlanSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { method, amount } = input.value;

  const result = await tryDomainOperation(() =>
    updateFeePlan(workspaceId, { method, amountPiasters: amount }),
  );
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'fees.plan_set',
    details: { method, amountPiasters: amount },
  });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Fee plan saved.' };
}

export async function generateChargesAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'fees:manage');
  const period = String(formData.get('period') ?? '');

  const result = await tryDomainOperation(() =>
    generateMonthlyCharges(workspaceId, period, membership.userId),
  );
  if (!result.ok) {
    return result.state;
  }
  const { created, skipped } = result.value;

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'fees.charges_generated',
    details: { period, created, skipped },
  });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return {
    success: true,
    message: `Charged ${created} units for ${period}. ${skipped} were already charged.`,
  };
}

export async function recordPaymentAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'payments:record');

  const input = parseFormData(paymentSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { unitId, amount, description } = input.value;

  const receipt = await readReceipt(formData, membership.userId);
  if (!receipt.ok) {
    return receipt.state;
  }

  const result = await tryDomainOperation(() =>
    recordPayment(workspaceId, membership.userId, { unitId, amountPiasters: amount, description }),
  );
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'payment.recorded',
    targetId: unitId,
    details: { unitId, amountPiasters: amount },
  });
  revalidatePath(workspacePath(workspaceId), 'layout');

  if (receipt.bytes) {
    const attached = await attachPaymentReceipt(
      workspaceId,
      membership,
      result.value.id,
      receipt.bytes,
    );
    if (!attached) {
      return {
        success: true,
        message:
          'Payment recorded, but the receipt could not be saved. Attach it from the statement.',
      };
    }
  }
  return { success: true, message: 'Payment recorded.' };
}

type ReceiptRead = { ok: true; bytes: Uint8Array | null } | { ok: false; state: FormState };

// The receipt is checked before the payment is written, so a bad file never leaves a half-done payment.
async function readReceipt(formData: FormData, userId: string): Promise<ReceiptRead> {
  const bytes = await readUploadedBytes(formData, RECEIPT_FIELD);
  if (!bytes || bytes.byteLength === 0) {
    return { ok: true, bytes: null };
  }
  const limited = await checkRateLimits([rateLimitCheck('upload', userId)]);
  if (limited) {
    return { ok: false, state: { error: limited } };
  }
  const image = checkImage(bytes);
  if (!image.ok) {
    return { ok: false, state: { fieldErrors: { receipt: [image.error] } } };
  }
  return { ok: true, bytes };
}

async function attachPaymentReceipt(
  workspaceId: string,
  membership: { userId: string; role: MemberRole },
  ledgerEntryId: string,
  bytes: Uint8Array,
) {
  try {
    await attachReceipt(
      workspaceId,
      { userId: membership.userId, role: membership.role },
      ledgerEntryId,
      bytes,
    );
  } catch (error) {
    console.error('Could not store a payment receipt', error);
    return false;
  }
  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'payment.receipt_attached',
    targetId: ledgerEntryId,
  });
  return true;
}
