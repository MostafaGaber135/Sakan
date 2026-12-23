'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit, withAudit } from '@/server/services/audit';
import {
  chargeAgainSchema,
  feePlanSchema,
  paymentSchema,
  voidSchema,
} from '@/lib/validators/ledger';
import { workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import {
  chargeAgain,
  findRepeatedPayment,
  generateMonthlyCharges,
  recordPayment,
  updateFeePlan,
  voidCharge,
  voidPayment,
} from '@/server/services/ledger';
import { isUniqueConstraintError } from '@/server/db-errors';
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
  const { unitId, amount, description, idempotencyKey } = input.value;
  const payment = { unitId, amountPiasters: amount, description, idempotencyKey };

  const receipt = await readOptionalImage(formData, RECEIPT_FIELD, membership.userId);
  if (!receipt.ok) {
    return receipt.state;
  }

  const result = await tryDomainOperation(async () => {
    try {
      return await withAudit(
        (transaction) => recordPayment(workspaceId, membership.userId, payment, transaction),
        (recorded) =>
          recorded.duplicate
            ? null
            : {
                workspaceId,
                actorId: membership.userId,
                action: 'payment.recorded',
                targetId: unitId,
                details: { unitId, amountPiasters: amount },
              },
      );
    } catch (error) {
      // The same form sent twice at once: the other request recorded it.
      const repeated = isUniqueConstraintError(error)
        ? await findRepeatedPayment(workspaceId, payment)
        : null;
      if (repeated) {
        return repeated;
      }
      throw error;
    }
  });
  if (!result.ok) {
    return result.state;
  }
  revalidatePath(workspacePath(workspaceId), 'layout');
  if (result.value.duplicate) {
    return { success: true, message: 'Payment already recorded.' };
  }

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

export async function voidChargeAction(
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
        voidCharge(workspaceId, membership.userId, { ledgerEntryId, reason }, transaction),
      (reversal) => ({
        workspaceId,
        actorId: membership.userId,
        action: 'charge.voided',
        targetId: ledgerEntryId,
        details: {
          unitId: reversal.unitId,
          amountPiasters: -reversal.amountPiasters,
          period: reversal.period,
          reason,
        },
      }),
    ),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Charge cancelled.' };
}

export async function chargeAgainAction(
  workspaceId: string,
  unitId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'payments:record');

  const input = parseFormData(chargeAgainSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { period } = input.value;

  const result = await tryDomainOperation(() =>
    withAudit(
      (transaction) => chargeAgain(workspaceId, membership.userId, { unitId, period }, transaction),
      (charge) => ({
        workspaceId,
        actorId: membership.userId,
        action: 'charge.recharged',
        targetId: charge.id,
        details: { unitId, period, amountPiasters: charge.amountPiasters },
      }),
    ),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: `Charged ${period} again.` };
}
