'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit, withAudit } from '@/server/services/audit';
import { feePlanSchema, paymentSchema, voidSchema } from '@/lib/validators/ledger';
import { workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import {
  generateMonthlyCharges,
  recordPayment,
  updateFeePlan,
  voidPayment,
} from '@/server/services/ledger';
import { attachReceipt } from '@/server/services/attachment';
import { readOptionalImage } from '@/server/image-upload';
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
    withAudit(
      (transaction) => updateFeePlan(workspaceId, { method, amountPiasters: amount }, transaction),
      () => ({
        workspaceId,
        actorId: membership.userId,
        action: 'fees.plan_set',
        details: { method, amountPiasters: amount },
      }),
    ),
  );
  if (!result.ok) {
    return result.state;
  }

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
    withAudit(
      (transaction) => generateMonthlyCharges(workspaceId, period, membership.userId, transaction),
      (charged) => ({
        workspaceId,
        actorId: membership.userId,
        action: 'fees.charges_generated',
        details: { period, created: charged.created, skipped: charged.skipped },
      }),
    ),
  );
  if (!result.ok) {
    return result.state;
  }
  const { created, skipped } = result.value;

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

  const receipt = await readOptionalImage(formData, RECEIPT_FIELD, membership.userId);
  if (!receipt.ok) {
    return receipt.state;
  }

  const result = await tryDomainOperation(() =>
    withAudit(
      (transaction) =>
        recordPayment(
          workspaceId,
          membership.userId,
          { unitId, amountPiasters: amount, description },
          transaction,
        ),
      () => ({
        workspaceId,
        actorId: membership.userId,
        action: 'payment.recorded',
        targetId: unitId,
        details: { unitId, amountPiasters: amount },
      }),
    ),
  );
  if (!result.ok) {
    return result.state;
  }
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

export async function voidPaymentAction(
  workspaceId: string,
  ledgerEntryId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'payments:record');

  const input = parseFormData(voidSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { reason } = input.value;

  const result = await tryDomainOperation(() =>
    withAudit(
      (transaction) =>
        voidPayment(workspaceId, membership.userId, { ledgerEntryId, reason }, transaction),
      (reversal) => ({
        workspaceId,
        actorId: membership.userId,
        action: 'payment.voided',
        targetId: ledgerEntryId,
        details: { unitId: reversal.unitId, amountPiasters: reversal.amountPiasters, reason },
      }),
    ),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Payment cancelled.' };
}
