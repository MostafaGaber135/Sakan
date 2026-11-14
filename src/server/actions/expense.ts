'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/server/auth/permissions';
import { withAudit } from '@/server/services/audit';
import { expenseSchema, voidSchema } from '@/lib/validators/ledger';
import { workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import { recordExpense, voidExpense } from '@/server/services/expense';

export async function recordExpenseAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'expenses:manage');

  const input = parseFormData(expenseSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { amount, ...expense } = input.value;

  const result = await tryDomainOperation(() =>
    withAudit(
      (transaction) =>
        recordExpense(
          workspaceId,
          membership.userId,
          { ...expense, amountPiasters: amount },
          transaction,
        ),
      (recorded) => ({
        workspaceId,
        actorId: membership.userId,
        action: 'expense.recorded',
        targetId: recorded.id,
        details: {
          description: expense.description,
          category: expense.category,
          amountPiasters: amount,
          splitMethod: expense.splitMethod ?? null,
        },
      }),
    ),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Expense recorded.' };
}

export async function voidExpenseAction(
  workspaceId: string,
  expenseId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'expenses:manage');

  const input = parseFormData(voidSchema, formData);
  if (!input.ok) {
    return input.state;
  }
  const { reason } = input.value;

  const result = await tryDomainOperation(() =>
    withAudit(
      (transaction) =>
        voidExpense(workspaceId, membership.userId, { expenseId, reason }, transaction),
      (voided) => ({
        workspaceId,
        actorId: membership.userId,
        action: 'expense.voided',
        targetId: expenseId,
        details: { description: voided.description, amountPiasters: voided.amountPiasters, reason },
      }),
    ),
  );
  if (!result.ok) {
    return result.state;
  }

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Expense cancelled.' };
}
