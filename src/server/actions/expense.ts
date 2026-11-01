'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { expenseSchema } from '@/lib/validators/ledger';
import { workspacePath } from '@/lib/paths';
import type { FormState } from '@/lib/form-state';
import { parseFormData, tryDomainOperation } from '@/lib/action-result';
import { recordExpense } from '@/server/services/expense';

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
    recordExpense(workspaceId, membership.userId, { ...expense, amountPiasters: amount }),
  );
  if (!result.ok) {
    return result.state;
  }

  await recordAudit({
    workspaceId,
    actorId: membership.userId,
    action: 'expense.recorded',
    details: {
      description: expense.description,
      category: expense.category,
      amountPiasters: amount,
      splitMethod: expense.splitMethod,
    },
  });

  revalidatePath(workspacePath(workspaceId), 'layout');
  return { success: true, message: 'Expense recorded.' };
}
