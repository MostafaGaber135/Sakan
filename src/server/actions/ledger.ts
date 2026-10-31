'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { feePlanSchema, paymentSchema } from '@/lib/validators/ledger';
import type { FormState } from '@/lib/form-state';
import {
  generateMonthlyCharges,
  LedgerError,
  recordPayment,
  setFeePlan,
} from '@/server/services/ledger';

function financePath(workspaceId: string) {
  return `/workspaces/${workspaceId}/finance`;
}

export async function setFeePlanAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'fees:manage');

  const parsed = feePlanSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await setFeePlan(workspaceId, {
      method: parsed.data.method,
      amountPiasters: parsed.data.amount,
    });
  } catch (error) {
    if (error instanceof LedgerError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'fees.plan_set',
    details: { method: parsed.data.method, amountPiasters: parsed.data.amount },
  });

  revalidatePath(financePath(workspaceId));
  return { success: true, message: 'Fee plan saved.' };
}

export async function generateChargesAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'fees:manage');
  const period = String(formData.get('period') ?? '');

  try {
    const { created, skipped } = await generateMonthlyCharges(
      workspaceId,
      period,
      membership.userId,
    );
    await recordAudit({
      workspaceId,
      actorId: membership.userId,
      action: 'fees.charges_generated',
      details: { period, created, skipped },
    });
    revalidatePath(financePath(workspaceId));
    return {
      success: true,
      message: `Charged ${created} units for ${period}. ${skipped} were already charged.`,
    };
  } catch (error) {
    if (error instanceof LedgerError) {
      return { error: error.message };
    }
    throw error;
  }
}

export async function recordPaymentAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'payments:record');

  const parsed = paymentSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  try {
    await recordPayment(workspaceId, membership.userId, {
      unitId: parsed.data.unitId,
      amountPiasters: parsed.data.amount,
      description: parsed.data.description,
    });
  } catch (error) {
    if (error instanceof LedgerError) {
      return { error: error.message };
    }
    throw error;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'payment.recorded',
    targetId: parsed.data.unitId,
    details: { unitId: parsed.data.unitId, amountPiasters: parsed.data.amount },
  });

  revalidatePath(financePath(workspaceId));
  return { success: true, message: 'Payment recorded.' };
}