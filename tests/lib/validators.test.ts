import { describe, expect, it } from 'vitest';
import { addResidentSchema } from '@/lib/validators/resident';
import { paymentSchema } from '@/lib/validators/ledger';
import { changePasswordSchema, deleteAccountSchema } from '@/lib/validators/profile';

const baseForm = { unitId: 'unit-1', userId: 'user-1', type: 'OWNER' };

describe('addResidentSchema', () => {
  it('treats a missing checkbox as not representative', () => {
    const result = addResidentSchema.parse(baseForm);

    expect(result.isRepresentative).toBe(false);
  });

  it('treats a checked checkbox as representative', () => {
    const result = addResidentSchema.parse({ ...baseForm, isRepresentative: 'on' });

    expect(result.isRepresentative).toBe(true);
  });
});

describe('paymentSchema', () => {
  it('turns the typed amount into piasters', () => {
    const result = paymentSchema.parse({ unitId: 'unit-1', amount: '350.5' });

    expect(result.amount).toBe(35050);
    expect(result.description).toBe('');
  });

  it.each(['0', '-10', 'abc', '1.234'])('refuses an amount of "%s"', (amount) => {
    const result = paymentSchema.safeParse({ unitId: 'unit-1', amount });

    expect(result.success).toBe(false);
  });
});
describe('changePasswordSchema', () => {
  it('refuses new passwords that do not match', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'old-password',
      newPassword: 'new-password-1',
      confirmPassword: 'new-password-2',
    });

    expect(result.success).toBe(false);
  });

  it('accepts matching new passwords', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'old-password',
      newPassword: 'new-password-1',
      confirmPassword: 'new-password-1',
    });

    expect(result.success).toBe(true);
  });
});

describe('deleteAccountSchema', () => {
  it('needs the word DELETE to confirm', () => {
    expect(deleteAccountSchema.safeParse({ password: 'secret', confirm: 'delete' }).success).toBe(
      false,
    );
    expect(deleteAccountSchema.safeParse({ password: 'secret', confirm: 'DELETE' }).success).toBe(
      true,
    );
  });
});
