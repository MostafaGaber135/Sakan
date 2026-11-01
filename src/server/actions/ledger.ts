'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { feePlanSchema, paymentSchema } from '@/lib/validators/ledger';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import { generateMonthlyCharges, recordPayment, setFeePlan } from '@/server/services/ledger';

function financePath(workspaceId: string) {
  return `/workspaces/${workspaceId}/finance`;
}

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
    setFeePlan(workspaceId, { method, amountPiasters: amount }),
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

  revalidatePath(financePath(workspaceId));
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

  revalidatePath(financePath(workspaceId));
  return { success: true, message: 'Payment recorded.' };
}
