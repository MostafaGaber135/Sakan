'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requirePermission } from '@/server/auth/permissions';
import { recordAudit } from '@/server/services/audit';
import { expenseSchema } from '@/lib/validators/ledger';
import type { FormState } from '@/lib/form-state';
import { ExpenseError, recordExpense } from '@/server/services/expense';

export async function recordExpenseAction(
  workspaceId: string,
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const { membership } = await requirePermission(workspaceId, 'expenses:manage');

  const parsed = expenseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors };
  }

  const { amount, ...expense } = parsed.data;

  try {
    await recordExpense(workspaceId, membership.userId, { ...expense, amountPiasters: amount });
  } catch (error) {
    if (error instanceof ExpenseError) {
      return { error: error.message };
    }
    throw error;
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

  revalidatePath(`/workspaces/${workspaceId}`, 'layout');
  return { success: true, message: 'Expense recorded.' };
}